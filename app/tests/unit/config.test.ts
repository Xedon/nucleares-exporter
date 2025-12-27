import { describe, test, expect } from "bun:test";
import { ConfigSchema } from "@/config/schema";
import { loadConfig } from "@/config/loader";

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
