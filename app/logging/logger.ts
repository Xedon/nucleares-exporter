import pino from "pino";

export type LoggerConfig = {
  level: "error" | "warn" | "info" | "debug" | "silent";
  format: "json" | "pretty";
};

export function createLogger(config: LoggerConfig) {
  return pino({
    level: config.level,
    transport:
      config.format === "pretty"
        ? {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "HH:MM:ss Z",
              ignore: "pid,hostname",
            },
          }
        : undefined,
  });
}

export type Logger = ReturnType<typeof createLogger>;
