import { loadConfig } from "@/config/loader";
import { createLogger } from "@/logging/logger";
import { createServer } from "@/server/server";

// Load configuration from environment
const configResult = loadConfig(process.env);

if (!configResult.ok) {
  console.error("Failed to load configuration:", configResult.error.message);
  process.exit(1);
}

const config = configResult.value;

// Initialize logger with configured level and format
const logger = createLogger({
  level: config.logLevel,
  format: config.logFormat,
});

logger.info(
  {
    simulatorApiUrl: config.simulatorApiUrl.toString(),
    exporterPort: config.exporterPort,
  },
  "Starting nucleares-exporter",
);

// Create and start server
const server = createServer(config, logger);

logger.info(
  { port: server.port, hostname: server.hostname },
  "Server listening",
);

// Graceful shutdown
process.on("SIGINT", () => {
  logger.info("Received SIGINT, shutting down gracefully");
  server.stop();
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.info("Received SIGTERM, shutting down gracefully");
  server.stop();
  process.exit(0);
});
