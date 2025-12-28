import { describe, test, expect, mock } from "bun:test";
import { fetchBatchData } from "@/simulator/client";
import { createLogger } from "@/logging/logger";

describe("fetchBatchData", () => {
  test("fetches and validates data successfully", async () => {
    const logger = createLogger({ level: "silent", format: "json" });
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

    const result = await fetchBatchData("http://localhost:8080", 5000, logger);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.values["CORE_TEMP"]).toBe(350.5);
    }
  });

  test("returns error on network failure", async () => {
    const logger = createLogger({ level: "silent", format: "json" });
    const mockFetch = mock(() => Promise.reject(new Error("Network error")));
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000, logger);

    expect(result.ok).toBe(false);
  });

  test("returns error on HTTP error with invalid JSON", async () => {
    const logger = createLogger({ level: "silent", format: "json" });
    const mockFetch = mock(() =>
      Promise.resolve(new Response("Service Unavailable", { status: 503 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000, logger);

    expect(result.ok).toBe(false);
  });

  test("returns error on invalid response data", async () => {
    const logger = createLogger({ level: "silent", format: "json" });
    const mockFetch = mock(() =>
      Promise.resolve(new Response("invalid json", { status: 200 })),
    );
    global.fetch = mockFetch as any;

    const result = await fetchBatchData("http://localhost:8080", 5000, logger);

    expect(result.ok).toBe(false);
  });
});
