# Prometheus and Grafana Stack Design

**Goal:** Add Prometheus and Grafana services to docker-compose for development/testing monitoring of nucleares-exporter metrics.

**Architecture:** Three-service stack (exporter, prometheus, grafana) with dashboard provisioning and persistent storage.

**Tech Stack:** Docker Compose, Prometheus, Grafana with provisioning directories

---

## Architecture

### Service Stack

```
nucleares-exporter:9090 (metrics endpoint)
         ↓
prometheus:9091 (scrapes metrics, stores with 30d retention)
         ↓
grafana:3000 (visualizes metrics, auto-loads dashboards)
```

### Dashboard Provisioning Structure

```
deployment/grafana/
├── provisioning/
│   ├── datasources/
│   │   └── prometheus.yml        # Auto-configure Prometheus datasource
│   └── dashboards/
│       └── dashboards.yml         # Enable dashboard provisioning
└── dashboards/
    └── nucleares-example.json     # Example dashboard (optional)
```

**Benefits:**

- Grafana automatically configures Prometheus datasource on startup
- Dashboards in `dashboards/` directory are auto-loaded
- Users can add their own dashboards by dropping JSON files

---

## Service Configuration

### Prometheus Service

**Features:**

- Scrapes nucleares-exporter every 10 seconds
- 30-day data retention via `--storage.tsdb.retention.time=30d`
- Persistent volume at `./deployment/prometheus/data`
- Web UI on port 9091

**Configuration file:** `deployment/prometheus/prometheus.yml`

### Grafana Service

**Features:**

- Auto-configured Prometheus datasource
- Dashboard provisioning enabled
- Web UI on port 3000 (admin/admin default credentials)
- Depends on Prometheus service

**Provisioning:**

- Datasources mounted from `deployment/grafana/provisioning/datasources/`
- Dashboards mounted from `deployment/grafana/provisioning/dashboards/`
- Example dashboard JSON in `deployment/grafana/dashboards/`

### Service Dependencies

```
grafana → depends_on: prometheus
prometheus → (no dependencies, independent)
nucleares-exporter → (no dependencies, independent)
```

---

## Configuration Files

### deployment/prometheus/prometheus.yml

```yaml
global:
  scrape_interval: 10s
  evaluation_interval: 10s

scrape_configs:
  - job_name: "nucleares"
    static_configs:
      - targets: ["nucleares-exporter:9090"]
    scrape_timeout: 5s
```

### deployment/grafana/provisioning/datasources/prometheus.yml

```yaml
apiVersion: 1

datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true
```

### deployment/grafana/provisioning/dashboards/dashboards.yml

```yaml
apiVersion: 1

providers:
  - name: "Nucleares Dashboards"
    orgId: 1
    folder: "Nucleares"
    type: file
    disableDeletion: false
    updateIntervalSeconds: 10
    allowUiUpdates: true
    options:
      path: /etc/grafana/dashboards
```

### deployment/grafana/dashboards/nucleares-example.json

Example dashboard structure with two panels:

**Panel 1: Core Temperature**

- Query: `nucleares_core{variable="CORE_TEMP"}`
- Visualization: Time series graph
- Unit: Celsius

**Panel 2: Power Output**

- Query: `nucleares_turbine{variable="POWER_FROM_TURBINE_KW"}`
- Visualization: Time series graph
- Unit: Kilowatts

**Additional suggestions for README:**

```promql
# Fuel bay temperatures
nucleares_fuel{metric="temperature"}

# Coolant pump speeds
nucleares_coolant{metric="speed"}

# Rod positions
nucleares_rod{variable=~"ROD_BANK_POS.*"}
```

---

## Usage

### Starting the Stack

```bash
# Build exporter image first
devenv shell build-container
docker load < nucleares-exporter.tar.gz

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

### Accessing Services

- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9091
- **Exporter**: http://localhost:9090/metrics

### Adding Custom Dashboards

**Option 1: Drop JSON file (auto-loaded)**

```bash
cp my-dashboard.json deployment/grafana/dashboards/
# Grafana reloads automatically
```

**Option 2: Export from Grafana UI**

1. Create dashboard in Grafana UI
2. Share → Export → Save JSON
3. Copy to `deployment/grafana/dashboards/`

### Stopping the Stack

```bash
docker-compose down
```

**Preserve data:**

```bash
docker-compose down  # Keeps deployment/prometheus/data/
```

**Remove all data:**

```bash
docker-compose down -v  # Deletes volumes
rm -rf deployment/prometheus/data/
```

---

## Implementation Notes

### Prometheus Data Persistence

- Mounted at `./deployment/prometheus/data:/prometheus`
- Retains 30 days of metrics data
- Survives container restarts
- User must manually delete to clear

### Grafana Dashboard Provisioning

- Dashboards loaded from `/etc/grafana/dashboards`
- Refresh interval: 10 seconds
- UI updates allowed (`allowUiUpdates: true`)
- Changes can be saved back to JSON files

### Security Considerations (Development)

- Default Grafana credentials: admin/admin
- Prometheus and Grafana exposed on host network
- **Not suitable for production** - add authentication and TLS

---

## Testing Checklist

- [ ] All services start successfully
- [ ] Prometheus scrapes nucleares-exporter (check Targets page)
- [ ] Grafana datasource auto-configured (check Data Sources)
- [ ] Example dashboard loaded (check Dashboards → Nucleares folder)
- [ ] Metrics display in dashboard panels
- [ ] Data persists after `docker-compose restart`
- [ ] Custom dashboard JSON auto-loads when added to directory
