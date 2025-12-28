import type { Config } from "@/config/schema";
import { handleMetrics, handleHealth, handleReady } from "@/server/handlers";
import { createLogger, type Logger } from "@/logging/logger";

export function createServer(config: Config, logger: Logger) {
  return Bun.serve({
    port: config.exporterPort,
    async fetch(request) {
      const url = new URL(request.url);

      if (url.pathname === "/metrics") {
        logger.info({ path: "/metrics" }, "Handling metrics request");
        return await handleMetrics(config, logger);
      }

      if (url.pathname === "/health") {
        logger.info({ path: "/health" }, "Handling health check");
        return await handleHealth(config, logger);
      }

      if (url.pathname === "/ready") {
        logger.info({ path: "/ready" }, "Handling readiness check");
        return await handleReady();
      }

      logger.warn({ path: url.pathname }, "Route not found");
      return new Response("Not Found", { status: 404 });
    },
    error(error) {
      logger.error({ error: error.message }, "Server error");
      return new Response("Internal Server Error", { status: 500 });
    },
  });
}
