# Nuclear Reactor Prometheus Exporter - Design Document

**Date**: 2025-12-27
**Status**: Approved for Implementation

## Overview

A Prometheus exporter for the Nuclear Reactor Simulator that exports all ~436 reactor variables as metrics with intelligent grouping, labeling, and type inference.

## Goals

- Export all reactor variables to Prometheus for comprehensive monitoring
- Use batch API requests to minimize HTTP calls to the simulator
- Organize metrics with labels for better queryability
- Infer metric types (gauge vs counter) from variable names
- Fail scrapes cleanly when simulator is unavailable
- Follow project standards: TDD, Result types, structured logging

## Architecture

### Approach: Simple Synchronous Exporter

**Core Flow**:

1. Prometheus scrapes `http://exporter:9090/metrics`
2. Exporter makes GET request to simulator: `http://172.17.0.1:8080/?variable=WEBSERVER_BATCH_GET`
3. Parser converts simulator response to Prometheus metrics format
4. Metrics returned with appropriate labels and types

**Fallback Option**: Background polling with caching (Approach 2) if simulator API proves slow, but start with synchronous approach.

**Key Components**:

- **HTTP Server**: Handles `/metrics`, `/health`, `/ready` endpoints (Bun's native HTTP server)
- **Simulator Client**: Fetches data from reactor API with timeout handling
- **Parser**: Converts raw simulator data to Prometheus format
- **Metric Registry**: Organizes metrics by groups (core, fuel, coolant, etc.)
- **Type Inference**: Determines gauge vs counter from variable names

**Technology Stack**:

- Runtime: Bun
- HTTP: Bun's native `Bun.serve()`
- Validation: Zod (manually written schemas)
- Logging: pino (structured JSON logging)
- Metrics: prom-client (Prometheus formatting helpers)

## API Client & Validation

**Manual Zod Schemas**:

- Hand-write Zod schemas based on `nucleares-api.yaml` specification
- First test `WEBSERVER_BATCH_GET` with curl to understand response format
- Infer TypeScript types from Zod: `type SimulatorData = z.infer<typeof SimulatorDataSchema>`
- No code generation tools - full control over schema structure

**Schema Location**:

```
app/
  simulator/
    schemas.ts    # Manual Zod schemas
    client.ts     # Fetch wrapper with validation
```

**Validation Strategy**:

- Simulator might return unexpected data types or null values
- Variable values could be strings, numbers, booleans, or JSON objects
- Validation catches issues before they corrupt metrics
- Provides clear error messages for debugging

**Error Handling**:

- Zod validation failures → log error, fail scrape (HTTP 503)
- Network errors → log error, fail scrape (HTTP 503)
- Timeout errors → log error, fail scrape (HTTP 503)
- All errors include context (variable name, raw response, timestamp)

## Metric Organization & Labels

**Grouping Strategy**:
Organize the ~436 variables into logical metric groups with labels instead of creating 436 separate metrics.

**Metric Groups** (based on OpenAPI spec analysis):

- `nucleares_game` - Game/system info (version, difficulty, time)
- `nucleares_core` - Core reactor metrics (temp, pressure, integrity)
- `nucleares_fuel` - Fuel bay metrics with `bay` label (1-9)
- `nucleares_coolant` - Coolant system metrics with `loop` label
- `nucleares_steam` - Steam generator metrics with `generator` label
- `nucleares_turbine` - Turbine metrics with `turbine` label
- `nucleares_rod` - Control rod positions with `bank` or `rod` label
- `nucleares_pump` - Pump speeds/states with `pump` label
- `nucleares_valve` - Valve positions with `valve` label
- `nucleares_radiation` - Radiation levels (iodine, xenon)
- `nucleares_chemistry` - Chemical systems (boron PPM, etc.)
- `nucleares_emergency` - Emergency systems status

**Label Extraction Pattern**:
Parse variable names to extract labels:

- `CORE_FUEL_3_TEMPERATURE` → `nucleares_fuel{bay="3", metric="temperature"}`
- `COOLANT_CORE_CIRCULATION_PUMP_0_SPEED` → `nucleares_pump{type="circulation", loop="0", metric="speed"}`
- `ROD_BANK_POS_A_ACTUAL` → `nucleares_rod{bank="A", metric="position_actual"}`

**Special Handling**:

- JSON variables (`*_JSON`) → parse and expose nested values with additional labels
- HTML variables (`*_HTML`) → skip (not suitable for metrics)
- Boolean variables → convert to 0/1

## Metric Type Inference

**Type Inference Rules**:
Parse variable names to determine Prometheus metric type (Gauge vs Counter).

**Counter Patterns** (monotonically increasing values):

- `*_COUNTER` - Explicit counters
- `*_CUMULATIVE` - Cumulative values (e.g., `CORE_IODINE_CUMULATIVE`)
- `*_TOTAL` - Total accumulated values
- `TIME`, `TIME_STAMP` - Time-based counters

**Gauge Patterns** (values that go up and down):

- `*_TEMPERATURE`, `*_TEMP` - Temperature readings
- `*_PRESSURE` - Pressure readings
- `*_SPEED` - Pump/motor speeds
- `*_LEVEL`, `*_VOLUME` - Tank levels
- `*_POSITION`, `*_POS` - Valve/rod positions
- `*_PERCENT`, `*_PCT` - Percentage values
- `*_INTEGRITY`, `*_WEAR` - Condition metrics
- `*_ORDERED` vs `*_ACTUAL` - Setpoints and actual values
- `*_STATE`, `*_MODE` - Enum states (convert to numeric)
- Boolean flags - Convert to 0/1 gauge

**Default**: If no pattern matches, treat as Gauge (safer default for reactor monitoring)

**Implementation**:

```typescript
function inferMetricType(variableName: string): "counter" | "gauge" {
  const name = variableName.toUpperCase();

  // Counter patterns
  if (
    name.includes("COUNTER") ||
    name.includes("CUMULATIVE") ||
    name.includes("TOTAL") ||
    name === "TIME" ||
    name === "TIME_STAMP"
  ) {
    return "counter";
  }

  // Everything else is gauge
  return "gauge";
}
```

**State/Enum Handling**:

- String states like `"MANUAL"`, `"AUTO"` → map to numeric values (0, 1, 2...)
- Document mappings in metric help text
- Example: `CORE_OPERATION_MODE` → 0=OFF, 1=MANUAL, 2=AUTO

## Configuration

**Configuration via Environment Variables**:
Load from `.env` file in development, environment in production.

**Required Variables**:

```bash
# Simulator API
SIMULATOR_API_URL=http://172.17.0.1:8080

# Exporter server
EXPORTER_PORT=9090
```

**Optional Variables**:

```bash
# Timeouts (milliseconds)
SIMULATOR_TIMEOUT=5000          # API request timeout (default: 5s)
SCRAPE_TIMEOUT=10000            # Max time for full scrape (default: 10s)

# Behavior
FAIL_ON_ERROR=true              # Fail scrape on simulator errors (default: true)

# Logging
LOG_LEVEL=info                  # error, warn, info, debug (default: info)
LOG_FORMAT=json                 # json or pretty (default: json)
```

**Configuration Schema** (validated with Zod):

```typescript
const ConfigSchema = z.object({
  simulatorApiUrl: z.string().url(),
  exporterPort: z.number().int().min(1).max(65535),
  simulatorTimeout: z.number().int().positive().default(5000),
  scrapeTimeout: z.number().int().positive().default(10000),
  failOnError: z.boolean().default(true),
  logLevel: z.enum(["error", "warn", "info", "debug"]).default("info"),
  logFormat: z.enum(["json", "pretty"]).default("json"),
});

type Config = z.infer<typeof ConfigSchema>;
```

**Validation on Startup**:

- Load environment variables
- Validate against schema
- Fail fast with clear error messages if invalid
- Log final configuration (excluding secrets if any added later)

**Configuration Module**:

```
app/
  config/
    schema.ts      # Zod schema definition
    loader.ts      # Load and validate config
```

## Error Handling & Observability

**Error Handling Strategy**:
Use Result types for expected errors, throw only for unexpected/fatal errors.

**Result Type Pattern**:

```typescript
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };

// Usage in simulator client
async function fetchBatchData(): Promise<Result<SimulatorData, FetchError>> {
  try {
    const response = await fetch(url, { timeout });
    if (!response.ok) {
      return {
        ok: false,
        error: new FetchError("HTTP error", response.status),
      };
    }
    const data = await response.json();
    const validated = schema.safeParse(data);
    if (!validated.success) {
      return { ok: false, error: new ValidationError(validated.error) };
    }
    return { ok: true, value: validated.data };
  } catch (err) {
    return { ok: false, error: new NetworkError(err) };
  }
}
```

**Error Types**:

- `NetworkError` - Connection failures, timeouts
- `ValidationError` - Zod schema validation failures
- `ParseError` - Failed to parse variable values
- `TimeoutError` - Request exceeded timeout

**Structured Logging** (using pino):

```typescript
// Success
logger.info(
  {
    scrape_duration_ms: 234,
    variables_fetched: 436,
    metrics_exported: 89,
  },
  "scrape completed",
);

// Error
logger.error(
  {
    error_type: "NetworkError",
    simulator_url: config.simulatorApiUrl,
    timeout_ms: config.simulatorTimeout,
    err: error,
  },
  "failed to fetch from simulator",
);
```

**Exporter Self-Metrics**:
Expose metrics about the exporter itself:

- `nucleares_exporter_scrapes_total{status="success|failure"}` - Counter of scrapes
- `nucleares_exporter_scrape_duration_seconds` - Histogram of scrape durations
- `nucleares_exporter_last_scrape_timestamp` - Gauge of last successful scrape
- `nucleares_exporter_simulator_up` - Gauge (1=up, 0=down)

**Health Endpoints**:

- `GET /health` - Returns 200 if exporter is running
- `GET /ready` - Returns 200 if simulator is reachable

## Testing Strategy

**Testing Approach**: Follow TDD - write tests before implementation.

**Test Structure**:

```
app/
  tests/
    unit/
      parser.test.ts           # Metric parsing logic
      type-inference.test.ts   # Counter vs gauge inference
      label-extraction.test.ts # Label parsing from variable names
      config.test.ts           # Configuration validation
    integration/
      simulator-client.test.ts # API client with mock responses
      metrics-endpoint.test.ts # Full /metrics endpoint
      error-handling.test.ts   # Error scenarios
    fixtures/
      simulator-batch-response.json  # Sample WEBSERVER_BATCH_GET response
      expected-metrics.txt           # Expected Prometheus format output
```

**Unit Tests** (fast, isolated):

- Metric type inference: test all naming patterns
- Label extraction: test various variable name formats
- Value conversion: booleans → 0/1, states → numeric
- Config validation: valid/invalid environment variables
- Parser logic: raw values → Prometheus format

**Integration Tests** (with mocks):

- Mock simulator API responses (success, timeout, invalid data)
- Test full scrape flow: fetch → parse → format → respond
- Test error scenarios: network failures, validation errors
- Test health/ready endpoints

**Fixtures**:

- Capture real `WEBSERVER_BATCH_GET` response (via curl test)
- Use as test fixture for consistent, realistic test data
- Include edge cases: null values, missing fields, unexpected types

**Test Tools**:

- **Bun's built-in test runner** (`bun test`) - fast, native
- **Zod** - schema validation in tests
- No external test frameworks needed (Bun includes jest-compatible API)

**Coverage Goals**:

- Critical paths: 100% (parser, type inference, client)
- Error handling: All error types exercised
- Config validation: All valid/invalid cases

**Test Commands** (in devenv.nix):

```nix
scripts.test.exec = "bun test"
scripts.test-watch.exec = "bun test --watch"
scripts.test-coverage.exec = "bun test --coverage"
```

## Project Structure & Build

**Directory Structure**:

```
nucleares-exporter/
├── devenv.nix                 # Dev environment & build config
├── devenv.yaml                # devenv configuration
├── .env.example               # Example environment variables
├── package.json               # Dependencies with pinned versions
├── tsconfig.json              # TypeScript configuration
├── .gitignore                 # Ignore node_modules, .env, etc.
├── app/
│   ├── main.ts               # Entry point, HTTP server
│   ├── config/
│   │   ├── schema.ts         # Config Zod schema
│   │   └── loader.ts         # Load & validate config
│   ├── simulator/
│   │   ├── client.ts         # Simulator API client wrapper
│   │   └── schemas.ts        # Manual Zod schemas
│   ├── metrics/
│   │   ├── parser.ts         # Parse simulator data → metrics
│   │   ├── type-inference.ts # Infer counter vs gauge
│   │   ├── label-extraction.ts # Extract labels from variable names
│   │   ├── formatter.ts      # Format as Prometheus text
│   │   └── registry.ts       # Metric grouping logic
│   ├── server/
│   │   ├── http.ts           # Bun HTTP server
│   │   ├── handlers.ts       # Route handlers (/metrics, /health, /ready)
│   │   └── middleware.ts     # Logging, timing middleware
│   ├── logging/
│   │   └── logger.ts         # Pino structured logger
│   └── tests/
│       ├── unit/             # Unit tests
│       ├── integration/      # Integration tests
│       └── fixtures/         # Test data
├── docs/
│   ├── plans/                # Design documents
│   └── architecture.md       # Architecture decisions
└── deployment/
    └── services/             # devenv service definitions
```

**Build Configuration** (devenv.nix):

```nix
{ pkgs, ... }: {
  languages = {
    nix.enable = true;
    javascript = {
      enable = true;
      bun.enable = true;
    };
  };

  packages = with pkgs; [
    git
    opencode
    claude-code
    curl
  ];

  scripts = {
    # Development
    dev.exec = "bun run --watch app/main.ts";

    # Testing
    test.exec = "bun test";
    test-watch.exec = "bun test --watch";

    # Linting & Formatting
    lint.exec = "bun run eslint .";
    format.exec = "bun run prettier --write .";
    format-check.exec = "bun run prettier --check .";

    # Build
    build.exec = "bun build app/main.ts --compile --outfile nucleares-exporter";
  };

  # Pre-commit hooks
  pre-commit.hooks = {
    prettier.enable = true;
    eslint.enable = true;
  };

  # Development process
  processes = {
    exporter.exec = "bun run app/main.ts";
  };
}
```

**Dependencies** (package.json with pinned versions):

```json
{
  "name": "nucleares-exporter",
  "version": "0.1.0",
  "dependencies": {
    "pino": "10.1.0",
    "prom-client": "15.1.3",
    "zod": "4.2.1"
  },
  "devDependencies": {
    "bun-types": "1.3.5",
    "prettier": "3.7.4",
    "eslint": "9.39.2"
  }
}
```

## Implementation Phases

**Phase 1: Discovery & Setup**

1. Test simulator API with curl to understand `WEBSERVER_BATCH_GET` response format
2. Create manual Zod schemas based on actual response structure
3. Set up project structure with devenv.nix
4. Initialize package.json with dependencies
5. Configure TypeScript, Prettier, ESLint

**Phase 2: Core Components (TDD)**

1. **Simulator Client** (write tests first)
   - Fetch data from `WEBSERVER_BATCH_GET`
   - Zod validation of response
   - Timeout handling
   - Error cases (network, validation, timeout)

2. **Metric Parser** (write tests first)
   - Type inference logic (counter vs gauge)
   - Label extraction from variable names
   - Value conversion (booleans, states, JSON)
   - Test with fixture data from curl test

3. **Metric Formatter** (write tests first)
   - Convert parsed metrics to Prometheus text format
   - Proper escaping and formatting
   - HELP and TYPE lines

**Phase 3: HTTP Server**

1. Implement Bun HTTP server
2. `/metrics` endpoint - fetch, parse, format, return
3. `/health` endpoint - basic health check
4. `/ready` endpoint - check simulator connectivity
5. Request logging middleware

**Phase 4: Configuration & Error Handling**

1. Environment variable loading
2. Zod schema validation for config
3. Structured logging setup (pino)
4. Error handling with Result types
5. Self-metrics (scrape counts, duration, etc.)

**Phase 5: Integration & Deployment**

1. Integration tests with mock simulator
2. Manual testing against real simulator
3. Build script in devenv.nix
4. Documentation (README, configuration guide)
5. Git commit hooks for formatting/linting/tests

## Acceptance Criteria

- All tests pass (unit + integration)
- Prometheus can scrape `/metrics` successfully
- All ~436 variables exported with proper labels
- Errors fail the scrape with HTTP 503
- Self-metrics expose exporter health
- Code passes Prettier and ESLint checks
- Follow TDD: tests written before implementation
- Use Result types for error handling
- Structured logging with pino
- Configuration validated with Zod schemas

## Next Steps

1. User approval of this design
2. Create git worktree for feature work (`.worktrees/prometheus-exporter`)
3. Create detailed implementation plan
4. Begin Phase 1: Discovery & Setup
