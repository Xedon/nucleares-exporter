# nucleares-exporter

Prometheus exporter for [Nucleares](https://store.steampowered.com/app/1950500/NUCLEARES/) - the nuclear reactor simulator game.

Exports all ~436 reactor variables as Prometheus metrics with proper labels and type declarations.

## Features

- **Batch API requests** - Single request fetches all variables via `WEBSERVER_BATCH_GET`
- **Labeled metrics** - Extracts structured labels from variable names (fuel bay, pump loop, rod bank)
- **Metric type inference** - Automatically determines counter vs gauge from variable patterns
- **HTTP 500 handling** - Works around simulator API quirk that returns 500 with valid data
- **Health & readiness probes** - `/health` checks simulator connectivity, `/ready` for k8s
- **Structured logging** - JSON or pretty format with configurable levels
- **Type-safe** - Full TypeScript with Zod runtime validation
- **Test coverage** - 51 tests with TDD methodology (115 assertions)

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) v1.3+ runtime
- Nucleares game running with API enabled

### Installation

```bash
bun install
```

### Configuration

Copy `.env.example` to `.env` and configure:

```bash
# Simulator API
SIMULATOR_API_URL=http://172.17.0.1:8080

# Exporter server
EXPORTER_PORT=9090

# Timeouts (milliseconds)
SIMULATOR_TIMEOUT=5000
SCRAPE_TIMEOUT=10000

# Behavior
FAIL_ON_ERROR=true

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

### Running

```bash
# Development (with auto-reload)
bun run dev

# Production
bun run start

# Compiled binary
bun run build
./nucleares-exporter
```

### Docker (Optimized Nix Build)

#### Build Optimized Container Image

The optimized build creates a minimal ~115-135MB container with:

- Bun single binary with embedded runtime
- Minimal glibc dependencies only
- Two-layer image for efficient caching

```bash
# Build container (easy way - copies tarball to current directory)
devenv shell build-container

# Load into Docker
docker load < nucleares-exporter.tar.gz

# Or build manually:
container_path=$(devenv build outputs.nucleares-exporter-container)
docker load < "$container_path"
```

#### Using Docker Compose (Recommended)

```bash
# After building and loading the image, run with docker-compose
docker-compose up -d

# View logs
docker-compose logs -f nucleares-exporter

# Stop
docker-compose down
```

#### Direct Docker Run

```bash
# Run container directly
docker run -d \
  --name nucleares-exporter \
  -p 9090:9090 \
  -e SIMULATOR_API_URL=http://host.docker.internal:8080 \
  nucleares-exporter:latest

# On Linux, use host networking instead
docker run -d \
  --name nucleares-exporter \
  --network host \
  -e SIMULATOR_API_URL=http://localhost:8080 \
  nucleares-exporter:latest
```

### Docker Compose Stack (with Monitoring)

The complete stack includes Prometheus for metrics storage and Grafana for visualization.

#### Build and Start Stack

```bash
# Build exporter image
devenv shell build-container
docker load < nucleares-exporter.tar.gz

# Start all services (automatically uses your current user UID/GID)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop stack
docker-compose down
```

**Note:** The stack automatically uses your current user's UID and GID for Prometheus and Grafana services. The `UID` and `GID` environment variables are read from your shell.

#### Access Services

- **Exporter metrics**: http://localhost:9090/metrics
- **Prometheus**: http://localhost:9091
- **Grafana**: http://localhost:3000 (login: admin/admin)

#### Grafana Dashboard

An example dashboard is automatically loaded showing:

- Core temperature
- Power output

**Add custom dashboards:**

1. **Via file** (auto-loaded):

   ```bash
   cp my-dashboard.json deployment/grafana/dashboards/
   # Grafana reloads automatically
   ```

2. **Via Grafana UI**:
   - Create dashboard in Grafana
   - Share → Export → Save JSON
   - Copy to `deployment/grafana/dashboards/`

**Useful queries:**

```promql
# Fuel bay temperatures
nucleares_fuel{metric="temperature"}

# Coolant pump speeds
nucleares_coolant{metric="speed"}

# Rod positions
nucleares_rod{variable=~"ROD_BANK_POS.*"}
```

#### Data Persistence

Prometheus data is stored in a Docker volume (`prometheus-data`) with 30-day retention.

**Preserve data when stopping:**

```bash
docker-compose down  # Keeps prometheus data in volume
```

**Remove all data:**

```bash
docker-compose down -v  # Removes volume and all data
```

**Backup volume data:**

```bash
# Backup
docker run --rm \
  -v nucleares-exporter_prometheus-data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/prometheus-backup.tar.gz -C /data .

# Restore
docker run --rm \
  -v nucleares-exporter_prometheus-data:/data \
  -v $(pwd):/backup \
  alpine tar xzf /backup/prometheus-backup.tar.gz -C /data
```

## API Endpoints

### `GET /metrics`

Returns Prometheus metrics in text format:

```promql
# TYPE nucleares_core gauge
nucleares_core{variable="CORE_TEMP"} 350.5
nucleares_core{variable="CORE_PRESSURE"} 160.0

# TYPE nucleares_fuel gauge
nucleares_fuel{variable="CORE_FUEL_3_TEMPERATURE",bay="3",metric="temperature"} 450.2

# TYPE nucleares_coolant gauge
nucleares_coolant{variable="COOLANT_CORE_CIRCULATION_PUMP_0_SPEED",type="circulation",loop="0",metric="speed"} 100.0
```

### `GET /health`

Health check endpoint - returns 200 if simulator is reachable:

```json
{ "status": "ok" }
```

Returns 503 if simulator is unreachable.

### `GET /ready`

Readiness probe - always returns 200:

```json
{ "status": "ready" }
```

## Metric Organization

Variables are grouped into logical subsystems:

| Metric Group          | Variables                                  | Description                       |
| --------------------- | ------------------------------------------ | --------------------------------- |
| `nucleares_game`      | `GAME_*`, `TIME*`                          | Game state and time               |
| `nucleares_core`      | `CORE_*`                                   | Reactor core metrics              |
| `nucleares_fuel`      | `CORE_FUEL_*`                              | Fuel bay metrics with `bay` label |
| `nucleares_coolant`   | `COOLANT_*`, `*_PUMP_*`                    | Coolant system with `loop` label  |
| `nucleares_rod`       | `ROD_*`                                    | Control rod metrics               |
| `nucleares_steam`     | `STEAM_*`                                  | Steam system                      |
| `nucleares_turbine`   | `TURBINE_*`                                | Turbine metrics                   |
| `nucleares_valve`     | `*_VALVE_*`                                | Valve positions                   |
| `nucleares_radiation` | `*_RADIATION_*`, `*_IODINE_*`, `*_XENON_*` | Radiation levels                  |
| `nucleares_chemistry` | `CHEM_*`, `*_BORON_*`                      | Chemistry and boron control       |
| `nucleares_emergency` | `EMERGENCY_*`                              | Emergency systems                 |
| `nucleares_system`    | (other)                                    | Uncategorized system variables    |

## Label Extraction

Structured labels are extracted from variable names:

| Pattern                     | Labels                   | Example                                            |
| --------------------------- | ------------------------ | -------------------------------------------------- |
| `CORE_FUEL_<N>_<METRIC>`    | `bay`, `metric`          | `bay="3"`, `metric="temperature"`                  |
| `*_PUMP_<N>_<METRIC>`       | `type`, `loop`, `metric` | `type="circulation"`, `loop="0"`, `metric="speed"` |
| `ROD_BANK_POS_<N>_<METRIC>` | `bank`, `metric`         | `bank="0"`, `metric="position_actual"`             |

All metrics include a `variable` label with the original variable name.

## Metric Types

Metrics are automatically classified as:

- **Counter**: Monotonically increasing values (`*_COUNTER`, `*_TOTAL`, `TIME*`)
- **Gauge**: All other metrics (temperatures, pressures, speeds, etc.)

## Development

### Testing

```bash
# Run all tests
bun test

# Watch mode
bun test:watch

# E2E tests only
bun test app/tests/integration/e2e.test.ts

# Skip E2E tests (if simulator not available)
SKIP_E2E=1 bun test
```

### Code Quality

```bash
# Format code
bun run format

# Check formatting
bun run format:check

# Lint
bun run lint
```

### Project Structure

```txt
app/
├── config/              # Configuration loading and validation
├── logging/             # Structured logging setup
├── metrics/             # Metric processing (parser, formatter, labels, types)
├── server/              # HTTP server and request handlers
├── simulator/           # Simulator API client and schemas
└── tests/              # All tests
    ├── unit/           # Unit tests (TDD)
    ├── integration/    # Integration and E2E tests
    └── fixtures/       # Test data
```

## Prometheus Configuration

**Using docker-compose stack:** Prometheus is pre-configured (see Docker Compose Stack section above).

**External Prometheus:** Add to your `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: "nucleares"
    static_configs:
      - targets: ["localhost:9090"]
    scrape_interval: 10s
    scrape_timeout: 5s
```

## Grafana Dashboard

Example queries:

```promql
# Core temperature
nucleares_core{variable="CORE_TEMP"}

# Fuel bay temperatures
nucleares_fuel{metric="temperature"}

# Coolant pump speeds
nucleares_coolant{metric="speed"}

# Power output
nucleares_turbine{variable="POWER_FROM_TURBINE_KW"}
```

## Troubleshooting

### Simulator returns HTTP 500

This is normal! The Nucleares API returns HTTP 500 even with valid data. The exporter handles this automatically.

### No metrics exported

- Verify simulator API is accessible: `curl http://172.17.0.1:8080/?variable=WEBSERVER_BATCH_GET`
- Check exporter logs for errors
- Ensure `SIMULATOR_API_URL` is correct in `.env`

### High memory usage

The exporter processes ~436 variables per scrape. For production, consider:

- Increasing `SIMULATOR_TIMEOUT` if network is slow
- Using compiled binary instead of `bun run`

## License

MIT
