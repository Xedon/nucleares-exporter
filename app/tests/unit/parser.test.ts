import { describe, test, expect } from "bun:test";
import { parseMetrics, type ParsedMetric } from "@/metrics/parser";

describe("parseMetrics", () => {
  test("parses numeric values", () => {
    const data = {
      values: {
        CORE_TEMP: 350.5,
      },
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
      values: {
        ALARMS_ACTIVE: true,
        PUMP_RUNNING: false,
      },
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
      values: {
        CORE_FUEL_3_TEMPERATURE: 450.2,
      },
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

  test("skips null values", () => {
    const data = {
      values: {
        CORE_TEMP: 350.5,
        NULL_VALUE: null,
      },
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0].variableName).toBe("CORE_TEMP");
    }
  });

  test("parses string numbers", () => {
    const data = {
      values: {
        TIME: "14:08",
      },
    };

    const result = parseMetrics(data);
    expect(result.ok).toBe(true);
    if (result.ok) {
      // parseFloat('14:08') returns 14
      expect(result.value).toHaveLength(1);
      expect(result.value[0].value).toBe(14);
    }
  });
});
