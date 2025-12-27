import { describe, test, expect } from "bun:test";
import { formatPrometheusMetrics } from "@/metrics/formatter";
import type { ParsedMetric } from "@/metrics/parser";

describe("formatPrometheusMetrics", () => {
  test("formats gauge metric without labels", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_core",
        variableName: "CORE_TEMP",
        value: 350.5,
        type: "gauge",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain("# TYPE nucleares_core gauge");
    expect(output).toContain('nucleares_core{variable="CORE_TEMP"} 350.5');
  });

  test("formats counter metric", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_radiation",
        variableName: "CORE_IODINE_CUMULATIVE",
        value: 12345,
        type: "counter",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain("# TYPE nucleares_radiation counter");
    expect(output).toContain(
      'nucleares_radiation{variable="CORE_IODINE_CUMULATIVE"} 12345',
    );
  });

  test("formats metric with labels", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_fuel",
        variableName: "CORE_FUEL_3_TEMPERATURE",
        value: 450.2,
        type: "gauge",
        labels: { bay: "3", metric: "temperature" },
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    expect(output).toContain(
      'nucleares_fuel{variable="CORE_FUEL_3_TEMPERATURE",bay="3",metric="temperature"} 450.2',
    );
  });

  test("groups metrics by name and type", () => {
    const metrics: ParsedMetric[] = [
      {
        name: "nucleares_core",
        variableName: "CORE_TEMP",
        value: 350.5,
        type: "gauge",
        labels: {},
      },
      {
        name: "nucleares_core",
        variableName: "CORE_PRESSURE",
        value: 15.7,
        type: "gauge",
        labels: {},
      },
    ];

    const output = formatPrometheusMetrics(metrics);
    const typeLines = output.match(/# TYPE nucleares_core gauge/g);
    expect(typeLines).toHaveLength(1); // Only one TYPE line for grouped metrics
  });
});
