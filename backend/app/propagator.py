"""
SGP4 orbit propagation module.

Converts TLE records into ECI Cartesian positions and geodetic coordinates
(lat, lon, alt) at any point in time. Used by both the satellite position
endpoints and the conjunction detector.
"""
from __future__ import annotations

import math
from datetime import datetime, timezone

import numpy as np
from sgp4.api import Satrec, WGS84
from sgp4.conveniences import sat_epoch_datetime

from .tle_fetcher import TLERecord


# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
RE_KM = 6378.137          # Earth equatorial radius (WGS-84)
F = 1 / 298.257223563     # WGS-84 flattening


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

class PositionVector:
    """ECI position + velocity for one instant."""
    __slots__ = ("t", "x", "y", "z", "vx", "vy", "vz")

    def __init__(self, t: datetime, r: np.ndarray, v: np.ndarray) -> None:
        self.t = t
        self.x, self.y, self.z = float(r[0]), float(r[1]), float(r[2])
        self.vx, self.vy, self.vz = float(v[0]), float(v[1]), float(v[2])

    @property
    def speed_km_s(self) -> float:
        return math.sqrt(self.vx**2 + self.vy**2 + self.vz**2)

    def to_geodetic(self) -> tuple[float, float, float]:
        """Return (lat_deg, lon_deg, alt_km) via ECI→ECEF→geodetic."""
        return _eci_to_geodetic(self.t, np.array([self.x, self.y, self.z]))


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def build_satrec(tle: TLERecord) -> Satrec:
    """Parse TLE lines into an sgp4 Satrec object."""
    return Satrec.twoline2rv(tle.line1, tle.line2)


def propagate_now(tle: TLERecord) -> dict:
    """
    Propagate to the current UTC instant.
    Returns a dict matching the SatellitePosition schema.
    """
    sat = build_satrec(tle)
    now = datetime.now(tz=timezone.utc)
    e, r, v = sat.sgp4_datetime(now)
    if e != 0:
        raise ValueError(f"SGP4 error {e} for NORAD {tle.norad_id}")
    r_arr = np.array(r)
    v_arr = np.array(v)
    lat, lon, alt = _eci_to_geodetic(now, r_arr)
    speed = float(np.linalg.norm(v_arr))
    return {
        "norad_id":      tle.norad_id,
        "name":          tle.name,
        "lat":           round(lat, 4),
        "lon":           round(lon, 4),
        "alt_km":        round(alt, 2),
        "velocity_km_s": round(speed, 4),
        "x_km":          round(r[0], 3),
        "y_km":          round(r[1], 3),
        "z_km":          round(r[2], 3),
        "epoch":         now.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


def propagate_range(
    tle: TLERecord,
    start: datetime,
    end: datetime,
    step_s: int = 60,
) -> list[PositionVector]:
    """
    Propagate a TLE over a time range, returning a list of PositionVector.
    All datetimes must be UTC-aware.
    """
    sat = build_satrec(tle)
    results: list[PositionVector] = []
    t = start
    dt = __import__("datetime").timedelta(seconds=step_s)
    while t <= end:
        e, r, v = sat.sgp4_datetime(t)
        if e == 0:
            results.append(PositionVector(t, np.array(r), np.array(v)))
        t += dt
    return results


def propagate_track(
    tle: TLERecord,
    minutes: int = 90,
    step_s: int = 60,
) -> list[dict]:
    """
    90-minute ground track starting from now.
    Returns list of {lat, lon, alt_km, t} dicts for the /track endpoint.
    """
    import datetime as dt_mod
    now = datetime.now(tz=timezone.utc)
    end = now + dt_mod.timedelta(minutes=minutes)
    vectors = propagate_range(tle, now, end, step_s)
    track = []
    for pv in vectors:
        lat, lon, alt = pv.to_geodetic()
        track.append({
            "lat":    round(lat, 4),
            "lon":    round(lon, 4),
            "alt_km": round(alt, 2),
            "t":      pv.t.strftime("%Y-%m-%dT%H:%M:%SZ"),
        })
    return track


# ---------------------------------------------------------------------------
# ECI → geodetic conversion
# ---------------------------------------------------------------------------

def _eci_to_geodetic(t: datetime, r_eci: np.ndarray) -> tuple[float, float, float]:
    """Convert ECI position vector to (lat_deg, lon_deg, alt_km)."""
    # Greenwich Mean Sidereal Time
    gmst = _gmst(t)
    # ECI → ECEF rotation about Z-axis
    cos_g, sin_g = math.cos(gmst), math.sin(gmst)
    x_ecef = cos_g * r_eci[0] + sin_g * r_eci[1]
    y_ecef = -sin_g * r_eci[0] + cos_g * r_eci[1]
    z_ecef = r_eci[2]

    # ECEF → geodetic (Bowring's iterative method)
    p = math.sqrt(x_ecef**2 + y_ecef**2)
    lon_rad = math.atan2(y_ecef, x_ecef)
    a = RE_KM
    e2 = 2 * F - F**2
    lat_rad = math.atan2(z_ecef, p * (1 - e2))  # initial guess
    for _ in range(5):
        N = a / math.sqrt(1 - e2 * math.sin(lat_rad)**2)
        lat_rad = math.atan2(z_ecef + e2 * N * math.sin(lat_rad), p)
    N = a / math.sqrt(1 - e2 * math.sin(lat_rad)**2)
    alt_km = p / math.cos(lat_rad) - N if abs(lat_rad) < math.pi / 4 else z_ecef / math.sin(lat_rad) - N * (1 - e2)

    return (
        math.degrees(lat_rad),
        math.degrees(lon_rad),
        alt_km,
    )


def _gmst(t: datetime) -> float:
    """Approximate Greenwich Mean Sidereal Time (radians)."""
    J2000 = datetime(2000, 1, 1, 12, 0, 0, tzinfo=timezone.utc)
    d = (t - J2000).total_seconds() / 86400.0
    gmst_deg = 280.46061837 + 360.98564736629 * d
    return math.radians(gmst_deg % 360)
