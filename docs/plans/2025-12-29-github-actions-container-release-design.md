# GitHub Actions Container Release Pipeline Design

**Date:** 2025-12-29
**Status:** Approved
**Purpose:** Automated container image builds and publishing to GitHub Container Registry (GHCR) on git tag releases

## Overview

Implement a GitHub Actions pipeline that builds the nucleares-exporter container image using devenv/Nix and pushes it to the GitHub Container Registry when release tags are created. This provides controlled, reproducible releases with proper semantic versioning.

## Requirements

### Functional Requirements

- Build container images only on git tag creation (semantic versioning pattern: `v*.*.*`)
- Use existing `devenv.nix` container build configuration (no changes to build process)
- Push images to GitHub Container Registry at `ghcr.io`
- Generate multiple image tags per release for flexibility
- Authenticate securely using GitHub's automatic token (no stored secrets)

### Non-Functional Requirements

- Reproducible builds using Nix/devenv
- No external dependencies (no Cachix or other services)
- Clear error messages for build/push failures
- Minimal permissions (read contents, write packages only)

## Architecture

### Pipeline Trigger Strategy

**Trigger pattern:** `on.push.tags: ['v*.*.*']`

Only builds and publishes when a git tag matching semantic versioning is pushed:

- ✅ `v1.0.0`, `v2.3.4`, `v1.0.0-beta`, `v3.2.1-rc.1`
- ❌ Regular commits, PR merges, manual workflow triggers

### Build Process Flow

```
1. Checkout tagged commit
   ↓
2. Install Nix package manager
   ↓
3. Install devenv CLI
   ↓
4. Build container: devenv build outputs.nucleares-exporter-container
   ↓
5. Load tarball into Docker daemon
   ↓
6. Parse version from git tag
   ↓
7. Authenticate to GHCR with GITHUB_TOKEN
   ↓
8. Tag image with multiple tags (latest, version, SHA)
   ↓
9. Push all tags to ghcr.io
```

### Image Naming and Tagging

**Base name:** `ghcr.io/<owner>/nucleares-exporter`

**Tags generated** (example for tag `v1.2.3` at commit `abc1234`):

- `latest` - Always points to the most recent release
- `v1.2.3` - Full tag with 'v' prefix (matches git tag)
- `1.2.3` - Semantic version without prefix (Docker convention)
- `sha-abc1234` - Commit SHA for traceability and reproducibility

**Rationale:**

- `latest` - Convenience for users who always want newest version
- `v1.2.3` - Direct correspondence to git tag
- `1.2.3` - Standard Docker convention for version tags
- `sha-abc1234` - Enables exact commit tracking and pinning

## Implementation Details

### GitHub Actions Workflow

**File:** `.github/workflows/release.yml`

**Runner:** `ubuntu-latest` (required for Docker operations)

**Permissions:**

```yaml
permissions:
  contents: read # Read repository code
  packages: write # Push to GHCR
```

### Nix and DevEnv Setup

**Nix Installation:**

- Action: `cachix/install-nix-action@v27`
- Enables experimental features: `nix-command flakes`
- No binary cache (builds from source)

**DevEnv Installation:**

- Action: `cachix/devenv-action@v1` or manual `nix profile install nixpkgs#devenv`
- Uses existing `devenv.nix` configuration from repository

**Build Command:**

```bash
container_path=$(devenv build outputs.nucleares-exporter-container)
docker load < "$container_path"
```

**Output:** Tarball containing layered Docker image (~115-135MB)

### Container Loading and Tagging

**Load from Nix output:**

```bash
container_path=$(devenv build outputs.nucleares-exporter-container)
docker load < "$container_path"
```

This loads the image as `nucleares-exporter:latest` (as defined in devenv.nix).

**Version extraction:**

```bash
VERSION=${GITHUB_REF#refs/tags/}        # v1.2.3
VERSION_NO_V=${VERSION#v}                # 1.2.3
SHORT_SHA=${GITHUB_SHA::7}               # abc1234
OWNER=$(echo $GITHUB_REPOSITORY | cut -d'/' -f1)
```

**Tagging:**

```bash
docker tag nucleares-exporter:latest ghcr.io/$OWNER/nucleares-exporter:latest
docker tag nucleares-exporter:latest ghcr.io/$OWNER/nucleares-exporter:$VERSION
docker tag nucleares-exporter:latest ghcr.io/$OWNER/nucleares-exporter:$VERSION_NO_V
docker tag nucleares-exporter:latest ghcr.io/$OWNER/nucleares-exporter:sha-$SHORT_SHA
```

### GHCR Authentication

**Method:** Automatic `GITHUB_TOKEN`

```bash
echo "${{ secrets.GITHUB_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin
```

**Benefits:**

- No manual secret creation required
- Automatically scoped to workflow run
- GitHub manages token lifecycle
- Minimal security risk

**Requirements:**

- Workflow must declare `packages: write` permission
- `GITHUB_TOKEN` automatically available in all workflows

### Push Strategy

Push all tags sequentially:

```bash
docker push ghcr.io/$OWNER/nucleares-exporter:latest
docker push ghcr.io/$OWNER/nucleares-exporter:$VERSION
docker push ghcr.io/$OWNER/nucleares-exporter:$VERSION_NO_V
docker push ghcr.io/$OWNER/nucleares-exporter:sha-$SHORT_SHA
```

**Failure handling:** If any push fails, workflow fails (all-or-nothing)

## Error Handling

### Build Failures

**Scenario:** `devenv build` fails

**Behavior:**

- Workflow fails immediately
- No push attempts made
- Nix build logs visible in Actions output

**Common causes:**

- Syntax errors in `devenv.nix`
- Missing dependencies
- Bun compilation failures

**Resolution:** Fix code/config, create new tag

### Authentication Failures

**Scenario:** GHCR login fails

**Behavior:**

- Workflow fails before push attempts
- Clear error message from Docker

**Common causes:**

- Insufficient `GITHUB_TOKEN` permissions
- Workflow doesn't declare `packages: write`

**Resolution:** Update workflow permissions

### Push Failures

**Scenario:** `docker push` fails

**Behavior:**

- Workflow fails on first push error
- Some tags may be pushed, others not

**Common causes:**

- Network issues
- Registry unavailable
- Package already exists with different configuration

**Resolution:**

- Retry workflow (re-run from GitHub UI)
- Delete partial package if needed

## Usage

### Creating a Release

```bash
# Create and push a tag
git tag v1.0.0
git push origin v1.0.0

# GitHub Actions automatically:
# 1. Detects the tag push
# 2. Builds the container
# 3. Pushes to GHCR
```

### Pulling Published Images

```bash
# Latest release
docker pull ghcr.io/owner/nucleares-exporter:latest

# Specific version
docker pull ghcr.io/owner/nucleares-exporter:v1.0.0
docker pull ghcr.io/owner/nucleares-exporter:1.0.0

# Specific commit
docker pull ghcr.io/owner/nucleares-exporter:sha-abc1234
```

### Package Visibility

**Default:** Private (only accessible to repository owner/collaborators)

**Making public:**

1. Go to repository's "Packages" page
2. Click on `nucleares-exporter` package
3. Package settings → "Change visibility" → Public

## Documentation Updates

### README.md Additions

Add new section: **"Releases"**

````markdown
## Releases

Container images are automatically built and published to GitHub Container Registry when tags are created.

### Creating a Release

1. Tag the commit:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
````

2. GitHub Actions builds and publishes automatically

3. View packages: https://github.com/USERNAME?tab=packages

### Using Released Images

Pull from GitHub Container Registry:

```bash
# Latest release
docker pull ghcr.io/USERNAME/nucleares-exporter:latest

# Specific version
docker pull ghcr.io/USERNAME/nucleares-exporter:v1.0.0
```

Update your `docker-compose.yml`:

```yaml
services:
  nucleares-exporter:
    image: ghcr.io/USERNAME/nucleares-exporter:latest
    # ... rest of config
```

````

## Security Considerations

### Token Permissions

**GITHUB_TOKEN scope:**
- Automatically created per workflow run
- Limited to workflow duration
- Scoped to `packages: write` and `contents: read` only
- Cannot access other repositories or resources

**No stored secrets required:**
- No Personal Access Tokens (PAT) needed
- No long-lived credentials
- GitHub manages token lifecycle

### Image Signing

**Current implementation:** No image signing

**Future consideration:** Add Cosign for image signing and verification

### Vulnerability Scanning

**Current implementation:** No automated scanning

**Future consideration:** Add Trivy or Grype for vulnerability scanning in CI

## Build Performance

### Expected Build Times

**First build:** ~5-10 minutes
- Nix downloads and builds all dependencies
- Bun compilation
- Docker layer creation

**Subsequent builds:** ~5-10 minutes
- No caching configured (by design)
- Each build is fresh and reproducible

### Performance Trade-offs

**No Cachix caching:**
- ✅ Simpler setup (no external service)
- ✅ No cache invalidation issues
- ✅ Truly reproducible builds
- ❌ Longer build times

**If build times become problematic:**
- Add GitHub Actions cache for Nix store
- Use Cachix binary cache (requires setup)
- Enable GitHub Actions cache with `actions/cache`

## Testing Strategy

### Pre-release Testing

Before creating release tags:

1. **Test build locally:**
   ```bash
   devenv shell build-container
   docker load < nucleares-exporter.tar.gz
   docker run --rm nucleares-exporter:latest
````

2. **Test devenv.nix changes:**

   ```bash
   devenv build outputs.nucleares-exporter-container
   ```

3. **Verify container functionality:**
   ```bash
   docker-compose up
   # Check metrics endpoint
   curl http://localhost:9090/metrics
   ```

### Post-release Verification

After pushing a tag:

1. **Check workflow status:** GitHub Actions tab
2. **Verify package published:** Packages page
3. **Pull and test image:**
   ```bash
   docker pull ghcr.io/owner/nucleares-exporter:latest
   docker run --rm ghcr.io/owner/nucleares-exporter:latest
   ```

## Alternatives Considered

### Alternative 1: Build on Every Push to Main

**Pros:**

- Continuous delivery
- Always up-to-date images

**Cons:**

- No control over what becomes a "release"
- More frequent builds (higher CI usage)
- Unclear versioning strategy

**Decision:** Rejected - Want controlled releases with semantic versioning

### Alternative 2: Use Docker Build Action

**Approach:** Use `docker/build-push-action` instead of devenv

**Pros:**

- Native Docker build caching
- Faster builds with BuildKit

**Cons:**

- Loses reproducibility of Nix builds
- Abandons existing devenv.nix configuration
- Would need Dockerfile (duplicates build config)

**Decision:** Rejected - Keep using devenv for consistency with local builds

### Alternative 3: Use Cachix for Nix Caching

**Approach:** Add Cachix binary cache for Nix artifacts

**Pros:**

- Dramatically faster builds (seconds vs minutes)
- Industry standard for Nix CI

**Cons:**

- Requires external service signup
- Requires storing Cachix auth token as GitHub secret
- Additional complexity

**Decision:** Rejected for now - Prefer simplicity, can add later if build times are problematic

## Success Criteria

✅ Pipeline triggers only on semantic version tags (`v*.*.*`)
✅ Uses existing devenv.nix container build (no duplication)
✅ Pushes to GHCR with multiple tags (latest, version, SHA)
✅ Authenticates with automatic GITHUB_TOKEN (no manual secrets)
✅ Build failures prevent pushes (no partial releases)
✅ Clear documentation for creating releases
✅ Images are pullable and functional after push

## References

- [Using devenv in GitHub Actions - devenv](https://devenv.sh/integrations/github-actions/)
- [Working with the Container registry - GitHub Docs](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Pushing container images to GHCR with GitHub Actions - DEV Community](https://dev.to/willvelida/pushing-container-images-to-github-container-registry-with-github-actions-1m6b)
- [2025 devenv updates](https://devenv.sh/blog/archive/2025/)
- [GitHub Actions documentation](https://docs.github.com/en/actions)

## Next Steps

1. Create `.github/workflows/release.yml` workflow file
2. Test workflow with a test tag (e.g., `v0.0.1-test`)
3. Verify image is pushed to GHCR
4. Update README.md with release documentation
5. Create first official release (e.g., `v1.0.0`)
