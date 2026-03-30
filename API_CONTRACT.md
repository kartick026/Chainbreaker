# Chainbreaker — API Contract

> **This file is the single source of truth for the JSON shape of every endpoint.**
> Frontend: build `mockData.ts` matching this exactly. Switching to the real server is a one-line base-URL change.

Base URL (dev): `http://localhost:8000`

---

## GET /api/health

**Purpose:** Frontend connectivity indicator — poll every 30 s.

```json
{
  "status": "ok",
  "tle_age_minutes": 12,
  "conjunction_count": 47,
  "server_time": "2026-03-30T05:23:11Z"
}
```

---

## GET /api/satellites

Query params:
- `category` (optional): `"debris"` | `"active"` | `"rocket_body"` | `"all"` (default `"all"`)
- `limit` (optional): integer, default 500

**Response:**
```json
[
  {
    "id": "25544",
    "name": "ISS (ZARYA)",
    "norad_id": 25544,
    "category": "active",
    "country": "ISS",
    "launch_date": "1998-11-20"
  },
  {
    "id": "48274",
    "name": "COSMOS 1408 DEB",
    "norad_id": 48274,
    "category": "debris",
    "country": "CIS",
    "launch_date": "2021-11-15"
  }
]
```

---

## GET /api/satellites/{norad_id}/position

**Purpose:** Current ECI + geodetic position for one satellite. Use for globe pin.

```json
{
  "norad_id": 25544,
  "name": "ISS (ZARYA)",
  "lat": 28.61,
  "lon": 77.23,
  "alt_km": 416.4,
  "velocity_km_s": 7.66,
  "x_km": -1234.5,
  "y_km": 5678.9,
  "z_km": 3210.7,
  "epoch": "2026-03-30T05:23:11Z"
}
```

---

## GET /api/satellites/{norad_id}/track

**Purpose:** 90-minute ground track for orbit line on globe.

Query params:
- `minutes` (optional): integer, default 90
- `step_s` (optional): integer step in seconds, default 60

```json
[
  { "lat": 28.61, "lon": 77.23, "alt_km": 416.4, "t": "2026-03-30T05:23:11Z" },
  { "lat": 29.10, "lon": 79.01, "alt_km": 416.5, "t": "2026-03-30T05:24:11Z" }
]
```

---

## GET /api/conjunctions

Query params:
- `severity` (optional): `"critical"` | `"warning"` | `"watch"` | `"all"` (default `"all"`)
- `within_hours` (optional): integer, look-ahead window, default 24

**Response:**
```json
[
  {
    "id": "conj-001",
    "sat1": {
      "norad_id": 25544,
      "name": "ISS (ZARYA)",
      "category": "active"
    },
    "sat2": {
      "norad_id": 48274,
      "name": "COSMOS 1408 DEB",
      "category": "debris"
    },
    "tca": "2026-03-30T11:42:00Z",
    "miss_distance_km": 0.87,
    "miss_distance_m": 870,
    "relative_speed_km_s": 14.2,
    "probability": 0.0023,
    "severity": "critical"
  }
]
```

**Severity thresholds (backend enforced):**
| severity | miss_distance_km |
|---|---|
| `critical` | < 1.0 |
| `warning`  | 1.0 – 5.0 |
| `watch`    | 5.0 – 20.0 |

---

## GET /api/conjunctions/{id}

**Purpose:** Detail view for one conjunction event.

```json
{
  "id": "conj-001",
  "sat1": {
    "norad_id": 25544,
    "name": "ISS (ZARYA)",
    "category": "active",
    "lat": 28.61,
    "lon": 77.23,
    "alt_km": 416.4
  },
  "sat2": {
    "norad_id": 48274,
    "name": "COSMOS 1408 DEB",
    "category": "debris",
    "lat": 28.59,
    "lon": 77.21,
    "alt_km": 415.9
  },
  "tca": "2026-03-30T11:42:00Z",
  "miss_distance_km": 0.87,
  "miss_distance_m": 870,
  "relative_speed_km_s": 14.2,
  "probability": 0.0023,
  "severity": "critical",
  "approach_track": [
    { "dt_min": -30, "distance_km": 45.2 },
    { "dt_min": -10, "distance_km": 12.1 },
    { "dt_min":   0, "distance_km": 0.87 },
    { "dt_min":  10, "distance_km": 11.9 },
    { "dt_min":  30, "distance_km": 44.8 }
  ]
}
```

---

## Error format (all endpoints)

```json
{
  "detail": "Satellite 99999 not found"
}
```
HTTP status codes: 200 OK, 404 Not Found, 422 Unprocessable Entity, 500 Internal Server Error.
