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
