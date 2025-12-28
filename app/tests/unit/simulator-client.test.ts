import { describe, test, expect, mock, vi } from "bun:test";
import { fetchBatchData } from "@/simulator/client";
import { createLogger } from "@/logging/logger";

describe("fetchBatchData", () => {
  const mockLogger = createLogger({ level: "error", format: "json" });

  test("fetches and validates data successfully", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            values: {
              CORE_TEMP: 350.5,
              CORE_PRESSURE: 15.7,
            },
          }),
          { status: 200 },
        ),
      ),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData(
      "http://localhost:8080",
      5000,
      mockLogger,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.values["CORE_TEMP"]).toBe(350.5);
    }
  });

  test("returns error on network failure", async () => {
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch as any;

    const result = await fetchBatchData(
      "http://localhost:8080",
      5000,
      mockLogger,
    );

    expect(result.ok).toBe(false);
  });

  test("returns error on HTTP error with invalid JSON", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response("Service Unavailable", { status: 503 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData(
      "http://localhost:8080",
      5000,
      mockLogger,
    );

    expect(result.ok).toBe(false);
  });

  test("returns error on invalid response data", async () => {
    const mockFetch = mock(() =>
      Promise.resolve(new Response("invalid json", { status: 200 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData(
      "http://localhost:8080",
      5000,
      mockLogger,
    );

    expect(result.ok).toBe(false);
  });

  test("logs request start with URL and timeout", async () => {
    const logger = createLogger({ level: "debug", format: "json" });
    const debugSpy = vi.spyOn(logger, "debug");

    const mockBatchResponse = {
      values: {
        CORE_TEMP: 350.5,
        CORE_PRESSURE: 15.7,
      },
    };

    const mockResponse = {
      status: 500,
      json: async () => mockBatchResponse,
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(debugSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "http://test.com/?variable=WEBSERVER_BATCH_GET",
        timeout: 5000,
        operation: "simulator_fetch",
      }),
      "Starting simulator API request",
    );
  });

  test("logs response received with status and timing", async () => {
    const logger = createLogger({ level: "debug", format: "json" });
    const debugSpy = vi.spyOn(logger, "debug");

    const mockBatchResponse = {
      values: {
        CORE_TEMP: 350.5,
        CORE_PRESSURE: 15.7,
      },
    };

    const mockResponse = {
      status: 500,
      statusText: "Internal Server Error",
      json: async () => mockBatchResponse,
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(debugSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        httpStatus: 500,
        statusText: "Internal Server Error",
        durationMs: expect.any(Number),
        operation: "simulator_fetch",
      }),
      "Received simulator API response",
    );
  });

  test("logs warning for HTTP 500 responses", async () => {
    const logger = createLogger({ level: "warn", format: "json" });
    const warnSpy = vi.spyOn(logger, "warn");

    const mockBatchResponse = {
      values: {
        CORE_TEMP: 350.5,
        CORE_PRESSURE: 15.7,
      },
    };

    const mockResponse = {
      status: 500,
      statusText: "Internal Server Error",
      json: async () => mockBatchResponse,
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(warnSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        httpStatus: 500,
        operation: "simulator_fetch",
      }),
      "Simulator returned HTTP 500, attempting to parse response anyway",
    );
  });

  test("logs validation success with record count", async () => {
    const logger = createLogger({ level: "debug", format: "json" });
    const debugSpy = vi.spyOn(logger, "debug");

    const mockBatchResponse = {
      values: {
        CORE_TEMP: 350.5,
        CORE_PRESSURE: 15.7,
      },
    };

    const mockResponse = {
      status: 500,
      json: async () => mockBatchResponse,
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(debugSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recordCount: Object.keys(mockBatchResponse.values).length,
        operation: "simulator_fetch",
      }),
      "Simulator data validated successfully",
    );
  });

  test("logs error when JSON parse fails", async () => {
    const logger = createLogger({ level: "error", format: "json" });
    const errorSpy = vi.spyOn(logger, "error");

    const mockResponse = {
      status: 500,
      statusText: "Internal Server Error",
      json: async () => {
        throw new Error("Invalid JSON");
      },
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        httpStatus: 500,
        statusText: "Internal Server Error",
        operation: "simulator_fetch",
      }),
      "Failed to parse simulator response as JSON",
    );
  });

  test("logs validation errors with details", async () => {
    const logger = createLogger({ level: "error", format: "json" });
    const errorSpy = vi.spyOn(logger, "error");

    const invalidData = [{ wrong: "schema" }];
    const mockResponse = {
      status: 500,
      json: async () => invalidData,
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        validationErrors: expect.any(Array),
        operation: "simulator_fetch",
      }),
      "Simulator response failed validation",
    );
  });

  test("logs timeout errors with timeout value", async () => {
    const logger = createLogger({ level: "error", format: "json" });
    const errorSpy = vi.spyOn(logger, "error");

    global.fetch = vi.fn().mockImplementation(() => {
      const error = new Error("Aborted");
      error.name = "AbortError";
      throw error;
    });

    await fetchBatchData("http://test.com", 5000, logger);

    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        timeout: 5000,
        operation: "simulator_fetch",
      }),
      "Simulator request timed out after 5000ms",
    );
  });

  test("logs network errors with cause", async () => {
    const logger = createLogger({ level: "error", format: "json" });
    const errorSpy = vi.spyOn(logger, "error");

    const networkError = new Error("Network failed");
    global.fetch = vi.fn().mockRejectedValue(networkError);

    await fetchBatchData("http://test.com", 5000, logger);

    expect(errorSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "Network failed",
        operation: "simulator_fetch",
      }),
      "Simulator request failed with network error",
    );
  });
});
