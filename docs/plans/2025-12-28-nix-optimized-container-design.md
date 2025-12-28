# Optimized Nix Container Build Design

**Date:** 2025-12-28
**Goal:** Minimal container image using Bun's single binary compilation and Nix optimization

## Requirements

- **Primary goal:** Minimal image size
- **Build method:** Bun single binary compilation
- **Base image:** Minimal (glibc + binary only)
- **Deployment:** Long-running server (startup time not critical)

## Architecture

### Build Strategy

**Two-stage layered approach:**

1. **Build stage:** Compile TypeScript to single standalone binary
2. **Container stage:** Package minimal runtime with layered image

### Container Structure

Use `dockerTools.buildLayeredImage` with two layers:

**Layer 1 (stable):** Minimal glibc runtime (~5-10MB)

- `libc.so.6`
- `libpthread.so.0`
- `libdl.so.2`
- `libm.so.6`
- `ld-linux-x86-64.so.2`

**Layer 2 (changes frequently):** Stripped binary (~100MB)

- Single executable with embedded Bun runtime + application code

**Total estimated size:** ~105-110MB

### Why Layered Image?

- **Better caching:** glibc layer cached across builds
- **Faster updates:** Only rebuild/push binary layer (~100MB)
- **Efficient distribution:** Docker only downloads changed layers

## Build Process

### Binary Compilation

```bash
# Install dependencies (production only)
bun install --frozen-lockfile --production

# Compile with optimizations
bun build \
  --compile \
  --minify \
  --target=bun \
  --outfile=nucleares-exporter \
  app/main.ts

# Strip debug symbols
strip nucleares-exporter
```

### Optimization Flags

- `--compile`: Create standalone executable with embedded Bun runtime
- `--minify`: Enable all minification (whitespace, syntax, identifiers)
- `--target=bun`: Optimize for Bun runtime
- `strip`: Remove debug symbols (~0.4MB reduction)

**Flags NOT used:**

- `--bytecode`: No size benefit after stripping for this use case (see experiments below)

## Experimental Results

### Binary Size Comparison

| Build Configuration                          | Unstripped | Stripped |
| -------------------------------------------- | ---------- | -------- |
| `--compile --minify --target=bun`            | 100.7 MB   | 100.3 MB |
| `--compile --minify --target=bun --bytecode` | 104.3 MB   | 100.3 MB |

**Key finding:** After stripping, both binaries are **identical** (105,145,720 bytes)

### Startup Time Comparison

- **Baseline:** ~70ms
- **Bytecode:** ~50ms (~29% faster)

**Conclusion:** For a long-running server, 20ms startup improvement is negligible. Skip `--bytecode` to avoid build complexity with no size benefit.

## Implementation Details

### devenv.nix Container Configuration

```nix
{ pkgs, ... }: {
  containers.nucleares-exporter = {
    name = "nucleares-exporter";
    tag = "latest";

    # Build standalone binary
    contents = pkgs.buildEnv {
      name = "image-root";
      paths = [
        # Minimal glibc runtime
        pkgs.glibc
        # Compiled binary (defined in build derivation)
        self.packages.${pkgs.system}.nucleares-exporter-binary
      ];
    };

    config = {
      Entrypoint = [ "/bin/nucleares-exporter" ];
      Env = [
        # Default configuration
        "EXPORTER_PORT=9090"
        "LOG_LEVEL=info"
        "LOG_FORMAT=json"
      ];
      ExposedPorts = {
        "9090/tcp" = {};
      };
    };
  };

  # Binary build derivation
  packages.nucleares-exporter-binary = pkgs.stdenv.mkDerivation {
    name = "nucleares-exporter";
    src = ./.;

    nativeBuildInputs = [ pkgs.bun ];

    buildPhase = ''
      # Install dependencies
      bun install --frozen-lockfile --production

      # Compile with optimizations
      bun build \
        --compile \
        --minify \
        --target=bun \
        --outfile=nucleares-exporter \
        app/main.ts

      # Strip debug symbols
      strip nucleares-exporter
    '';

    installPhase = ''
      mkdir -p $out/bin
      cp nucleares-exporter $out/bin/
    '';
  };
}
```

## Runtime Requirements

### Required at Runtime

- **glibc** and standard libraries (libc, libpthread, libdl, libm)
- **Dynamic linker** (ld-linux-x86-64.so.2)

### NOT Required

- **Timezone data:** Application uses UTC timestamps and offset calculation
- **CA certificates:** Simulator API is local HTTP (no HTTPS)
- **Shell/utilities:** No debugging tools needed in production
- **Node.js/Bun runtime:** Embedded in binary

## Expected Results

### Size Comparison

| Image Type                  | Approximate Size |
| --------------------------- | ---------------- |
| Typical Node.js container   | 200-500 MB       |
| Current approach (if any)   | TBD              |
| **Optimized Nix container** | **~105-110 MB**  |

### Benefits

1. **Minimal attack surface:** No shell, package manager, or unnecessary tools
2. **Fast updates:** Only ~100MB binary layer changes
3. **Reproducible:** Nix ensures consistent builds
4. **Single binary:** Simplified deployment and debugging
5. **Layer caching:** Base glibc layer cached across rebuilds

## Build Commands

```bash
# Build container image
devenv container build nucleares-exporter

# Load into Docker
docker load < result

# Run container
docker run -d \
  -p 9090:9090 \
  -e SIMULATOR_API_URL=http://host.docker.internal:8080 \
  nucleares-exporter:latest

# Or use docker-compose
docker-compose up -d
```

## Future Optimizations

Potential improvements not included in initial implementation:

1. **UPX compression:** Could reduce binary 50-70% at cost of startup decompression
2. **Multi-arch builds:** ARM64 support for cloud deployments
3. **Bytecode compilation:** If deployment pattern changes to frequent restarts
4. **Distroless base:** Alternative to pure glibc (adds ~2-5MB but includes more safety)

## Trade-offs

### Chosen Approach

- ✅ Minimal size (~105-110MB)
- ✅ Simple to build and maintain
- ✅ Good layer caching
- ❌ Not pure scratch (requires glibc)
- ❌ No debugging tools in container

### Alternative: Bytecode

- ✅ 29% faster startup (70ms → 50ms)
- ❌ No size benefit after stripping
- ❌ More complex build
- ❌ Not valuable for long-running server

### Alternative: Dynamic linking with Bun runtime

- ✅ Smaller binary size (~5-10MB application code)
- ❌ Need full Bun runtime in container (~50-80MB)
- ❌ More layers to manage
- ❌ Less portable (external runtime dependency)

## Conclusion

The optimized Nix container uses Bun's single binary compilation with aggressive minification and stripping to achieve ~105-110MB total image size with minimal runtime dependencies. The layered approach ensures efficient updates and good Docker cache utilization.
