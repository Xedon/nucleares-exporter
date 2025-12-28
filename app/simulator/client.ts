import { BatchResponseSchema, type BatchResponse } from "./schemas";
import type { Logger } from "@/logging/logger";

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export class NetworkError extends Error {
  constructor(
    message: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "NetworkError";
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

export async function fetchBatchData(
  apiUrl: string,
  timeout: number,
  logger: Logger,
): Promise<
  Result<BatchResponse, NetworkError | ValidationError | TimeoutError>
> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    // Use URL object to construct the endpoint
    const url = new URL(apiUrl);
    url.searchParams.set("variable", "WEBSERVER_BATCH_GET");

    logger.debug(
      {
        url: url.toString(),
        timeout,
        operation: "simulator_fetch",
      },
      "Starting simulator API request",
    );

    const startTime = performance.now();

    const response = await fetch(url, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const duration = performance.now() - startTime;

    logger.debug(
      {
        httpStatus: response.status,
        statusText: response.statusText,
        durationMs: Math.round(duration),
        operation: "simulator_fetch",
      },
      "Received simulator API response",
    );

    // The simulator API returns HTTP 500 even with valid data
    // Try to parse JSON regardless of HTTP status code
    if (response.status === 500) {
      logger.warn(
        {
          httpStatus: 500,
          operation: "simulator_fetch",
        },
        "Simulator returned HTTP 500, attempting to parse response anyway",
      );
    }
    let data;
    try {
      data = await response.json();
    } catch {
      logger.error(
        {
          httpStatus: response.status,
          statusText: response.statusText,
          operation: "simulator_fetch",
        },
        "Failed to parse simulator response as JSON",
      );

      return {
        ok: false,
        error: new NetworkError(
          `HTTP ${response.status}: ${response.statusText}`,
        ),
      };
    }

    const validated = BatchResponseSchema.safeParse(data);

    if (!validated.success) {
      logger.error(
        {
          validationErrors: validated.error.issues.slice(0, 3),
          operation: "simulator_fetch",
        },
        "Simulator response failed validation",
      );

      return {
        ok: false,
        error: new ValidationError("Invalid response format", validated.error),
      };
    }

    logger.debug(
      {
        recordCount: Object.keys(validated.data.values).length,
        operation: "simulator_fetch",
      },
      "Simulator data validated successfully",
    );

    return { ok: true, value: validated.data };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      logger.error(
        {
          timeout,
          operation: "simulator_fetch",
        },
        `Simulator request timed out after ${timeout}ms`,
      );

      return {
        ok: false,
        error: new TimeoutError(`Request timed out after ${timeout}ms`),
      };
    }

    logger.error(
      {
        error: error instanceof Error ? error.message : String(error),
        cause: error instanceof Error ? error.cause : undefined,
        operation: "simulator_fetch",
      },
      "Simulator request failed with network error",
    );

    return {
      ok: false,
      error: new NetworkError("Failed to fetch data", error),
    };
  }
}
