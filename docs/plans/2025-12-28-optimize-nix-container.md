# Optimized Nix Container Build Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement minimal container image (~105-110MB) using Bun's single binary compilation with optimized Nix build configuration

**Architecture:** Two-layer container using dockerTools.buildLayeredImage with minimal glibc runtime + stripped Bun binary. Build process compiles TypeScript to standalone executable with aggressive optimization flags.

**Tech Stack:** Nix (devenv.nix), Bun (--compile --minify), docker

---

## Task 1: Create Binary Build Package

**Files:**

- Modify: `devenv.nix:1-51` (replace entire container configuration)

**Step 1: Add binary build package to devenv.nix**

Replace the entire `containers.nucleares-exporter` section (lines 38-50) with this complete configuration:

```nix
  # Binary build package
  packages.nucleares-exporter-binary = pkgs.stdenv.mkDerivation {
    name = "nucleares-exporter";
    src = ./.;

    nativeBuildInputs = [ pkgs.bun ];

    buildPhase = ''
      # Copy package files
      cp package.json bun.lockb ./

      # Install production dependencies only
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
```

**Step 2: Test that the package builds**

Run: `nix-build -E 'with import <nixpkgs> {}; callPackage ./devenv.nix {}'`

Expected: Build completes (may take 2-3 minutes) or shows clear error about package definition

**Step 3: Commit binary package**

```bash
git add devenv.nix
git commit -m "feat: add optimized binary build package

Creates standalone Bun binary with --compile --minify --target=bun
and strips debug symbols for minimal size (~100MB)."
```

---

## Task 2: Create Optimized Container Configuration

**Files:**

- Modify: `devenv.nix:38-50` (add container configuration after packages)

**Step 1: Add optimized container configuration**

Add this after the `packages.nucleares-exporter-binary` block:

```nix
  # Optimized container with layered image
  containers.nucleares-exporter = {
    name = "nucleares-exporter";
    tag = "latest";

    # Use buildLayeredImage for optimal caching
    copyToRoot = pkgs.buildEnv {
      name = "image-root";
      paths = [
        # Layer 1: Minimal glibc runtime (stable, ~5-10MB)
        pkgs.glibc
        # Layer 2: Compiled binary (changes frequently, ~100MB)
        config.packages.nucleares-exporter-binary
      ];
      pathsToLink = [ "/bin" ];
    };

    config = {
      Entrypoint = [ "/bin/nucleares-exporter" ];
      Env = [
        "EXPORTER_PORT=9090"
        "LOG_LEVEL=info"
        "LOG_FORMAT=json"
      ];
      ExposedPorts = {
        "9090/tcp" = {};
      };
      # No WorkingDir, Cmd, or User - minimal configuration
    };
  };
```

**Step 2: Verify devenv.nix syntax**

Run: `nix-instantiate --parse devenv.nix`

Expected: Parses successfully without syntax errors

**Step 3: Commit container configuration**

```bash
git add devenv.nix
git commit -m "feat: add optimized container configuration

Uses buildLayeredImage with two layers:
- Layer 1: glibc runtime (stable, ~5-10MB)
- Layer 2: stripped binary (changes frequently, ~100MB)

Total estimated size: ~105-110MB"
```

---

## Task 3: Update Build Script

**Files:**

- Modify: `devenv.nix:26` (update build script)

**Step 1: Update build script with optimization flags**

Replace line 26:

```nix
    build.exec = "bun build app/main.ts --compile --minify --target=bun --outfile nucleares-exporter && strip nucleares-exporter";
```

**Step 2: Test build script**

Run: `devenv shell` then `build`

Expected: Creates `nucleares-exporter` binary (~100MB after strip)

**Step 3: Verify binary size**

Run: `ls -lh nucleares-exporter && file nucleares-exporter`

Expected: ~100-101MB, ELF 64-bit LSB executable, dynamically linked

**Step 4: Clean up test binary**

Run: `rm nucleares-exporter`

**Step 5: Commit build script update**

```bash
git add devenv.nix
git commit -m "feat: update build script with optimization flags

Add --minify --target=bun and strip to match container build process"
```

---

## Task 4: Test Container Build

**Files:**

- None (testing only)

**Step 1: Build the container image**

Run: `devenv container build nucleares-exporter`

Expected: Builds successfully, creates `result` symlink

**Step 2: Inspect image size**

Run: `docker load < result && docker images nucleares-exporter:latest`

Expected: Image size ~105-150MB (close to our 105-110MB target)

**Step 3: Document actual size**

Note the actual size from `docker images` output for documentation

**Step 4: Test container functionality**

Run:

```bash
docker run -d --name nucleares-test \
  -p 9091:9090 \
  -e SIMULATOR_API_URL=http://host.docker.internal:8080 \
  nucleares-exporter:latest
```

Expected: Container starts successfully

**Step 5: Verify endpoints respond**

Run: `curl http://localhost:9091/health && curl http://localhost:9091/ready`

Expected: Both return `{"status":"..."}` JSON responses

**Step 6: Check logs**

Run: `docker logs nucleares-test`

Expected: Structured JSON logs showing server startup

**Step 7: Clean up test container**

Run: `docker stop nucleares-test && docker rm nucleares-test`

**Step 8: Commit test verification note**

Create a simple test verification file:

```bash
echo "Container build tested successfully on $(date)" > .container-build-verified
git add .container-build-verified
git commit -m "test: verify optimized container build

Container size: [ACTUAL_SIZE]MB
Endpoints functional: health, ready, metrics
Logs: structured JSON format"
```

---

## Task 5: Update Documentation

**Files:**

- Modify: `README.md:68-108` (update Docker section)

**Step 1: Update Docker build instructions**

Replace lines 68-108 (Docker/Nix section) with:

````markdown
### Docker (Optimized Nix Build)

#### Build Optimized Container Image

The optimized build creates a minimal ~105-110MB container with:

- Bun single binary with embedded runtime
- Minimal glibc dependencies only
- Two-layer image for efficient caching

```bash
# Build container with Nix/devenv
devenv container build nucleares-exporter

# Load into Docker
docker load < result
```
````

#### Using Docker Compose (Recommended)

```bash
# After building and loading the image, run with docker-compose
docker-compose up -d

# View logs
docker-compose logs -f nucleares-exporter

# Stop
docker-compose down
```

#### Direct Docker Run

```bash
# Run container directly
docker run -d \
  --name nucleares-exporter \
  -p 9090:9090 \
  -e SIMULATOR_API_URL=http://host.docker.internal:8080 \
  nucleares-exporter:latest

# On Linux, use host networking instead
docker run -d \
  --name nucleares-exporter \
  --network host \
  -e SIMULATOR_API_URL=http://localhost:8080 \
  nucleares-exporter:latest
```

````

**Step 2: Verify markdown formatting**

Run: `prettier --check README.md`

Expected: No formatting issues (or auto-fixed)

**Step 3: Commit documentation updates**

```bash
git add README.md
git commit -m "docs: update Docker build instructions for optimized container

Document new Nix-based build process with size information
and layer caching benefits"
````

---

## Task 6: Update CLAUDE.md Build Philosophy

**Files:**

- Modify: `CLAUDE.md:16-23` (Build & Deployment Philosophy section)

**Step 1: Document optimized container approach**

Add after line 18 ("Container builds via devenv"):

```markdown
- **Container optimization**: Single Bun binary with --compile --minify + strip
- **Layered images**: Stable runtime layer + binary layer for cache efficiency
- **Minimal size target**: ~105-110MB total (glibc + stripped binary)
```

**Step 2: Format CLAUDE.md**

Run: `prettier --write CLAUDE.md`

**Step 3: Commit CLAUDE.md update**

```bash
git add CLAUDE.md
git commit -m "docs: document optimized container build approach in CLAUDE.md

Add notes about single binary compilation, layering strategy,
and size targets for future reference"
```

---

## Task 7: Remove Old Dockerfile (if exists)

**Files:**

- Delete: `Dockerfile` (if it exists)

**Step 1: Check if Dockerfile exists**

Run: `test -f Dockerfile && echo "EXISTS" || echo "NOT_FOUND"`

**Step 2: Remove Dockerfile if it exists**

Run: `git rm Dockerfile` (only if EXISTS)

**Step 3: Commit removal**

```bash
git commit -m "chore: remove Dockerfile in favor of optimized Nix build

Nix-based build provides better reproducibility, smaller images,
and integrated development environment"
```

(Skip this task if Dockerfile doesn't exist)

---

## Task 8: Final Verification

**Files:**

- None (verification only)

**Step 1: Run all tests**

Run: `bun test`

Expected: All tests pass (45 pass, 1 skip for E2E)

**Step 2: Check code formatting**

Run: `bun run format:check`

Expected: All files properly formatted

**Step 3: Verify build script works**

Run: `build && ls -lh nucleares-exporter && rm nucleares-exporter`

Expected: Binary builds successfully (~100MB)

**Step 4: Rebuild container to verify reproducibility**

Run: `devenv container build nucleares-exporter && docker load < result`

Expected: Builds successfully with consistent size

**Step 5: Final container test**

Run:

```bash
docker run --rm \
  -e SIMULATOR_API_URL=http://host.docker.internal:8080 \
  -e LOG_FORMAT=pretty \
  nucleares-exporter:latest &
sleep 2
curl http://localhost:9090/ready
```

Expected: Container starts, `/ready` returns `{"status":"ready"}`

---

## Task 9: Create Summary Commit

**Files:**

- None (documentation commit only)

**Step 1: Review all changes**

Run: `git log --oneline origin/third..HEAD`

Expected: See all commits from this implementation

**Step 2: Check git status**

Run: `git status`

Expected: Working tree clean

**Step 3: Push to remote (if applicable)**

Run: `git push -u origin optimize-nix-container`

Expected: Branch pushed successfully

---

## Success Criteria

- [ ] Container builds successfully with `devenv container build nucleares-exporter`
- [ ] Image size is ~105-150MB (target 105-110MB)
- [ ] Container runs and serves metrics on port 9090
- [ ] Health and ready endpoints respond correctly
- [ ] All tests pass
- [ ] Documentation updated with new build process
- [ ] Build is reproducible (consistent size/behavior)

## Notes

- **Nix caching:** First build may take longer; subsequent builds use cached layers
- **Size variance:** Actual size may be 105-150MB depending on Nix store paths and glibc version
- **Testing without simulator:** Use `/ready` and `/health` endpoints; `/metrics` requires simulator
- **Layer inspection:** Use `docker history nucleares-exporter:latest` to verify layer structure
