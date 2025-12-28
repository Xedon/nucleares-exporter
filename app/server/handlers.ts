import type { Config } from "@/config/schema";
import { fetchBatchData } from "@/simulator/client";
import { parseMetrics } from "@/metrics/parser";
import { formatPrometheusMetrics } from "@/metrics/formatter";
import type { Logger } from "@/logging/logger";

export async function handleMetrics(
  config: Config,
  logger: Logger,
): Promise<Response> {
  const fetchResult = await fetchBatchData(
    config.simulatorApiUrl.toString(),
    config.simulatorTimeout,
    logger,
  );

  if (!fetchResult.ok) {
    return new Response(
      `Failed to fetch metrics: ${fetchResult.error.message}`,
      {
        status: 500,
      },
    );
  }

  const parseResult = parseMetrics(fetchResult.value);

  if (!parseResult.ok) {
    return new Response(`Invalid response: ${parseResult.error.message}`, {
      status: 500,
    });
  }

  const prometheusOutput = formatPrometheusMetrics(parseResult.value);

  return new Response(prometheusOutput, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4",
    },
  });
}

export async function handleHealth(
  config: Config,
  logger: Logger,
): Promise<Response> {
  const fetchResult = await fetchBatchData(
    config.simulatorApiUrl.toString(),
    config.simulatorTimeout,
    logger,
  );

  if (!fetchResult.ok) {
    return new Response(
      JSON.stringify({
        status: "error",
        message: fetchResult.error.message,
      }),
      {
        status: 503,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  return new Response(JSON.stringify({ status: "ok" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function handleReady(): Promise<Response> {
  return new Response(JSON.stringify({ status: "ready" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
