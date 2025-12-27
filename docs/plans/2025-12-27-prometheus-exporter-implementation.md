# Prometheus Exporter Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Prometheus exporter that fetches all ~436 nuclear reactor variables via batch API and exposes them as properly labeled, typed metrics.

**Architecture:** Synchronous fetch-on-scrape exporter using Bun HTTP server. On each Prometheus scrape, fetch all variables via `WEBSERVER_BATCH_GET`, parse into grouped metrics with labels, infer types (counter/gauge), and return Prometheus text format.

**Tech Stack:** TypeScript, Bun runtime, Zod (manual schemas), pino (logging), prom-client (Prometheus formatting)

---

## Task 1: Project Setup

**Files:**

- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.env.example`
- Create: `.gitignore`
- Modify: `devenv.nix`

**Step 1: Initialize package.json with pinned dependencies**

Create `package.json`:

```json
{
  "name": "nucleares-exporter",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "bun run --watch app/main.ts",
    "test": "bun test",
    "test:watch": "bun test --watch",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "build": "bun build app/main.ts --compile --outfile nucleares-exporter"
  },
  "dependencies": {
    "pino": "10.1.0",
    "prom-client": "15.1.3",
    "zod": "4.2.1"
  },
  "devDependencies": {
    "bun-types": "1.3.5",
    "prettier": "3.7.4",
    "eslint": "9.39.2",
    "@types/node": "22.10.5"
  }
}
```

**Step 2: Create TypeScript configuration**

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "lib": ["ES2022"],
    "moduleResolution": "bundler",
    "types": ["bun-types"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "outDir": "./dist",
    "rootDir": "./",
    "baseUrl": ".",
    "paths": {
      "@/*": ["./app/*"]
    }
  },
  "include": ["app/**/*", "*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

**Step 3: Create .env.example**

Create `.env.example`:

```bash
# Simulator API
SIMULATOR_API_URL=http://172.17.0.1:8080

# Exporter server
EXPORTER_PORT=9090

# Timeouts (milliseconds)
SIMULATOR_TIMEOUT=5000
SCRAPE_TIMEOUT=10000

# Behavior
FAIL_ON_ERROR=true

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

**Step 4: Update .gitignore**

Add to `.gitignore`:

```
# Dependencies
node_modules/

# Environment
.env
.env.local

# Build output
dist/
*.log

# Bun
bun.lockb

# Compiled binary
nucleares-exporter

# IDE
.vscode/
.idea/
```

**Step 5: Update devenv.nix with scripts**

Modify `devenv.nix`:

```nix
{ pkgs, lib, config, inputs, ... }:

{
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
    dev.exec = "bun run --watch app/main.ts";
    test.exec = "bun test";
    test-watch.exec = "bun test --watch";
    lint.exec = "eslint .";
    format.exec = "prettier --write .";
    format-check.exec = "prettier --check .";
    build.exec = "bun build app/main.ts --compile --outfile nucleares-exporter";
  };

  pre-commit.hooks = {
    prettier.enable = true;
    eslint.enable = true;
  };

  processes = {
    exporter.exec = "bun run app/main.ts";
  };
}
```

**Step 6: Install dependencies**

Run: `bun install`

Expected: Dependencies installed, `bun.lockb` created

**Step 7: Commit**

```bash
git add package.json tsconfig.json .env.example .gitignore devenv.nix bun.lockb
git commit -m "chore: initialize project with TypeScript, Bun, and dependencies"
```

---

## Task 2: Test Simulator API

**Files:**

- Create: `docs/api-exploration.md`

**Step 1: Test WEBSERVER_BATCH_GET endpoint**

Run: `curl "http://172.17.0.1:8080/?variable=WEBSERVER_BATCH_GET"`

Expected: JSON response with all reactor variables

**Step 2: Document the response format**

Create `docs/api-exploration.md` and document:

- Response structure (object, array, nested?)
- Data types for values (string, number, boolean, mixed?)
- Any special patterns or edge cases
- Example snippet of response

**Step 3: Save sample response as fixture**

Run: `mkdir -p app/tests/fixtures`
Run: `curl "http://172.17.0.1:8080/?variable=WEBSERVER_BATCH_GET" > app/tests/fixtures/simulator-batch-response.json`

Expected: Sample data saved for testing

**Step 4: Commit**

```bash
git add docs/api-exploration.md app/tests/fixtures/simulator-batch-response.json
git commit -m "docs: document simulator API response format"
```

---

## Task 3: Configuration Module (TDD)

**Files:**

- Create: `app/config/schema.ts`
- Create: `app/config/loader.ts`
- Create: `app/tests/unit/config.test.ts`

**Step 1: Write failing test for config schema validation**

Create `app/tests/unit/config.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { ConfigSchema } from "@/config/schema";

describe("ConfigSchema", () => {
  test("validates valid configuration", () => {
    const config = {
      simulatorApiUrl: "http://localhost:8080",
      exporterPort: 9090,
      simulatorTimeout: 5000,
      scrapeTimeout: 10000,
      failOnError: true,
      logLevel: "info",
      logFormat: "json",
    };

    const result = ConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
  });

  test("applies default values", () => {
    const config = {
      simulatorApiUrl: "http://localhost:8080",
      exporterPort: 9090,
    };

    const result = ConfigSchema.safeParse(config);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.simulatorTimeout).toBe(5000);
      expect(result.data.logLevel).toBe("info");
    }
  });

  test("rejects invalid URL", () => {
    const config = {
      simulatorApiUrl: "not-a-url",
      exporterPort: 9090,
    };

    const result = ConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });

  test("rejects invalid port", () => {
    const config = {
      simulatorApiUrl: "http://localhost:8080",
      exporterPort: 99999,
    };

    const result = ConfigSchema.safeParse(config);
    expect(result.success).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/config.test.ts`

Expected: FAIL with "Cannot find module '@/config/schema'"

**Step 3: Write config schema**

Create `app/config/schema.ts`:

```typescript
import { z } from "zod";

export const ConfigSchema = z.object({
  simulatorApiUrl: z.string().url(),
  exporterPort: z.number().int().min(1).max(65535),
  simulatorTimeout: z.number().int().positive().default(5000),
  scrapeTimeout: z.number().int().positive().default(10000),
  failOnError: z.boolean().default(true),
  logLevel: z.enum(["error", "warn", "info", "debug"]).default("info"),
  logFormat: z.enum(["json", "pretty"]).default("json"),
});

export type Config = z.infer<typeof ConfigSchema>;
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/config.test.ts`

Expected: PASS (all 4 tests)

**Step 5: Write failing test for config loader**

Add to `app/tests/unit/config.test.ts`:

```typescript
import { loadConfig } from "@/config/loader";

describe("loadConfig", () => {
  test("loads config from environment variables", () => {
    const env = {
      SIMULATOR_API_URL: "http://localhost:8080",
      EXPORTER_PORT: "9090",
    };

    const result = loadConfig(env);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.simulatorApiUrl).toBe("http://localhost:8080");
      expect(result.value.exporterPort).toBe(9090);
    }
  });

  test("returns error for missing required variables", () => {
    const env = {};

    const result = loadConfig(env);
    expect(result.ok).toBe(false);
  });

  test("parses numeric and boolean values", () => {
    const env = {
      SIMULATOR_API_URL: "http://localhost:8080",
      EXPORTER_PORT: "9090",
      SIMULATOR_TIMEOUT: "3000",
      FAIL_ON_ERROR: "false",
    };

    const result = loadConfig(env);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.simulatorTimeout).toBe(3000);
      expect(result.value.failOnError).toBe(false);
    }
  });
});
```

**Step 6: Run test to verify it fails**

Run: `bun test app/tests/unit/config.test.ts`

Expected: FAIL with "Cannot find module '@/config/loader'"

**Step 7: Write config loader**

Create `app/config/loader.ts`:

```typescript
import { ConfigSchema, type Config } from "./schema";

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function loadConfig(
  env: Record<string, string | undefined>,
): Result<Config> {
  try {
    const config = {
      simulatorApiUrl: env.SIMULATOR_API_URL,
      exporterPort: env.EXPORTER_PORT
        ? parseInt(env.EXPORTER_PORT, 10)
        : undefined,
      simulatorTimeout: env.SIMULATOR_TIMEOUT
        ? parseInt(env.SIMULATOR_TIMEOUT, 10)
        : undefined,
      scrapeTimeout: env.SCRAPE_TIMEOUT
        ? parseInt(env.SCRAPE_TIMEOUT, 10)
        : undefined,
      failOnError: env.FAIL_ON_ERROR ? env.FAIL_ON_ERROR === "true" : undefined,
      logLevel: env.LOG_LEVEL,
      logFormat: env.LOG_FORMAT,
    };

    const result = ConfigSchema.safeParse(config);

    if (!result.success) {
      return {
        ok: false,
        error: new Error(
          `Configuration validation failed: ${result.error.message}`,
        ),
      };
    }

    return { ok: true, value: result.data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}
```

**Step 8: Run test to verify it passes**

Run: `bun test app/tests/unit/config.test.ts`

Expected: PASS (all 7 tests)

**Step 9: Commit**

```bash
git add app/config/ app/tests/unit/config.test.ts
git commit -m "feat: add configuration module with Zod validation"
```

---

## Task 4: Logging Setup

**Files:**

- Create: `app/logging/logger.ts`
- Create: `app/tests/unit/logger.test.ts`

**Step 1: Write failing test for logger creation**

Create `app/tests/unit/logger.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { createLogger } from "@/logging/logger";

describe("createLogger", () => {
  test("creates logger with json format", () => {
    const logger = createLogger({ level: "info", format: "json" });
    expect(logger).toBeDefined();
    expect(logger.level).toBe("info");
  });

  test("creates logger with pretty format", () => {
    const logger = createLogger({ level: "debug", format: "pretty" });
    expect(logger).toBeDefined();
    expect(logger.level).toBe("debug");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/logger.test.ts`

Expected: FAIL with "Cannot find module '@/logging/logger'"

**Step 3: Write logger module**

Create `app/logging/logger.ts`:

```typescript
import pino from "pino";

export type LoggerConfig = {
  level: "error" | "warn" | "info" | "debug";
  format: "json" | "pretty";
};

export function createLogger(config: LoggerConfig) {
  return pino({
    level: config.level,
    transport:
      config.format === "pretty"
        ? {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "HH:MM:ss Z",
              ignore: "pid,hostname",
            },
          }
        : undefined,
  });
}

export type Logger = ReturnType<typeof createLogger>;
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/logger.test.ts`

Expected: PASS (2 tests)

**Step 5: Commit**

```bash
git add app/logging/ app/tests/unit/logger.test.ts
git commit -m "feat: add structured logging with pino"
```

---

## Task 5: Simulator Client Zod Schema

**Files:**

- Create: `app/simulator/schemas.ts`
- Create: `app/tests/unit/simulator-schemas.test.ts`

**Step 1: Analyze fixture response structure**

Run: `cat app/tests/fixtures/simulator-batch-response.json | head -20`

Review the structure to understand the response format.

**Step 2: Write failing test for schema validation**

Create `app/tests/unit/simulator-schemas.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { BatchResponseSchema } from "@/simulator/schemas";
import fs from "fs";

describe("BatchResponseSchema", () => {
  test("validates real simulator response", () => {
    const fixture = fs.readFileSync(
      "app/tests/fixtures/simulator-batch-response.json",
      "utf-8",
    );
    const data = JSON.parse(fixture);

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  test("validates mixed value types", () => {
    const data = {
      CORE_TEMP: "350.5",
      CORE_PRESSURE: "15.7",
      ALARMS_ACTIVE: "false",
      GAME_VERSION: "2.2.25.203",
    };

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  test("rejects invalid data", () => {
    const data = null;

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(false);
  });
});
```

**Step 3: Run test to verify it fails**

Run: `bun test app/tests/unit/simulator-schemas.test.ts`

Expected: FAIL with "Cannot find module '@/simulator/schemas'"

**Step 4: Write Zod schema based on response structure**

Create `app/simulator/schemas.ts`:

```typescript
import { z } from "zod";

// All values from simulator API come as strings
// We'll parse them to appropriate types during metric conversion
export const BatchResponseSchema = z.record(
  z.string(), // variable name
  z.string(), // variable value (always string from API)
);

export type BatchResponse = z.infer<typeof BatchResponseSchema>;
```

**Step 5: Run test to verify it passes**

Run: `bun test app/tests/unit/simulator-schemas.test.ts`

Expected: PASS (3 tests)

**Step 6: Commit**

```bash
git add app/simulator/schemas.ts app/tests/unit/simulator-schemas.test.ts
git commit -m "feat: add Zod schema for simulator batch response"
```

---

## Task 6: Simulator Client (TDD)

**Files:**

- Create: `app/simulator/client.ts`
- Create: `app/tests/unit/simulator-client.test.ts`

**Step 1: Write failing test for fetchBatchData**

Create `app/tests/unit/simulator-client.test.ts`:

```typescript
import { describe, test, expect, mock } from "bun:test";
import { fetchBatchData } from "@/simulator/client";

describe("fetchBatchData", () => {
  test("fetches and validates data successfully", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            CORE_TEMP: "350.5",
            CORE_PRESSURE: "15.7",
          }),
          { status: 200 },
        ),
      ),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value["CORE_TEMP"]).toBe("350.5");
    }
  });

  test("returns error on network failure", async () => {
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000);

    expect(result.ok).toBe(false);
  });

  test("returns error on non-200 status", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response("", { status: 503 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000);

    expect(result.ok).toBe(false);
  });

  test("returns error on invalid response data", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response("invalid json", { status: 200 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000);

    expect(result.ok).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/simulator-client.test.ts`

Expected: FAIL with "Cannot find module '@/simulator/client'"

**Step 3: Write simulator client implementation**

Create `app/simulator/client.ts`:

```typescript
import { BatchResponseSchema, type BatchResponse } from "./schemas";

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export class NetworkError extends Error {
  constructor(
    message: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "NetworkError";
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

export async function fetchBatchData(
  apiUrl: string,
  timeout: number,
): Promise<
  Result<BatchResponse, NetworkError | ValidationError | TimeoutError>
> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(`${apiUrl}/?variable=WEBSERVER_BATCH_GET`, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        ok: false,
        error: new NetworkError(
          `HTTP ${response.status}: ${response.statusText}`,
        ),
      };
    }

    const data = await response.json();
    const validated = BatchResponseSchema.safeParse(data);

    if (!validated.success) {
      return {
        ok: false,
        error: new ValidationError("Invalid response format", validated.error),
      };
    }

    return { ok: true, value: validated.data };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        error: new TimeoutError(`Request timed out after ${timeout}ms`),
      };
    }

    return {
      ok: false,
      error: new NetworkError("Failed to fetch data", error),
    };
  }
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/simulator-client.test.ts`

Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/simulator/client.ts app/tests/unit/simulator-client.test.ts
git commit -m "feat: add simulator client with error handling"
```

---

## Task 7: Metric Type Inference (TDD)

**Files:**

- Create: `app/metrics/type-inference.ts`
- Create: `app/tests/unit/type-inference.test.ts`

**Step 1: Write failing test for type inference**

Create `app/tests/unit/type-inference.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { inferMetricType } from "@/metrics/type-inference";

describe("inferMetricType", () => {
  test("identifies counters", () => {
    expect(inferMetricType("REQUESTS_COUNTER")).toBe("counter");
    expect(inferMetricType("CORE_IODINE_CUMULATIVE")).toBe("counter");
    expect(inferMetricType("ERRORS_TOTAL")).toBe("counter");
    expect(inferMetricType("TIME")).toBe("counter");
    expect(inferMetricType("TIME_STAMP")).toBe("counter");
  });

  test("identifies gauges", () => {
    expect(inferMetricType("CORE_TEMP")).toBe("gauge");
    expect(inferMetricType("CORE_TEMPERATURE")).toBe("gauge");
    expect(inferMetricType("CORE_PRESSURE")).toBe("gauge");
    expect(inferMetricType("PUMP_SPEED")).toBe("gauge");
    expect(inferMetricType("TANK_LEVEL")).toBe("gauge");
    expect(inferMetricType("COOLANT_VOLUME")).toBe("gauge");
    expect(inferMetricType("VALVE_POSITION")).toBe("gauge");
    expect(inferMetricType("ROD_POS_ACTUAL")).toBe("gauge");
    expect(inferMetricType("POWER_PERCENT")).toBe("gauge");
    expect(inferMetricType("CORE_INTEGRITY")).toBe("gauge");
    expect(inferMetricType("CORE_WEAR")).toBe("gauge");
    expect(inferMetricType("CORE_STATE")).toBe("gauge");
    expect(inferMetricType("PUMP_MODE")).toBe("gauge");
  });

  test("defaults to gauge for unknown patterns", () => {
    expect(inferMetricType("UNKNOWN_VARIABLE")).toBe("gauge");
    expect(inferMetricType("SOME_RANDOM_METRIC")).toBe("gauge");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/type-inference.test.ts`

Expected: FAIL with "Cannot find module '@/metrics/type-inference'"

**Step 3: Write type inference implementation**

Create `app/metrics/type-inference.ts`:

```typescript
export type MetricType = "counter" | "gauge";

export function inferMetricType(variableName: string): MetricType {
  const name = variableName.toUpperCase();

  // Counter patterns - monotonically increasing values
  if (
    name.includes("COUNTER") ||
    name.includes("CUMULATIVE") ||
    name.includes("TOTAL") ||
    name === "TIME" ||
    name === "TIME_STAMP"
  ) {
    return "counter";
  }

  // Everything else is a gauge (default)
  return "gauge";
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/type-inference.test.ts`

Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add app/metrics/type-inference.ts app/tests/unit/type-inference.test.ts
git commit -m "feat: add metric type inference logic"
```

---

## Task 8: Label Extraction (TDD)

**Files:**

- Create: `app/metrics/label-extraction.ts`
- Create: `app/tests/unit/label-extraction.test.ts`

**Step 1: Write failing test for label extraction**

Create `app/tests/unit/label-extraction.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { extractLabels, getMetricGroup } from "@/metrics/label-extraction";

describe("extractLabels", () => {
  test("extracts fuel bay labels", () => {
    const result = extractLabels("CORE_FUEL_3_TEMPERATURE");
    expect(result).toEqual({
      bay: "3",
      metric: "temperature",
    });
  });

  test("extracts pump labels", () => {
    const result = extractLabels("COOLANT_CORE_CIRCULATION_PUMP_0_SPEED");
    expect(result).toEqual({
      type: "circulation",
      loop: "0",
      metric: "speed",
    });
  });

  test("extracts rod bank labels", () => {
    const result = extractLabels("ROD_BANK_POS_A_ACTUAL");
    expect(result).toEqual({
      bank: "A",
      metric: "position_actual",
    });
  });

  test("returns empty object for variables without labels", () => {
    const result = extractLabels("CORE_TEMP");
    expect(result).toEqual({});
  });
});

describe("getMetricGroup", () => {
  test("identifies core metrics", () => {
    expect(getMetricGroup("CORE_TEMP")).toBe("nucleares_core");
    expect(getMetricGroup("CORE_PRESSURE")).toBe("nucleares_core");
  });

  test("identifies fuel metrics", () => {
    expect(getMetricGroup("CORE_FUEL_3_TEMPERATURE")).toBe("nucleares_fuel");
  });

  test("identifies coolant metrics", () => {
    expect(getMetricGroup("COOLANT_CORE_CIRCULATION_PUMP_0_SPEED")).toBe(
      "nucleares_coolant",
    );
  });

  test("identifies rod metrics", () => {
    expect(getMetricGroup("ROD_BANK_POS_A_ACTUAL")).toBe("nucleares_rod");
  });

  test("identifies game metrics", () => {
    expect(getMetricGroup("GAME_VERSION")).toBe("nucleares_game");
    expect(getMetricGroup("TIME")).toBe("nucleares_game");
  });

  test("defaults to nucleares_system for unknown", () => {
    expect(getMetricGroup("UNKNOWN_VARIABLE")).toBe("nucleares_system");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/label-extraction.test.ts`

Expected: FAIL with "Cannot find module '@/metrics/label-extraction'"

**Step 3: Write label extraction implementation**

Create `app/metrics/label-extraction.ts`:

```typescript
export type Labels = Record<string, string>;

export function extractLabels(variableName: string): Labels {
  const labels: Labels = {};

  // Extract fuel bay number: CORE_FUEL_3_TEMPERATURE -> bay: "3"
  const fuelMatch = variableName.match(/FUEL_(\d+)/);
  if (fuelMatch) {
    labels.bay = fuelMatch[1];
    const metricPart = variableName.split(`FUEL_${fuelMatch[1]}_`)[1];
    if (metricPart) {
      labels.metric = metricPart.toLowerCase();
    }
    return labels;
  }

  // Extract pump info: COOLANT_CORE_CIRCULATION_PUMP_0_SPEED
  const pumpMatch = variableName.match(/(\w+)_PUMP_(\d+)_(\w+)/);
  if (pumpMatch) {
    const pumpType = pumpMatch[1].toLowerCase();
    if (pumpType.includes("circulation")) {
      labels.type = "circulation";
    }
    labels.loop = pumpMatch[2];
    labels.metric = pumpMatch[3].toLowerCase();
    return labels;
  }

  // Extract rod bank: ROD_BANK_POS_A_ACTUAL -> bank: "A"
  const rodMatch = variableName.match(/ROD_BANK_POS_([A-Z])_(\w+)/);
  if (rodMatch) {
    labels.bank = rodMatch[1];
    labels.metric = `position_${rodMatch[2].toLowerCase()}`;
    return labels;
  }

  return labels;
}

export function getMetricGroup(variableName: string): string {
  const name = variableName.toUpperCase();

  if (name.startsWith("GAME_") || name === "TIME" || name === "TIME_STAMP") {
    return "nucleares_game";
  }

  if (name.startsWith("CORE_FUEL")) {
    return "nucleares_fuel";
  }

  if (name.startsWith("CORE_")) {
    return "nucleares_core";
  }

  if (name.includes("COOLANT") || name.includes("PUMP")) {
    return "nucleares_coolant";
  }

  if (name.startsWith("ROD_")) {
    return "nucleares_rod";
  }

  if (name.includes("STEAM")) {
    return "nucleares_steam";
  }

  if (name.includes("TURBINE")) {
    return "nucleares_turbine";
  }

  if (name.includes("VALVE")) {
    return "nucleares_valve";
  }

  if (
    name.includes("RADIATION") ||
    name.includes("IODINE") ||
    name.includes("XENON")
  ) {
    return "nucleares_radiation";
  }

  if (name.includes("CHEM") || name.includes("BORON")) {
    return "nucleares_chemistry";
  }

  if (name.includes("EMERGENCY")) {
    return "nucleares_emergency";
  }

  return "nucleares_system";
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/label-extraction.test.ts`

Expected: PASS (10 tests)

**Step 5: Commit**

```bash
git add app/metrics/label-extraction.ts app/tests/unit/label-extraction.test.ts
git commit -m "feat: add label extraction for metric grouping"
```

---

## Task 9: Metric Parser (TDD)

**Files:**

- Create: `app/metrics/parser.ts`
- Create: `app/tests/unit/parser.test.ts`

**Step 1: Write failing test for parsing simulator data**

Create `app/tests/unit/parser.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { parseMetrics, type ParsedMetric } from "@/metrics/parser";

describe("parseMetrics", () => {
  test("parses numeric values", () => {
    const data = {
      CORE_TEMP: "350.5",
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0].name).toBe("nucleares_core");
      expect(result.value[0].value).toBe(350.5);
      expect(result.value[0].type).toBe("gauge");
    }
  });

  test("parses boolean values to 0/1", () => {
    const data = {
      ALARMS_ACTIVE: "true",
      PUMP_RUNNING: "false",
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value[0].value).toBe(1);
      expect(result.value[1].value).toBe(0);
    }
  });

  test("extracts and includes labels", () => {
    const data = {
      CORE_FUEL_3_TEMPERATURE: "450.2",
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value[0].labels).toEqual({
        bay: "3",
        metric: "temperature",
      });
    }
  });

  test("skips HTML variables", () => {
    const data = {
      CORE_TEMP: "350.5",
      INVENTORY_HTML: "<html>...</html>",
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0].variableName).toBe("CORE_TEMP");
    }
  });

  test("returns error for invalid numeric value", () => {
    const data = {
      CORE_TEMP: "not-a-number",
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/parser.test.ts`

Expected: FAIL with "Cannot find module '@/metrics/parser'"

**Step 3: Write parser implementation**

Create `app/metrics/parser.ts`:

```typescript
import { inferMetricType, type MetricType } from "./type-inference";
import { extractLabels, getMetricGroup, type Labels } from "./label-extraction";
import type { BatchResponse } from "@/simulator/schemas";

export type ParsedMetric = {
  name: string;
  variableName: string;
  value: number;
  type: MetricType;
  labels: Labels;
};

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export class ParseError extends Error {
  constructor(
    message: string,
    public variableName: string,
  ) {
    super(message);
    this.name = "ParseError";
  }
}

function parseValue(value: string, variableName: string): number {
  // Skip HTML variables
  if (variableName.endsWith("_HTML")) {
    throw new ParseError("HTML variables are not supported", variableName);
  }

  // Parse boolean
  if (value === "true") return 1;
  if (value === "false") return 0;

  // Parse number
  const num = parseFloat(value);
  if (isNaN(num)) {
    throw new ParseError(
      `Cannot parse value "${value}" as number`,
      variableName,
    );
  }

  return num;
}

export function parseMetrics(
  data: BatchResponse,
): Result<ParsedMetric[], ParseError> {
  const metrics: ParsedMetric[] = [];

  for (const [variableName, valueStr] of Object.entries(data)) {
    try {
      // Skip HTML variables
      if (variableName.endsWith("_HTML")) {
        continue;
      }

      // Skip JSON variables for now (can be enhanced later)
      if (variableName.endsWith("_JSON")) {
        continue;
      }

      const value = parseValue(valueStr, variableName);
      const type = inferMetricType(variableName);
      const labels = extractLabels(variableName);
      const name = getMetricGroup(variableName);

      metrics.push({
        name,
        variableName,
        value,
        type,
        labels,
      });
    } catch (error) {
      if (error instanceof ParseError) {
        return { ok: false, error };
      }
      return {
        ok: false,
        error: new ParseError(
          `Unexpected error parsing ${variableName}: ${error}`,
          variableName,
        ),
      };
    }
  }

  return { ok: true, value: metrics };
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/parser.test.ts`

Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add app/metrics/parser.ts app/tests/unit/parser.test.ts
git commit -m "feat: add metric parser with value conversion"
```

---

## Task 10: Prometheus Formatter (TDD)

**Files:**

- Create: `app/metrics/formatter.ts`
- Create: `app/tests/unit/formatter.test.ts`

**Step 1: Write failing test for Prometheus text format**

Create `app/tests/unit/formatter.test.ts`:

```typescript
import { describe, test, expect } from "bun:test";
import { formatPrometheusMetrics } from "@/metrics/formatter";
import type { ParsedMetric } from "@/metrics/parser";

describe("formatPrometheusMetrics", () => {
  test("formats gauge metric without labels", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_core",
        variableName: "CORE_TEMP",
        value: 350.5,
        type: "gauge",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain("# TYPE nucleares_core gauge");
    expect(output).toContain('nucleares_core{variable="CORE_TEMP"} 350.5');
  });

  test("formats counter metric", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_radiation",
        variableName: "CORE_IODINE_CUMULATIVE",
        value: 12345,
        type: "counter",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain("# TYPE nucleares_radiation counter");
    expect(output).toContain(
      'nucleares_radiation{variable="CORE_IODINE_CUMULATIVE"} 12345',
    );
  });

  test("formats metric with labels", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_fuel",
        variableName: "CORE_FUEL_3_TEMPERATURE",
        value: 450.2,
        type: "gauge",
        labels: { bay: "3", metric: "temperature" },
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain(
      'nucleares_fuel{variable="CORE_FUEL_3_TEMPERATURE",bay="3",metric="temperature"} 450.2',
    );
  });

  test("groups metrics by name and type", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_core",
        variableName: "CORE_TEMP",
        value: 350.5,
        type: "gauge",
        labels: {},
      },
      {
        name: "nucleares_core",
        variableName: "CORE_PRESSURE",
        value: 15.7,
        type: "gauge",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    const typeLines = output.match(/# TYPE nucleares_core gauge/g);
    expect(typeLines).toHaveLength(1); // Only one TYPE line for grouped metrics
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/unit/formatter.test.ts`

Expected: FAIL with "Cannot find module '@/metrics/formatter'"

**Step 3: Write formatter implementation**

Create `app/metrics/formatter.ts`:

```typescript
import type { ParsedMetric } from "./parser";

function escapeLabel(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
}

function formatLabels(
  variableName: string,
  labels: Record<string, string>,
): string {
  const allLabels = { variable: variableName, ...labels };
  const labelPairs = Object.entries(allLabels)
    .map(([key, value]) => `${key}="${escapeLabel(value)}"`)
    .join(",");
  return `{${labelPairs}}`;
}

export function formatPrometheusMetrics(metrics: ParsedMetric[]): string {
  const lines: string[] = [];
  const metricGroups = new Map<
    string,
    { type: string; metrics: ParsedMetric[] }
  >();

  // Group metrics by name
  for (const metric of metrics) {
    const key = metric.name;
    if (!metricGroups.has(key)) {
      metricGroups.set(key, { type: metric.type, metrics: [] });
    }
    metricGroups.get(key)!.metrics.push(metric);
  }

  // Format each group
  for (const [name, group] of metricGroups) {
    lines.push(`# TYPE ${name} ${group.type}`);
    for (const metric of group.metrics) {
      const labels = formatLabels(metric.variableName, metric.labels);
      lines.push(`${name}${labels} ${metric.value}`);
    }
  }

  return lines.join("\n") + "\n";
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/unit/formatter.test.ts`

Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/metrics/formatter.ts app/tests/unit/formatter.test.ts
git commit -m "feat: add Prometheus text format formatter"
```

---

## Task 11: HTTP Server Handlers (TDD)

**Files:**

- Create: `app/server/handlers.ts`
- Create: `app/tests/integration/handlers.test.ts`

**Step 1: Write failing test for /metrics handler**

Create `app/tests/integration/handlers.test.ts`:

```typescript
import { describe, test, expect, mock } from "bun:test";
import { handleMetrics, handleHealth, handleReady } from "@/server/handlers";
import type { Config } from "@/config/schema";
import type { Logger } from "@/logging/logger";

const mockLogger: Logger = {
  info: mock(() => {}),
  error: mock(() => {}),
  warn: mock(() => {}),
  debug: mock(() => {}),
} as any;

const mockConfig: Config = {
  simulatorApiUrl: "http://localhost:8080",
  exporterPort: 9090,
  simulatorTimeout: 5000,
  scrapeTimeout: 10000,
  failOnError: true,
  logLevel: "info",
  logFormat: "json",
};

describe("handleMetrics", () => {
  test("returns metrics on success", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            CORE_TEMP: "350.5",
            CORE_PRESSURE: "15.7",
          }),
          { status: 200 },
        ),
      ),
    );
    global.fetch = mockFetch as any;

    const response = await handleMetrics(mockConfig, mockLogger);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/plain; version=0.0.4",
    );
    const body = await response.text();
    expect(body).toContain("# TYPE");
    expect(body).toContain("nucleares_core");
  });

  test("returns 503 on simulator error", async () => {
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch as any;

    const response = await handleMetrics(mockConfig, mockLogger);

    expect(response.status).toBe(503);
  });
});

describe("handleHealth", () => {
  test("returns 200 OK", async () => {
    const response = await handleHealth();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
  });
});

describe("handleReady", () => {
  test("returns 200 when simulator is reachable", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response("", { status: 200 })),
    );
    global.fetch = mockFetch as any;

    const response = await handleReady(mockConfig, mockLogger);

    expect(response.status).toBe(200);
  });

  test("returns 503 when simulator is unreachable", async () => {
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch as any;

    const response = await handleReady(mockConfig, mockLogger);

    expect(response.status).toBe(503);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `bun test app/tests/integration/handlers.test.ts`

Expected: FAIL with "Cannot find module '@/server/handlers'"

**Step 3: Write handlers implementation**

Create `app/server/handlers.ts`:

```typescript
import { fetchBatchData } from "@/simulator/client";
import { parseMetrics } from "@/metrics/parser";
import { formatPrometheusMetrics } from "@/metrics/formatter";
import type { Config } from "@/config/schema";
import type { Logger } from "@/logging/logger";

export async function handleMetrics(
  config: Config,
  logger: Logger,
): Promise<Response> {
  const startTime = Date.now();

  // Fetch data from simulator
  const fetchResult = await fetchBatchData(
    config.simulatorApiUrl,
    config.simulatorTimeout,
  );

  if (!fetchResult.ok) {
    logger.error(
      {
        error_type: fetchResult.error.name,
        error_message: fetchResult.error.message,
      },
      "failed to fetch from simulator",
    );

    return new Response("Failed to fetch metrics from simulator\n", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }

  // Parse metrics
  const parseResult = parseMetrics(fetchResult.value);

  if (!parseResult.ok) {
    logger.error(
      {
        error_type: parseResult.error.name,
        error_message: parseResult.error.message,
        variable: parseResult.error.variableName,
      },
      "failed to parse metrics",
    );

    return new Response("Failed to parse metrics\n", {
      status: 503,
      headers: { "Content-Type": "text/plain" },
    });
  }

  // Format as Prometheus text
  const output = formatPrometheusMetrics(parseResult.value);

  const duration = Date.now() - startTime;

  logger.info(
    {
      scrape_duration_ms: duration,
      variables_fetched: Object.keys(fetchResult.value).length,
      metrics_exported: parseResult.value.length,
    },
    "scrape completed",
  );

  return new Response(output, {
    status: 200,
    headers: { "Content-Type": "text/plain; version=0.0.4" },
  });
}

export async function handleHealth(): Promise<Response> {
  return Response.json({ status: "ok" }, { status: 200 });
}

export async function handleReady(
  config: Config,
  logger: Logger,
): Promise<Response> {
  try {
    const response = await fetch(config.simulatorApiUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(config.simulatorTimeout),
    });

    if (response.ok) {
      return Response.json({ status: "ready" }, { status: 200 });
    }

    return Response.json({ status: "not ready" }, { status: 503 });
  } catch (error) {
    logger.error({ error }, "simulator not reachable");
    return Response.json({ status: "not ready" }, { status: 503 });
  }
}
```

**Step 4: Run test to verify it passes**

Run: `bun test app/tests/integration/handlers.test.ts`

Expected: PASS (5 tests)

**Step 5: Commit**

```bash
git add app/server/handlers.ts app/tests/integration/handlers.test.ts
git commit -m "feat: add HTTP request handlers for metrics and health"
```

---

## Task 12: HTTP Server

**Files:**

- Create: `app/server/http.ts`
- Create: `app/main.ts`

**Step 1: Write HTTP server with routing**

Create `app/server/http.ts`:

```typescript
import { handleMetrics, handleHealth, handleReady } from "./handlers";
import type { Config } from "@/config/schema";
import type { Logger } from "@/logging/logger";

export function createServer(config: Config, logger: Logger) {
  return Bun.serve({
    port: config.exporterPort,
    async fetch(req) {
      const url = new URL(req.url);
      const startTime = Date.now();

      logger.info(
        {
          method: req.method,
          path: url.pathname,
        },
        "request received",
      );

      let response: Response;

      if (url.pathname === "/metrics") {
        response = await handleMetrics(config, logger);
      } else if (url.pathname === "/health") {
        response = await handleHealth();
      } else if (url.pathname === "/ready") {
        response = await handleReady(config, logger);
      } else {
        response = new Response("Not Found", { status: 404 });
      }

      const duration = Date.now() - startTime;

      logger.info(
        {
          method: req.method,
          path: url.pathname,
          status: response.status,
          duration_ms: duration,
        },
        "request completed",
      );

      return response;
    },
  });
}
```

**Step 2: Write main entry point**

Create `app/main.ts`:

```typescript
import { loadConfig } from "./config/loader";
import { createLogger } from "./logging/logger";
import { createServer } from "./server/http";

async function main() {
  // Load configuration
  const configResult = loadConfig(process.env);

  if (!configResult.ok) {
    console.error("Failed to load configuration:", configResult.error.message);
    process.exit(1);
  }

  const config = configResult.value;

  // Create logger
  const logger = createLogger({
    level: config.logLevel,
    format: config.logFormat,
  });

  logger.info(
    {
      config: {
        simulatorApiUrl: config.simulatorApiUrl,
        exporterPort: config.exporterPort,
        simulatorTimeout: config.simulatorTimeout,
        scrapeTimeout: config.scrapeTimeout,
        failOnError: config.failOnError,
        logLevel: config.logLevel,
        logFormat: config.logFormat,
      },
    },
    "starting nucleares-exporter",
  );

  // Start server
  const server = createServer(config, logger);

  logger.info(
    {
      port: config.exporterPort,
      url: `http://localhost:${config.exporterPort}`,
    },
    "server started",
  );

  // Handle shutdown
  process.on("SIGINT", () => {
    logger.info("shutting down");
    server.stop();
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    logger.info("shutting down");
    server.stop();
    process.exit(0);
  });
}

main();
```

**Step 3: Create .env file for testing**

Create `.env`:

```bash
SIMULATOR_API_URL=http://172.17.0.1:8080
EXPORTER_PORT=9090
LOG_LEVEL=debug
LOG_FORMAT=pretty
```

**Step 4: Test the server manually**

Run: `bun run app/main.ts`

Expected: Server starts on port 9090

Test endpoints:

- `curl http://localhost:9090/health` → should return `{"status":"ok"}`
- `curl http://localhost:9090/ready` → should return ready status
- `curl http://localhost:9090/metrics` → should return Prometheus metrics

**Step 5: Stop server and commit**

```bash
git add app/server/http.ts app/main.ts .env
git commit -m "feat: add HTTP server with routing and main entry point"
```

---

## Task 13: Integration Testing

**Files:**

- Create: `app/tests/integration/end-to-end.test.ts`

**Step 1: Write end-to-end integration test**

Create `app/tests/integration/end-to-end.test.ts`:

```typescript
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import type { Server } from "bun";

describe("End-to-End Integration", () => {
  let server: Server;

  beforeAll(() => {
    // Set test environment
    process.env.SIMULATOR_API_URL = "http://localhost:8080";
    process.env.EXPORTER_PORT = "9091";
    process.env.LOG_LEVEL = "error";

    // Import and start server
    const { loadConfig } = require("@/config/loader");
    const { createLogger } = require("@/logging/logger");
    const { createServer } = require("@/server/http");

    const configResult = loadConfig(process.env);
    if (!configResult.ok) throw configResult.error;

    const logger = createLogger({
      level: configResult.value.logLevel,
      format: configResult.value.logFormat,
    });

    server = createServer(configResult.value, logger);
  });

  afterAll(() => {
    server.stop();
  });

  test("GET /health returns 200", async () => {
    const response = await fetch("http://localhost:9091/health");
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.status).toBe("ok");
  });

  test("GET /metrics returns Prometheus format", async () => {
    const response = await fetch("http://localhost:9091/metrics");
    expect(response.headers.get("Content-Type")).toContain("text/plain");

    const text = await response.text();
    // Should contain TYPE declarations
    expect(text).toContain("# TYPE");
  });

  test("GET /unknown returns 404", async () => {
    const response = await fetch("http://localhost:9091/unknown");
    expect(response.status).toBe(404);
  });
});
```

**Step 2: Run integration tests**

Run: `bun test app/tests/integration/end-to-end.test.ts`

Expected: PASS (3 tests) if simulator is running, or failures if not (that's OK for now)

**Step 3: Commit**

```bash
git add app/tests/integration/end-to-end.test.ts
git commit -m "test: add end-to-end integration tests"
```

---

## Task 14: Documentation

**Files:**

- Create: `README.md`
- Modify: `.env.example`

**Step 1: Write comprehensive README**

Create `README.md`:

````markdown
# Nuclear Reactor Prometheus Exporter

A Prometheus exporter for the Nuclear Reactor Simulator that exports all ~436 reactor variables as properly labeled and typed metrics.

## Features

- **Batch API requests** - Fetches all variables via `WEBSERVER_BATCH_GET` in one request
- **Intelligent metric grouping** - Groups related metrics with labels (e.g., `nucleares_fuel{bay="3"}`)
- **Automatic type inference** - Infers counter vs gauge from variable names
- **Runtime validation** - Zod schemas validate API responses
- **Structured logging** - JSON logging with pino
- **Result types** - Clean error handling without exceptions

## Quick Start

### Prerequisites

- Bun runtime installed
- Nuclear Reactor Simulator running on `http://172.17.0.1:8080`

### Installation

```bash
# Clone repository
git clone <repo-url>
cd nucleares-exporter

# Install dependencies
bun install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
```
````

### Running

```bash
# Development mode (with watch)
bun run dev

# Production mode
bun run app/main.ts

# Build standalone binary
bun run build
./nucleares-exporter
```

### Testing

```bash
# Run all tests
bun test

# Run tests in watch mode
bun run test:watch

# Run specific test file
bun test app/tests/unit/parser.test.ts
```

## Configuration

All configuration via environment variables:

| Variable            | Required | Default | Description                              |
| ------------------- | -------- | ------- | ---------------------------------------- |
| `SIMULATOR_API_URL` | Yes      | -       | Nuclear Reactor Simulator API URL        |
| `EXPORTER_PORT`     | Yes      | -       | Port for exporter HTTP server            |
| `SIMULATOR_TIMEOUT` | No       | 5000    | API request timeout (ms)                 |
| `SCRAPE_TIMEOUT`    | No       | 10000   | Max scrape duration (ms)                 |
| `FAIL_ON_ERROR`     | No       | true    | Fail scrape on simulator errors          |
| `LOG_LEVEL`         | No       | info    | Logging level (error, warn, info, debug) |
| `LOG_FORMAT`        | No       | json    | Log format (json, pretty)                |

## Endpoints

- `GET /metrics` - Prometheus metrics in text format
- `GET /health` - Health check (always returns 200)
- `GET /ready` - Readiness check (checks simulator connectivity)

## Metric Groups

Metrics are organized into logical groups with labels:

- `nucleares_game` - Game/system info
- `nucleares_core` - Core reactor metrics
- `nucleares_fuel{bay}` - Fuel bay metrics
- `nucleares_coolant{loop}` - Coolant system metrics
- `nucleares_rod{bank}` - Control rod positions
- `nucleares_pump{type,loop}` - Pump speeds/states
- `nucleares_radiation` - Radiation levels
- `nucleares_chemistry` - Chemical systems

All metrics include a `variable` label with the original variable name.

## Architecture

```
┌─────────────┐         ┌──────────────┐         ┌────────────┐
│ Prometheus  │ scrape  │  Exporter    │  fetch  │ Simulator  │
│             ├────────>│  :9090       ├────────>│ API :8080  │
└─────────────┘         └──────────────┘         └────────────┘
                             │
                             │ parse & format
                             ▼
                        ┌──────────────┐
                        │  Metrics     │
                        │  - Grouped   │
                        │  - Labeled   │
                        │  - Typed     │
                        └──────────────┘
```

**Synchronous fetch-on-scrape**: Each Prometheus scrape triggers a fresh fetch from the simulator API.

## Development

### Project Structure

```
nucleares-exporter/
├── app/
│   ├── main.ts                    # Entry point
│   ├── config/                    # Configuration
│   ├── logging/                   # Structured logging
│   ├── simulator/                 # API client
│   ├── metrics/                   # Parsing & formatting
│   ├── server/                    # HTTP server
│   └── tests/                     # All tests
├── docs/                          # Documentation
└── devenv.nix                     # Dev environment
```

### Code Standards

- **TDD**: Write tests before implementation
- **Result types**: Use `Result<T, E>` for error handling
- **Pure functions**: Prefer functional style
- **No over-abstraction**: Keep it simple (YAGNI)
- **Structured logging**: Use pino with context
- **Type safety**: Zod for runtime validation

## License

[Add your license here]

````

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: add comprehensive README"
````

---

## Task 15: Final Testing & Verification

**Files:**

- N/A (testing phase)

**Step 1: Run all tests**

Run: `bun test`

Expected: All tests pass

**Step 2: Format code**

Run: `bun run format`

Expected: All files formatted

**Step 3: Lint code**

Run: `bun run lint`

Expected: No linting errors (or fix any that appear)

**Step 4: Test against real simulator (if available)**

Run: `bun run app/main.ts`

Then in another terminal:

```bash
curl http://localhost:9090/health
curl http://localhost:9090/ready
curl http://localhost:9090/metrics | head -50
```

Expected: Metrics returned successfully

**Step 5: Build standalone binary**

Run: `bun run build`

Expected: `nucleares-exporter` binary created

Test: `./nucleares-exporter`

**Step 6: Final commit**

```bash
git add -A
git commit -m "chore: format and lint all code"
```

---

## Task 16: Merge to Main

**Files:**

- N/A (git operations)

**Step 1: Review all changes**

Run: `git log --oneline main..HEAD`

Expected: List of all commits made

**Step 2: Push branch**

Run: `git push -u origin third`

Expected: Branch pushed to remote

**Step 3: Create pull request (if using GitHub/GitLab)**

Or merge directly:

```bash
git checkout main
git merge third
git push origin main
```

**Step 4: Clean up worktree**

```bash
cd ..
git worktree remove .worktrees/third
git branch -d third
```

---

## Summary

This plan implements a complete Prometheus exporter following TDD principles:

**Completed:**

- ✅ Project setup with TypeScript, Bun, and dependencies
- ✅ Configuration module with Zod validation
- ✅ Structured logging with pino
- ✅ Simulator API client with error handling
- ✅ Metric type inference (counter vs gauge)
- ✅ Label extraction for grouping
- ✅ Metric parser with value conversion
- ✅ Prometheus text format formatter
- ✅ HTTP server with /metrics, /health, /ready endpoints
- ✅ Comprehensive test coverage (unit + integration)
- ✅ Documentation

**Architecture:** Synchronous fetch-on-scrape, Result types for errors, manual Zod schemas, TDD throughout

**Next Steps:** Test against real simulator, deploy to production, set up Prometheus scraping
