import { inferMetricType, type MetricType } from "./type-inference";
import { extractLabels, getMetricGroup, type Labels } from "./label-extraction";
import type { BatchResponse } from "@/simulator/schemas";

export type ParsedMetric = {
  name: string;
  variableName: string;
  value: number;
  type: MetricType;
  labels: Labels;
};

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export class ParseError extends Error {
  constructor(
    message: string,
    public variableName: string,
  ) {
    super(message);
    this.name = "ParseError";
  }
}

function parseValue(
  value: string | number | boolean | null | Record<string, unknown>,
  variableName: string,
): number | null {
  // Skip null
  if (value === null) {
    return null;
  }

  // Skip objects (JSON variables)
  if (typeof value === "object") {
    return null;
  }

  // Parse boolean
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }

  // Already a number
  if (typeof value === "number") {
    return value;
  }

  // Parse string to number
  const num = parseFloat(value);
  if (isNaN(num)) {
    return null;
  }

  return num;
}

export function parseMetrics(
  data: BatchResponse,
): Result<ParsedMetric[], ParseError> {
  const metrics: ParsedMetric[] = [];

  for (const [variableName, valueData] of Object.entries(data.values)) {
    try {
      const value = parseValue(valueData, variableName);

      // Skip if we couldn't parse to a number
      if (value === null) {
        continue;
      }

      const type = inferMetricType(variableName);
      const labels = extractLabels(variableName);
      const name = getMetricGroup(variableName);

      metrics.push({
        name,
        variableName,
        value,
        type,
        labels,
      });
    } catch (error) {
      return {
        ok: false,
        error: new ParseError(
          `Unexpected error parsing ${variableName}: ${error}`,
          variableName,
        ),
      };
    }
  }

  return { ok: true, value: metrics };
}
