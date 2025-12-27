import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import type { Server } from "bun";
import { loadConfig } from "@/config/loader";
import { createLogger } from "@/logging/logger";
import { createServer } from "@/server/server";

// These tests run against the real simulator API
// Set SKIP_E2E=1 to skip them if the simulator is not available
const SKIP_E2E = process.env.SKIP_E2E === "1";

if (!SKIP_E2E) {
  describe("End-to-End Integration Tests", () => {
    let server: Server;
    let baseUrl: string;

    beforeAll(() => {
      const configResult = loadConfig({
        SIMULATOR_API_URL:
          process.env.SIMULATOR_API_URL || "http://172.17.0.1:8080",
        EXPORTER_PORT: "19090", // Use different port for tests
        SIMULATOR_TIMEOUT: "5000",
        SCRAPE_TIMEOUT: "10000",
        FAIL_ON_ERROR: "true",
        LOG_LEVEL: "error", // Reduce noise in tests
        LOG_FORMAT: "json",
      });

      if (!configResult.ok) {
        throw new Error(`Failed to load config: ${configResult.error.message}`);
      }

      const logger = createLogger({ level: "error", format: "json" });
      server = createServer(configResult.value, logger);
      baseUrl = `http://localhost:${server.port}`;
    });

    afterAll(() => {
      server.stop();
    });

    test("/metrics returns Prometheus format", async () => {
      const response = await fetch(`${baseUrl}/metrics`);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe(
        "text/plain; version=0.0.4",
      );

      const body = await response.text();

      // Should contain TYPE declarations
      expect(body).toContain("# TYPE nucleares_");

      // Should contain metrics with labels
      expect(body).toMatch(/nucleares_\w+\{variable="[^"]+"\}/);

      // Should end with newline
      expect(body.endsWith("\n")).toBe(true);
    }, 10000);

    test("/health returns OK when simulator is reachable", async () => {
      const response = await fetch(`${baseUrl}/health`);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/json");

      const body = await response.json();
      expect(body).toEqual({ status: "ok" });
    });

    test("/ready returns ready status", async () => {
      const response = await fetch(`${baseUrl}/ready`);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/json");

      const body = await response.json();
      expect(body).toEqual({ status: "ready" });
    });

    test("unknown routes return 404", async () => {
      const response = await fetch(`${baseUrl}/unknown`);

      expect(response.status).toBe(404);
      const body = await response.text();
      expect(body).toBe("Not Found");
    });

    test("/metrics contains expected metric groups", async () => {
      const response = await fetch(`${baseUrl}/metrics`);
      const body = await response.text();

      // Verify we have metrics from different subsystems
      const expectedGroups = [
        "nucleares_core",
        "nucleares_fuel",
        "nucleares_coolant",
        "nucleares_rod",
      ];

      for (const group of expectedGroups) {
        expect(body).toContain(`# TYPE ${group}`);
      }
    }, 10000);

    test("/metrics contains properly formatted labels", async () => {
      const response = await fetch(`${baseUrl}/metrics`);
      const body = await response.text();

      // Check for fuel bay labels
      expect(body).toMatch(
        /nucleares_fuel\{variable="CORE_FUEL_\d+_[^"]+",bay="\d+"/,
      );

      // Check for pump labels
      expect(body).toMatch(/nucleares_coolant\{[^}]*loop="\d+"/);

      // Check that rod metrics exist (actual data uses numbers 0-8, not letters A-H)
      expect(body).toContain('nucleares_rod{variable="ROD_BANK_POS_');
    }, 10000);
  });
} else {
  describe.skip("End-to-End Integration Tests", () => {
    test.skip("skipped due to SKIP_E2E=1", () => {});
  });
}
