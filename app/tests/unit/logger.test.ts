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
