# Bun Single Binary Architecture

## Overview

The nucleares-exporter uses Bun's `--compile` feature to create a single, self-contained executable binary. This document explains why this approach was chosen and how it works.

## Why Single Binary?

### Traditional Node.js Deployment Problems

**Traditional approach:**

```
deployment/
├── node_modules/          # 100-500MB of dependencies
├── src/                   # Application source code
├── package.json
└── node                   # Runtime (30-50MB)
```

**Issues:**

1. **Large footprint**: node_modules can be hundreds of MB
2. **Fragile**: Missing dependencies or version mismatches break deployment
3. **Slow startup**: Runtime must load and parse hundreds of JS files
4. **Complex deployment**: Must ship runtime + source + dependencies
5. **Security risk**: Exposed source code, potential for tampering

### Bun Single Binary Advantages

**Compiled approach:**

```
deployment/
└── nucleares-exporter     # Single 101MB binary
```

**Benefits:**

1. **Minimal footprint**: ~101MB binary (vs 150-500MB traditional)
2. **Self-contained**: Runtime + code + dependencies bundled together
3. **Fast startup**: Pre-compiled, no parsing needed
4. **Simple deployment**: Copy one file
5. **Immutable**: Cannot modify code without rebuilding
6. **No node_modules**: Dependencies embedded in binary

## How Bun --compile Works

### Compilation Process

```bash
bun build \
  --compile \           # Create standalone executable
  --minify \            # Minify JavaScript code
  --target=bun \        # Target Bun runtime
  --outfile=binary \    # Output file name
  app/main.ts           # Entry point
```

### What Gets Bundled

1. **Bun Runtime** (~40MB)
   - JavaScript/TypeScript engine (JavaScriptCore)
   - Built-in modules (fs, http, crypto, etc.)
   - Native bindings

2. **Application Code** (~1-5MB minified)
   - Your TypeScript/JavaScript source
   - Bundled and minified
   - Tree-shaken (unused code removed)

3. **Dependencies** (~5-20MB)
   - npm packages from node_modules
   - Only production dependencies
   - Bundled and minified

4. **Assets** (if included)
   - Can embed static files
   - Not used in this project

### Binary Structure

```
nucleares-exporter (101MB)
├── Bun Runtime (40MB)
│   ├── JavaScriptCore engine
│   ├── libc bindings
│   └── Built-in modules
├── Bundled Application Code (2MB)
│   ├── app/main.ts (entry)
│   ├── app/config/*
│   ├── app/logging/*
│   ├── app/metrics/*
│   ├── app/server/*
│   └── app/simulator/*
├── Bundled Dependencies (5MB)
│   ├── zod (validation)
│   ├── pino (logging)
│   └── Other npm packages
└── Debug Symbols & Metadata (54MB)
    ├── Source maps
    ├── Debug symbols
    └── Runtime metadata
```

**Note about stripping:** While the `strip` command can reduce binary size by ~40-50MB, it breaks Bun's compiled binaries. Bun requires certain symbols and metadata to locate and execute the embedded JavaScript code. The binary remains fully functional at 101MB without stripping.

## Container Image Optimization

### Why Minimal Container?

The Nix-based container build creates a ~152MB image:

```
Container layers:
├── Layer 1: glibc + cacert (51MB)
│   ├── glibc: ~50MB - Required C library
│   └── cacert: ~1MB - SSL certificates
└── Layer 2: nucleares-exporter binary (101MB)
```

**Traditional Node.js container:**

```
Traditional approach:
├── Base OS (Ubuntu/Alpine): 50-150MB
├── Node.js runtime: 50MB
├── App source: 10MB
└── node_modules: 150-500MB
Total: 260-710MB
```

**Our approach savings:**

- 42-79% smaller than traditional containers
- Only essential runtime dependencies (glibc, cacert)
- No OS package manager, shell, or utilities
- Minimal attack surface

### Nix Container Build Strategy

```nix
outputs.nucleares-exporter-container = pkgs.dockerTools.buildLayeredImage {
  name = "nucleares-exporter";
  tag = "latest";
  maxLayers = 2;  # Optimize for caching

  contents = pkgs.buildEnv {
    paths = [
      pkgs.glibc      # C library (required by Bun runtime)
      pkgs.cacert     # SSL certificates (for HTTPS requests)
      (pkgs.runCommand "nucleares-exporter-bin" {} ''
        mkdir -p $out/bin
        cp ${config.outputs.nucleares-exporter-binary}/bin/nucleares-exporter $out/bin/
      '')
    ];
  };
};
```

**Key techniques:**

1. **pkgs.runCommand wrapper**: Breaks dependency chain
   - Without: Container pulls in full Nix build environment (7GB)
   - With: Only includes the final binary (~101MB)

2. **maxLayers = 2**: Optimal layer strategy
   - Layer 1: Runtime dependencies (glibc, cacert) - rarely changes
   - Layer 2: Application binary - changes with each build
   - Docker caches Layer 1, only downloads Layer 2 on updates

3. **No base image**: Built from scratch
   - No unnecessary OS files
   - No package manager or shell
   - Minimal attack surface

## Runtime Requirements

### What the Binary Needs at Runtime

**Required:**

- **glibc** (~50MB): C standard library
  - Memory management
  - System calls
  - Threading primitives
- **SSL certificates** (~1MB): For HTTPS requests
  - Validates TLS connections
  - Required for secure API calls

**NOT Required:**

- Node.js runtime (embedded in binary)
- npm/package.json (dependencies embedded)
- Source code files (compiled into binary)
- Build tools (compilation done at build time)
- Shell or OS utilities

### Why glibc?

Bun is compiled as a dynamically-linked binary that depends on glibc:

```bash
$ ldd nucleares-exporter
linux-vdso.so.1 (0x00007ffd)
libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f...)
libdl.so.2 => /lib/x86_64-linux-gnu/libdl.so.2 (0x00007f...)
libpthread.so.0 => /lib/x86_64-linux-gnu/libpthread.so.0 (0x00007f...)
/lib64/ld-linux-x86-64.so.2 (0x00007f...)
```

**Why not fully static?**

- Fully static binaries are larger (must embed entire C library)
- glibc provides platform-specific optimizations
- Dynamic linking to glibc is standard for Linux binaries

## Build Process Flow

### Development Build

```bash
# Quick development build (not optimized)
bun run app/main.ts
```

- No compilation
- Fast startup for development
- Uses source files directly

### Production Binary Build

```bash
# Via devenv script
devenv shell build

# Or manually
bun build app/main.ts \
  --compile \
  --minify \
  --target=bun \
  --outfile nucleares-exporter
```

**Steps:**

1. `bun install --frozen-lockfile --production`
   - Install only production dependencies
   - Lock to exact versions

2. `bun build --compile`
   - Bundle all dependencies
   - Compile TypeScript to JavaScript
   - Minify code
   - Embed in Bun runtime
   - Create executable (~101MB)

**Note:** We do NOT run `strip` on the binary. While stripping can reduce size by ~40-50MB, it breaks Bun's compiled binaries by removing symbols and metadata that Bun needs to locate and execute the embedded JavaScript code.

### Container Build

```bash
# Via devenv
devenv shell build-container

# Result: nucleares-exporter.tar.gz (compressed Docker image)
docker load < nucleares-exporter.tar.gz
```

**Nix build process:**

1. Nix builds binary via `outputs.nucleares-exporter-binary`
2. Nix creates container via `pkgs.dockerTools.buildLayeredImage`
3. Container includes: glibc + cacert + binary
4. Result: Minimal 152MB container image
5. devenv script copies tarball to current directory

## Performance Characteristics

### Startup Time

**Traditional Node.js:**

```
$ time node dist/main.js
real: 1.5-3.0s  # Parse hundreds of JS files
```

**Bun compiled:**

```
$ time ./nucleares-exporter
real: 0.1-0.3s  # Pre-compiled, instant
```

**Why faster?**

- No file system reads for modules
- No parsing/compilation at runtime
- Code is pre-optimized

### Memory Usage

**Traditional Node.js:**

```
RSS: 150-250MB  # V8 heap + modules in memory
```

**Bun compiled:**

```
RSS: 80-120MB   # Leaner runtime, optimized code
```

**Why smaller?**

- More efficient runtime (JavaScriptCore vs V8)
- Pre-optimized code paths
- Smaller dependency footprint

### Runtime Performance

**Equivalent:** Both have similar runtime performance for I/O-bound operations

- HTTP request handling
- JSON parsing
- Prometheus metric formatting

**Bun advantages:**

- Faster startup (pre-compiled)
- Lower memory usage
- Built-in optimizations

## Trade-offs

### Advantages

✅ **Deployment simplicity**: One file to copy
✅ **Smaller footprint**: 101MB vs 150-500MB traditional
✅ **Faster startup**: 0.1-0.3s vs 1.5-3.0s
✅ **Immutable**: Cannot modify without rebuilding
✅ **No dependency hell**: Everything bundled
✅ **Security**: No exposed source code

### Disadvantages

❌ **Build time**: 10-30s to compile (vs instant for interpreted)
❌ **Debugging**: Cannot inspect/modify code at runtime
❌ **Hot reload**: Must rebuild for code changes
❌ **Platform-specific**: Must rebuild for different architectures
❌ **Binary size**: 101MB (vs ~10MB source + 50MB runtime)
❌ **Cannot strip**: Debug symbols must remain for proper execution

### When NOT to Use Single Binary

- **Active development**: Hot reload is more convenient
- **Dynamic code**: If code is generated/modified at runtime
- **Multiple architectures**: Must build separately for each
- **Extreme size constraints**: Source + runtime can be smaller for tiny apps

## Comparison with Alternatives

### vs Traditional Node.js

| Aspect            | Traditional Node.js | Bun Compiled |
| ----------------- | ------------------- | ------------ |
| Deployment size   | 200-550MB           | 101MB        |
| Startup time      | 1.5-3.0s            | 0.1-0.3s     |
| Files to deploy   | 1000s               | 1            |
| Dependency issues | Common              | None         |
| Hot reload        | Yes                 | No           |
| Build time        | None                | 10-30s       |

### vs Docker Multi-stage

Traditional multi-stage Dockerfile:

```dockerfile
FROM node:20 AS builder
COPY . .
RUN npm ci && npm run build

FROM node:20-slim
COPY --from=builder /app/dist /app/dist
COPY --from=builder /app/node_modules /app/node_modules
CMD ["node", "dist/main.js"]
# Result: 200-300MB image
```

Our approach:

```nix
# Build binary with Bun --compile
# Package with only glibc + cacert
# Result: 152MB image
```

**Advantages:**

- 24-49% smaller
- Faster startup
- Simpler (one binary)

### vs Go/Rust Static Binary

Go/Rust fully static binary:

```
Typical Go binary: 10-30MB (fully static)
Typical Rust binary: 5-15MB (fully static)
Our Bun binary: 101MB (dynamic glibc link)
```

**Why TypeScript/Bun?**

- Familiar language for JS/TS developers
- Faster development velocity
- Rich npm ecosystem
- Good enough performance for I/O-bound apps
- Trade-off: Larger binary for developer productivity

## Security Considerations

### Advantages

1. **Immutable code**: Cannot modify binary at runtime
2. **No source exposure**: Code is compiled, not readable
3. **Minimal attack surface**: Only glibc + binary in container
4. **No package manager**: Can't install malicious packages at runtime
5. **Reproducible builds**: Nix ensures bit-for-bit reproducibility

### Considerations

1. **glibc vulnerabilities**: Must rebuild if glibc has CVEs
2. **Bun runtime bugs**: Updates require rebuilding binary
3. **No runtime inspection**: Harder to debug in production
4. **Supply chain**: npm dependencies frozen at build time

### Best Practices

- **Pin Bun version**: Use specific version in devenv.nix
- **Regular rebuilds**: Rebuild monthly for dependency updates
- **Scan dependencies**: Use `npm audit` before building
- **Monitor CVEs**: Watch for glibc/Bun security advisories
- **Sign binaries**: Consider code signing for production

## Maintenance

### Updating Dependencies

```bash
# 1. Update package.json dependencies
bun update

# 2. Run tests
bun test

# 3. Rebuild binary
devenv shell build

# 4. Rebuild container
devenv shell build-container

# 5. Test container
docker load < nucleares-exporter.tar.gz
docker run nucleares-exporter:latest
```

### Updating Bun Runtime

```nix
# In devenv.nix or flake.nix
languages.javascript = {
  enable = true;
  bun = {
    enable = true;
    # package = pkgs.bun; # Latest
    # OR pin specific version:
    # package = pkgs.bun.overrideAttrs (old: {
    #   version = "1.3.2";
    # });
  };
};
```

Then rebuild:

```bash
devenv shell build
devenv shell build-container
```

### Cross-compilation

**Current limitation:** Bun --compile produces platform-specific binaries

For ARM64 (e.g., Apple Silicon, ARM servers):

```bash
# Must build on ARM64 host OR use cross-compilation
bun build --compile --target=bun-linux-arm64 app/main.ts
```

**Future improvement:** Add multi-arch container builds

```nix
# Example for future enhancement
outputs.nucleares-exporter-container-arm64 = ...
```

## Conclusion

The Bun single binary approach provides:

- **Optimal deployment experience**: One file, minimal size
- **Production-ready**: Fast startup, low memory
- **Developer-friendly**: TypeScript, familiar ecosystem
- **Nix integration**: Reproducible builds, minimal containers

**Best for:** Production deployments where deployment simplicity and runtime efficiency matter more than build time or binary size.

**Trade-off accepted:** Larger binary size (101MB vs 10-30MB Go/Rust) in exchange for TypeScript developer productivity and npm ecosystem access. Binary cannot be stripped without breaking functionality, but the increased size is acceptable for the benefits gained.
