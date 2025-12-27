export type MetricType = "counter" | "gauge";

export function inferMetricType(variableName: string): MetricType {
  const name = variableName.toUpperCase();

  // Counter patterns - monotonically increasing values
  if (
    name.includes("COUNTER") ||
    name.includes("CUMULATIVE") ||
    name.includes("TOTAL") ||
    name === "TIME" ||
    name === "TIME_STAMP"
  ) {
    return "counter";
  }

  // Everything else is a gauge (default)
  return "gauge";
}
