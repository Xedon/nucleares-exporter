# Prometheus and Grafana Stack Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Add Prometheus and Grafana services to docker-compose with dashboard provisioning and persistent storage.

**Architecture:** Extend docker-compose.yml with two new services (prometheus, grafana), create configuration directories with provisioning files, and provide an example dashboard.

**Tech Stack:** Docker Compose, Prometheus 2.x, Grafana 10.x, YAML configuration

---

## Task 1: Create Prometheus Configuration Directory

**Files:**

- Create: `deployment/prometheus/prometheus.yml`
- Create: `deployment/prometheus/data/.gitkeep`

**Step 1: Create deployment directory structure**

```bash
mkdir -p deployment/prometheus/data
```

**Step 2: Create .gitkeep for data directory**

Create `deployment/prometheus/data/.gitkeep`:

```
# Preserve data directory structure in git
# Actual Prometheus data is gitignored
```

**Step 3: Create Prometheus configuration**

Create `deployment/prometheus/prometheus.yml`:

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

**Step 4: Update .gitignore**

Add to `.gitignore`:

```
# Prometheus data
deployment/prometheus/data/*
!deployment/prometheus/data/.gitkeep
```

**Step 5: Verify directory structure**

Run: `tree deployment/prometheus`

Expected output:

```
deployment/prometheus
├── data
│   └── .gitkeep
└── prometheus.yml
```

**Step 6: Commit**

```bash
git add deployment/prometheus/prometheus.yml deployment/prometheus/data/.gitkeep .gitignore
git commit -m "feat: add Prometheus configuration directory"
```

---

## Task 2: Create Grafana Provisioning Configuration

**Files:**

- Create: `deployment/grafana/provisioning/datasources/prometheus.yml`
- Create: `deployment/grafana/provisioning/dashboards/dashboards.yml`

**Step 1: Create Grafana directory structure**

```bash
mkdir -p deployment/grafana/provisioning/datasources
mkdir -p deployment/grafana/provisioning/dashboards
mkdir -p deployment/grafana/dashboards
```

**Step 2: Create Prometheus datasource configuration**

Create `deployment/grafana/provisioning/datasources/prometheus.yml`:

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

**Step 3: Create dashboard provisioning configuration**

Create `deployment/grafana/provisioning/dashboards/dashboards.yml`:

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

**Step 4: Verify directory structure**

Run: `tree deployment/grafana`

Expected output:

```
deployment/grafana
├── dashboards
├── provisioning
    ├── dashboards
    │   └── dashboards.yml
    └── datasources
        └── prometheus.yml
```

**Step 5: Commit**

```bash
git add deployment/grafana/provisioning/
git commit -m "feat: add Grafana provisioning configuration"
```

---

## Task 3: Create Example Grafana Dashboard

**Files:**

- Create: `deployment/grafana/dashboards/nucleares-example.json`

**Step 1: Create example dashboard JSON**

Create `deployment/grafana/dashboards/nucleares-example.json`:

```json
{
  "annotations": {
    "list": []
  },
  "editable": true,
  "fiscalYearStartMonth": 0,
  "graphTooltip": 0,
  "id": null,
  "links": [],
  "panels": [
    {
      "datasource": {
        "type": "prometheus",
        "uid": "prometheus"
      },
      "fieldConfig": {
        "defaults": {
          "color": {
            "mode": "palette-classic"
          },
          "custom": {
            "axisCenteredZero": false,
            "axisColorMode": "text",
            "axisLabel": "",
            "axisPlacement": "auto",
            "barAlignment": 0,
            "drawStyle": "line",
            "fillOpacity": 10,
            "gradientMode": "none",
            "hideFrom": {
              "tooltip": false,
              "viz": false,
              "legend": false
            },
            "lineInterpolation": "linear",
            "lineWidth": 1,
            "pointSize": 5,
            "scaleDistribution": {
              "type": "linear"
            },
            "showPoints": "never",
            "spanNulls": false,
            "stacking": {
              "group": "A",
              "mode": "none"
            },
            "thresholdsStyle": {
              "mode": "off"
            }
          },
          "mappings": [],
          "thresholds": {
            "mode": "absolute",
            "steps": [
              {
                "color": "green",
                "value": null
              }
            ]
          },
          "unit": "celsius"
        },
        "overrides": []
      },
      "gridPos": {
        "h": 8,
        "w": 12,
        "x": 0,
        "y": 0
      },
      "id": 1,
      "options": {
        "legend": {
          "calcs": [],
          "displayMode": "list",
          "placement": "bottom",
          "showLegend": true
        },
        "tooltip": {
          "mode": "single",
          "sort": "none"
        }
      },
      "targets": [
        {
          "datasource": {
            "type": "prometheus",
            "uid": "prometheus"
          },
          "expr": "nucleares_core{variable=\"CORE_TEMP\"}",
          "refId": "A"
        }
      ],
      "title": "Core Temperature",
      "type": "timeseries"
    },
    {
      "datasource": {
        "type": "prometheus",
        "uid": "prometheus"
      },
      "fieldConfig": {
        "defaults": {
          "color": {
            "mode": "palette-classic"
          },
          "custom": {
            "axisCenteredZero": false,
            "axisColorMode": "text",
            "axisLabel": "",
            "axisPlacement": "auto",
            "barAlignment": 0,
            "drawStyle": "line",
            "fillOpacity": 10,
            "gradientMode": "none",
            "hideFrom": {
              "tooltip": false,
              "viz": false,
              "legend": false
            },
            "lineInterpolation": "linear",
            "lineWidth": 1,
            "pointSize": 5,
            "scaleDistribution": {
              "type": "linear"
            },
            "showPoints": "never",
            "spanNulls": false,
            "stacking": {
              "group": "A",
              "mode": "none"
            },
            "thresholdsStyle": {
              "mode": "off"
            }
          },
          "mappings": [],
          "thresholds": {
            "mode": "absolute",
            "steps": [
              {
                "color": "green",
                "value": null
              }
            ]
          },
          "unit": "kwatt"
        },
        "overrides": []
      },
      "gridPos": {
        "h": 8,
        "w": 12,
        "x": 12,
        "y": 0
      },
      "id": 2,
      "options": {
        "legend": {
          "calcs": [],
          "displayMode": "list",
          "placement": "bottom",
          "showLegend": true
        },
        "tooltip": {
          "mode": "single",
          "sort": "none"
        }
      },
      "targets": [
        {
          "datasource": {
            "type": "prometheus",
            "uid": "prometheus"
          },
          "expr": "nucleares_turbine{variable=\"POWER_FROM_TURBINE_KW\"}",
          "refId": "A"
        }
      ],
      "title": "Power Output",
      "type": "timeseries"
    }
  ],
  "schemaVersion": 38,
  "tags": ["nucleares"],
  "templating": {
    "list": []
  },
  "time": {
    "from": "now-15m",
    "to": "now"
  },
  "timepicker": {},
  "timezone": "",
  "title": "Nucleares Reactor Overview",
  "uid": "nucleares-overview",
  "version": 0
}
```

**Step 2: Verify dashboard JSON is valid**

Run: `cat deployment/grafana/dashboards/nucleares-example.json | jq . > /dev/null`

Expected: No output (valid JSON)

**Step 3: Commit**

```bash
git add deployment/grafana/dashboards/nucleares-example.json
git commit -m "feat: add example Grafana dashboard"
```

---

## Task 4: Update docker-compose.yml with Prometheus Service

**Files:**

- Modify: `docker-compose.yml:3-47`

**Step 1: Add Prometheus service to docker-compose.yml**

Update `docker-compose.yml` by adding the prometheus service after the nucleares-exporter service:

```yaml
version: "3.8"

services:
  nucleares-exporter:
    # Build with: devenv container build nucleares-exporter && docker load < result
    image: nucleares-exporter:latest
    container_name: nucleares-exporter
    restart: unless-stopped
    ports:
      - "9090:9090"
    environment:
      # Simulator API (adjust to your setup)
      SIMULATOR_API_URL: http://host.docker.internal:8080

      # Exporter configuration
      EXPORTER_PORT: 9090
      SIMULATOR_TIMEOUT: 5000
      SCRAPE_TIMEOUT: 10000
      FAIL_ON_ERROR: "true"

      # Logging
      LOG_LEVEL: info
      LOG_FORMAT: json

    # Health check
    healthcheck:
      test:
        [
          "CMD",
          "wget",
          "--no-verbose",
          "--tries=1",
          "--spider",
          "http://localhost:9090/health",
        ]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 5s

    # Network mode for Linux: use host to access simulator on localhost
    # network_mode: host

    # For macOS/Windows: use extra_hosts to access host
    extra_hosts:
      - "host.docker.internal:host-gateway"

  prometheus:
    image: prom/prometheus:latest
    container_name: prometheus
    restart: unless-stopped
    command:
      - "--config.file=/etc/prometheus/prometheus.yml"
      - "--storage.tsdb.path=/prometheus"
      - "--storage.tsdb.retention.time=30d"
      - "--web.console.libraries=/usr/share/prometheus/console_libraries"
      - "--web.console.templates=/usr/share/prometheus/consoles"
    ports:
      - "9091:9090"
    volumes:
      - ./deployment/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./deployment/prometheus/data:/prometheus
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:9090/-/healthy"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
```

**Step 2: Verify docker-compose syntax**

Run: `docker-compose config > /dev/null`

Expected: No output (valid syntax)

**Step 3: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: add Prometheus service to docker-compose"
```

---

## Task 5: Update docker-compose.yml with Grafana Service

**Files:**

- Modify: `docker-compose.yml` (append after prometheus service)

**Step 1: Add Grafana service to docker-compose.yml**

Add the grafana service after the prometheus service:

```yaml
grafana:
  image: grafana/grafana:latest
  container_name: grafana
  restart: unless-stopped
  ports:
    - "3000:3000"
  environment:
    - GF_SECURITY_ADMIN_USER=admin
    - GF_SECURITY_ADMIN_PASSWORD=admin
    - GF_USERS_ALLOW_SIGN_UP=false
  volumes:
    - ./deployment/grafana/provisioning/datasources:/etc/grafana/provisioning/datasources:ro
    - ./deployment/grafana/provisioning/dashboards:/etc/grafana/provisioning/dashboards:ro
    - ./deployment/grafana/dashboards:/etc/grafana/dashboards:ro
  depends_on:
    - prometheus
  healthcheck:
    test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/api/health"]
    interval: 30s
    timeout: 5s
    retries: 3
    start_period: 30s
```

**Step 2: Verify docker-compose syntax**

Run: `docker-compose config > /dev/null`

Expected: No output (valid syntax)

**Step 3: Verify complete docker-compose structure**

Run: `docker-compose config --services`

Expected output:

```
nucleares-exporter
prometheus
grafana
```

**Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "feat: add Grafana service to docker-compose"
```

---

## Task 6: Update README.md with Stack Documentation

**Files:**

- Modify: `README.md` (add new section after "Docker" section)

**Step 1: Add Monitoring Stack section to README**

Add this section after the existing Docker section (after line 119):

````markdown
### Docker Compose Stack (with Monitoring)

The complete stack includes Prometheus for metrics storage and Grafana for visualization.

#### Build and Start Stack

```bash
# Build exporter image
devenv shell build-container
docker load < nucleares-exporter.tar.gz

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop stack
docker-compose down
```
````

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

Prometheus data is stored in `deployment/prometheus/data/` with 30-day retention.

**Preserve data when stopping:**

```bash
docker-compose down  # Keeps prometheus data
```

**Remove all data:**

```bash
docker-compose down -v
rm -rf deployment/prometheus/data/*
```

````

**Step 2: Update existing Prometheus Configuration section**

Find the "Prometheus Configuration" section (around line 241) and update it to reference docker-compose:

Replace:
```markdown
## Prometheus Configuration

Add to your `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: "nucleares"
    static_configs:
      - targets: ["localhost:9090"]
    scrape_interval: 10s
    scrape_timeout: 5s
````

````

With:
```markdown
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
````

````

**Step 3: Verify README renders correctly**

Run: `grep -A 5 "Docker Compose Stack" README.md`

Expected: Should show the new section content

**Step 4: Commit**

```bash
git add README.md
git commit -m "docs: add monitoring stack documentation to README"
````

---

## Task 7: Integration Testing

**Files:**

- No file changes (testing only)

**Step 1: Build container image**

Run: `devenv shell build-container`

Expected:

```
Building container image...
Copying tarball to current directory...
✓ Container built and saved to: nucleares-exporter.tar.gz
```

**Step 2: Load image into Docker**

Run: `docker load < nucleares-exporter.tar.gz`

Expected output should include: `Loaded image: nucleares-exporter:latest`

**Step 3: Start docker-compose stack**

Run: `docker-compose up -d`

Expected output:

```
Creating network "nucleares-exporter_default" with the default driver
Creating nucleares-exporter ... done
Creating prometheus          ... done
Creating grafana             ... done
```

**Step 4: Verify all containers are running**

Run: `docker-compose ps`

Expected: All three services with "Up" status

**Step 5: Check Prometheus targets**

Run: `curl -s http://localhost:9091/api/v1/targets | jq '.data.activeTargets[0].health'`

Expected: `"up"` (may take 10-15 seconds after startup)

**Step 6: Check Grafana datasource**

Run: `curl -s -u admin:admin http://localhost:3000/api/datasources | jq '.[0].name'`

Expected: `"Prometheus"`

**Step 7: Check Grafana dashboards**

Run: `curl -s -u admin:admin http://localhost:3000/api/search | jq '.[0].title'`

Expected: `"Nucleares Reactor Overview"`

**Step 8: Verify metrics flow**

Run: `curl -s 'http://localhost:9091/api/v1/query?query=nucleares_core' | jq '.data.result | length'`

Expected: Number greater than 0 (metrics are being scraped)

**Step 9: Test data persistence**

```bash
# Stop and restart
docker-compose down
docker-compose up -d
sleep 10

# Verify data survived restart
curl -s 'http://localhost:9091/api/v1/query?query=nucleares_core' | jq '.data.result | length'
```

Expected: Number greater than 0 (data persisted)

**Step 10: Clean up**

Run: `docker-compose down`

Expected: All containers stopped

**Step 11: Document test results**

If all tests pass, no commit needed. If issues found, document them and fix before proceeding.

---

## Testing Checklist

After implementation, verify:

- [ ] `deployment/prometheus/` directory exists with config and data/.gitkeep
- [ ] `deployment/grafana/provisioning/` directory exists with datasources and dashboards configs
- [ ] `deployment/grafana/dashboards/nucleares-example.json` exists
- [ ] `.gitignore` excludes `deployment/prometheus/data/*`
- [ ] `docker-compose.yml` has three services (exporter, prometheus, grafana)
- [ ] `docker-compose config` validates successfully
- [ ] All services start with `docker-compose up -d`
- [ ] Prometheus scrapes exporter (check targets page)
- [ ] Grafana has Prometheus datasource configured
- [ ] Example dashboard appears in Grafana
- [ ] Metrics display in dashboard panels
- [ ] Data persists after `docker-compose restart`
- [ ] README documents the stack usage

---

## Notes

- **No tests to write**: This is infrastructure/configuration work
- **Testing approach**: Integration testing via docker-compose and curl
- **Grafana default credentials**: admin/admin (document this clearly)
- **Prometheus retention**: 30 days configured via command flag
- **Data directory**: Must be in .gitignore but structure preserved via .gitkeep
