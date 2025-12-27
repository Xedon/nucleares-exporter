import type { ParsedMetric } from "./parser";

function escapeLabel(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
}

function formatLabels(
  variableName: string,
  labels: Record<string, string>,
): string {
  const allLabels = { variable: variableName, ...labels };
  const labelPairs = Object.entries(allLabels)
    .map(([key, value]) => `${key}="${escapeLabel(value)}"`)
    .join(",");
  return `{${labelPairs}}`;
}

export function formatPrometheusMetrics(metrics: ParsedMetric[]): string {
  const lines: string[] = [];
  const metricGroups = new Map<
    string,
    { type: string; metrics: ParsedMetric[] }
  >();

  // Group metrics by name
  for (const metric of metrics) {
    const key = metric.name;
    if (!metricGroups.has(key)) {
      metricGroups.set(key, { type: metric.type, metrics: [] });
    }
    metricGroups.get(key)!.metrics.push(metric);
  }

  // Format each group
  for (const [name, group] of metricGroups) {
    lines.push(`# TYPE ${name} ${group.type}`);
    for (const metric of group.metrics) {
      const labels = formatLabels(metric.variableName, metric.labels);
      lines.push(`${name}${labels} ${metric.value}`);
    }
  }

  return lines.join("\n") + "\n";
}
