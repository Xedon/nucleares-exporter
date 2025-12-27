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

  test("validates nested values structure", () => {
    const data = {
      values: {
        CORE_TEMP: 350.5,
        CORE_PRESSURE: 15.7,
        ALARMS_ACTIVE: false,
        GAME_VERSION: "V 2.2.25.203",
      },
    };

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  test("rejects invalid data", () => {
    const data = null;

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(false);
  });

  test("rejects missing values key", () => {
    const data = {
      CORE_TEMP: 350.5,
    };

    const result = BatchResponseSchema.safeParse(data);
    expect(result.success).toBe(false);
  });
});
