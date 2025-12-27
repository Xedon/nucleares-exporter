# Multi-stage Docker build for nucleares-exporter

# Build stage
FROM oven/bun:1.3-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json bun.lock* ./

# Install dependencies
RUN bun install --frozen-lockfile

# Copy source code
COPY app ./app
COPY tsconfig.json ./

# Build the application
RUN bun build app/main.ts --compile --outfile nucleares-exporter

# Runtime stage
FROM alpine:latest

# Install runtime dependencies
RUN apk add --no-cache \
    libgcc \
    libstdc++

# Create non-root user
RUN addgroup -g 1000 exporter && \
    adduser -D -u 1000 -G exporter exporter

WORKDIR /app

# Copy compiled binary from builder
COPY --from=builder /app/nucleares-exporter ./nucleares-exporter

# Copy example env file
COPY .env.example ./.env.example

# Change ownership
RUN chown -R exporter:exporter /app

# Switch to non-root user
USER exporter

# Expose metrics port
EXPOSE 9090

# Set default environment variables
ENV SIMULATOR_API_URL=http://host.docker.internal:8080 \
    EXPORTER_PORT=9090 \
    SIMULATOR_TIMEOUT=5000 \
    SCRAPE_TIMEOUT=10000 \
    FAIL_ON_ERROR=true \
    LOG_LEVEL=info \
    LOG_FORMAT=json

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:9090/health || exit 1

# Run the binary
CMD ["./nucleares-exporter"]
