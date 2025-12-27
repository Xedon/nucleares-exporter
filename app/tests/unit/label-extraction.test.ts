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
