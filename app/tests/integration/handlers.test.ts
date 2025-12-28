import { describe, test, expect, mock, vi, afterEach } from "bun:test";
import { handleMetrics, handleHealth, handleReady } from "@/server/handlers";
import type { Config } from "@/config/schema";
import { createLogger } from "@/logging/logger";
import * as client from "@/simulator/client";

const mockConfig: Config = {
  simulatorApiUrl: new URL("http://localhost:8080"),
  exporterPort: 9090,
  simulatorTimeout: 5000,
  scrapeTimeout: 10000,
  failOnError: true,
  logLevel: "info",
  logFormat: "json",
};

const mockLogger = createLogger({ level: "error", format: "json" });

describe("handleMetrics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("passes logger to fetchBatchData", async () => {
    const mockBatchData = [
      { variable: "CORE_TEMP", value: 350.5, unit: "celsius" },
    ];

    const spy = vi.spyOn(client, "fetchBatchData").mockResolvedValue({
      ok: true,
      value: mockBatchData,
    });

    await handleMetrics(mockConfig, mockLogger);

    expect(spy).toHaveBeenCalledWith(
      "http://localhost:8080/",
      5000,
      mockLogger,
    );
  });

  test("returns 200 with Prometheus metrics on success", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            values: {
              CORE_TEMP: 350.5,
              ALARMS_ACTIVE: true,
            },
          }),
        ),
      ),
    );

    global.fetch = mockFetch;

    const response = await handleMetrics(mockConfig, mockLogger);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/plain; version=0.0.4",
    );

    const body = await response.text();
    expect(body).toContain("# TYPE nucleares_core gauge");
    expect(body).toContain('nucleares_core{variable="CORE_TEMP"} 350.5');
    expect(body).toContain('nucleares_system{variable="ALARMS_ACTIVE"} 1');
  });

  test("returns 500 on simulator fetch error", async () => {
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch;

    const response = await handleMetrics(mockConfig, mockLogger);

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain("Failed to fetch metrics");
  });

  test("returns 500 on invalid response data", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response(JSON.stringify({ invalid: "data" }))),
    );
    global.fetch = mockFetch;

    const response = await handleMetrics(mockConfig, mockLogger);

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain("Invalid response");
  });
});

describe("handleHealth", () => {
  test("returns 200 with OK status when simulator is reachable", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(
        new Response(JSON.stringify({ values: { CORE_TEMP: 350.5 } })),
      ),
    );
    global.fetch = mockFetch;

    const response = await handleHealth(mockConfig, mockLogger);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ status: "ok" });
  });

  test("returns 503 when simulator is unreachable", async () => {
    const mockFetch = mock(() =>
      Promise.reject(new Error("Connection refused")),
    );
    global.fetch = mockFetch;

    const response = await handleHealth(mockConfig, mockLogger);

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.status).toBe("error");
  });
});

describe("handleReady", () => {
  test("returns 200 when exporter is ready", async () => {
    const response = await handleReady();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ status: "ready" });
  });
});
