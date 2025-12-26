# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Environment

This project uses **devenv.sh** with Nix for reproducible development environments.

### Setup
- The environment is managed via `devenv.nix` and `devenv.yaml`
- Development container support is enabled via `.devcontainer.json`
- direnv is configured for automatic environment loading (`.envrc`)

### Languages & Tools
- **Nix**: Enabled for package management
- **Bun**: JavaScript/TypeScript runtime enabled
- **Available tools**: git, opencode, claude-code, curl

### Environment Commands
```bash
# Enter development shell (if not using direnv)
devenv shell

# Update dependencies
devenv update
```

## Project Structure

This is a new repository. Source code architecture will be documented here as the project develops.

## Notes

- The project name suggests this will be a "nucleares-exporter" - likely an exporter for nuclear-related data or metrics
- UnfreeLicensed packages are allowed in the Nix environment (`allowUnfree: true`)
