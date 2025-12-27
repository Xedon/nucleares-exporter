import { ConfigSchema, type Config } from "./schema";

export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export function loadConfig(
  env: Record<string, string | undefined>,
): Result<Config> {
  try {
    const config = {
      simulatorApiUrl: env.SIMULATOR_API_URL,
      exporterPort: env.EXPORTER_PORT
        ? parseInt(env.EXPORTER_PORT, 10)
        : undefined,
      simulatorTimeout: env.SIMULATOR_TIMEOUT
        ? parseInt(env.SIMULATOR_TIMEOUT, 10)
        : undefined,
      scrapeTimeout: env.SCRAPE_TIMEOUT
        ? parseInt(env.SCRAPE_TIMEOUT, 10)
        : undefined,
      failOnError: env.FAIL_ON_ERROR ? env.FAIL_ON_ERROR === "true" : undefined,
      logLevel: env.LOG_LEVEL,
      logFormat: env.LOG_FORMAT,
    };

    const result = ConfigSchema.safeParse(config);

    if (!result.success) {
      return {
        ok: false,
        error: new Error(
          `Configuration validation failed: ${result.error.message}`,
        ),
      };
    }

    return { ok: true, value: result.data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}
