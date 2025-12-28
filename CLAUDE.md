# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**nucleares-exporter** is a Prometheus exporter for nuclear-related data and metrics.

## Development Environment

This project uses **devenv.sh** with Nix for reproducible development environments.

### Setup

- The environment is managed via `devenv.nix` and `devenv.yaml`
- Development container support is enabled via `.devcontainer.json`
- direnv is configured for automatic environment loading (`.envrc`)

### Languages & Tools

- **Primary languages**: TypeScript (with Bun runtime)
- **Nix**: Enabled for package management AND building
- **Code quality tools**: Prettier (formatting), ESLint (linting)
- **Available tools**: git, opencode, claude-code, curl
- UnfreeLicensed packages are allowed in the Nix environment (`allowUnfree: true`)

### Build & Deployment Philosophy

- **Nix modules in devenv**: Use Nix modules included in devenv.nix for all builds (NO flakes)
- **Services via devenv**: Use devenv's process management features for services
- **Container builds via devenv**: If containers are needed, use devenv's container features
- **Container optimization**: Single Bun binary with --compile --minify + strip
- **Layered images**: Stable runtime layer + binary layer for cache efficiency
- **Minimal size target**: ~115-135MB total (glibc + cacert + stripped binary)
- **Declarative builds**: All build configuration in devenv.nix using Nix modules
- **No Docker/Podman directly**: Use devenv features for containerization
- **Testing via devenv**: Use devenv's test feature for running tests
- **Git hooks**: Use git commit hooks for automated checks (formatting, linting, tests)
- **Git worktrees**: Always use git worktrees for feature branches, stored in `.worktrees/` directory

### Environment Commands

```bash
# Enter development shell (if not using direnv)
devenv shell

# Update dependencies
devenv update

# Run services (via devenv processes)
devenv up

# Create a new git worktree for feature work
git worktree add .worktrees/<branch-name> -b <branch-name>

# List all worktrees
git worktree list

# Remove a worktree when done
git worktree remove .worktrees/<branch-name>
```

## Development Preferences

### Languages & Architecture

- **TypeScript**: Use for main application logic, API interfaces, and configuration
- **Architecture style**: Modular/functional - favor pure functions, simple modules, minimal classes
- **Async patterns**: Use async/await exclusively, avoid callbacks and promise chains

### Code Quality Standards

#### Error Handling

- **Preferred style**: Result types (Result<T, E> or Either pattern)
- Avoid throwing exceptions for expected errors
- Use try/catch only for truly exceptional/unexpected conditions
- Example pattern:
  ```typescript
  type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
  ```

#### Testing Approach

- **Follow TDD**: Write tests BEFORE implementation
- Focus on unit tests with good coverage
- Test critical paths and complex logic thoroughly
- Use integration tests for component interactions

#### Dependencies

- **Pragmatic approach**: Write custom code for simple tasks, use libraries for complex ones
- Prefer well-maintained, popular libraries when needed
- Avoid dependencies for trivial functionality
- Always validate external data with schema libraries (Zod, Yup)

#### Validation & Data Handling

- Use schema libraries (Zod recommended) for runtime validation
- Validate at system boundaries (API inputs, external data sources)
- TypeScript types alone are not sufficient - add runtime checks

#### Logging

- Use structured logging (JSON format) with consistent fields
- Libraries: pino (TypeScript)
- Log levels: error, warn, info, debug
- Include context: timestamp, request ID, user ID, operation

#### Configuration

- Use environment variables for all configuration
- Load via `.env` files in development
- Document all required environment variables
- Use schema validation for configuration

### What to AVOID

#### Anti-patterns

- **Over-abstraction**: No premature abstractions, unnecessary interfaces, or excessive wrappers
- **Magic/implicit behavior**: Avoid hidden side effects, implicit type coercion, decorators with hidden logic
- **Deep nesting**: Keep code flat, use early returns, avoid callback hell
- **Mutable state**: Prefer immutability and pure functions where practical

#### Code Style

- No classes unless truly needed - prefer functions and modules
- No inheritance hierarchies - use composition
- No singleton patterns - pass dependencies explicitly
- No global mutable state - use dependency injection

#### Code Formatting & Linting

- **All files must be formatted with Prettier** before committing
- **All code must pass ESLint checks** before committing
- **Git commit hooks enforce**: Prettier formatting, ESLint checks, and tests
- Configure Prettier and ESLint rules in their respective config files
- No manual formatting - let Prettier handle it consistently

### Documentation Standards

- **Minimal comments**: Write self-documenting code
- **JSDoc**: Document all public APIs with structured doc comments
- **Comments for "why"**: Explain business logic and non-obvious decisions, not "what" the code does
- Example:
  ```typescript
  /**
   * Fetches nuclear reactor metrics from the API
   * @param reactorId - Unique identifier for the reactor
   * @returns Result containing metrics or error
   */
  export async function fetchReactorMetrics(
    reactorId: string,
  ): Promise<Result<Metrics, Error>>;
  ```

## Project Structure

Use topic-based folder organization with clear separation of concerns:

```txt
nucleares-exporter/
├── devenv.nix              # Development environment & build config (top-level)
├── devenv.yaml             # devenv configuration (top-level)
├── .worktrees/             # Git worktrees for feature branches (gitignored)
│   ├── feature-1/         # Isolated workspace for feature-1
│   └── feature-2/         # Isolated workspace for feature-2
├── app/                    # Application code - organize by domain/feature
│   └── tests/             # Tests co-located with app code
│       ├── unit/          # Unit tests (write first!)
│       ├── integration/   # Integration tests
│       └── fixtures/      # Test data and fixtures
├── deployment/             # Deployment and infrastructure
│   ├── containers/        # Container definitions (via devenv)
│   └── services/          # Service definitions for devenv
└── docs/                   # Documentation
    └── architecture.md    # Architecture decisions and design
```

### Directory Guidelines

- **devenv.nix**: Top-level development environment and build configuration using Nix modules (NO flakes)
- **devenv.yaml**: devenv-specific configuration
- **.worktrees/**: Git worktrees for isolated feature development (add to .gitignore)
  - Each worktree is a separate workspace for a feature branch
  - Keeps main workspace clean while working on features
  - Use `git worktree add .worktrees/<branch-name> -b <branch-name>`
- **app/**: Pure application logic - organize by domain/feature, NOT by technical layer
  - Tests live within app/ directory, organized by type
  - Internal structure should emerge based on actual requirements
- **deployment/**: Service configuration, container builds via devenv features
- **No build/ or scripts/**: Build configuration lives in devenv.nix, not separate directories

## Development Workflow

1. **Before writing code**: Write failing tests first (TDD)
2. **Implement**: Write minimal code to make tests pass
3. **Refactor**: Clean up while keeping tests green
4. **Document**: Add JSDoc/GoDoc for public APIs only
5. **Validate**: Ensure structured logging is in place
6. **Review**: Check for anti-patterns before committing

## Code Review Checklist

When reviewing code (yours or Claude's), verify:

- [ ] Tests written before implementation (TDD)
- [ ] All tests pass via `devenv test`
- [ ] Code formatted with Prettier (enforced by git hooks)
- [ ] ESLint checks pass (enforced by git hooks)
- [ ] Result types used for error handling
- [ ] No over-abstraction or unnecessary interfaces
- [ ] No deep nesting (max 2-3 levels)
- [ ] Pure functions used where possible
- [ ] Schema validation at boundaries
- [ ] Structured logging with context
- [ ] JSDoc on public APIs
- [ ] Environment variables for config
- [ ] No magic behavior or hidden side effects
