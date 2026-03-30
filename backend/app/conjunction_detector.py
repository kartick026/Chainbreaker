"""
Pairwise satellite conjunction detection.

Scans the next N hours in 60-second steps to find all satellite pairs
with minimum separation below the configured threshold, then uses scipy
to pinpoint the exact Time of Closest Approach (TCA).
"""
from __future__ import annotations

import hashlib
import logging
import math
import os
from datetime import datetime, timedelta, timezone
from itertools import combinations

import numpy as np
from scipy.optimize import minimize_scalar

from .propagator import build_satrec, _eci_to_geodetic, propagate_now
from .tle_fetcher import TLERecord, get_tles
from .models import Conjunction, ConjunctionDetail, SatBrief, SatDetail, ApproachPoint

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
SCAN_HOURS = int(os.getenv("CONJUNCTION_SCAN_HOURS", "24"))
SCAN_STEP_S = int(os.getenv("CONJUNCTION_SCAN_STEP_S", "60"))
THRESHOLD_KM = float(os.getenv("CONJUNCTION_THRESHOLD_KM", "20.0"))

SEVERITY_CRITICAL = 1.0    # km
SEVERITY_WARNING  = 5.0    # km
SEVERITY_WATCH    = 20.0   # km


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def run_detection() -> list[Conjunction]:
    """Detect all conjunctions in the next SCAN_HOURS hours."""
    tles = get_tles()
    if not tles:
        logger.warning("No TLEs available — skipping conjunction detection.")
        return []

    logger.info("Starting conjunction detection over %d sats (%dh window, %ds step)",
                len(tles), SCAN_HOURS, SCAN_STEP_S)

    now = datetime.now(tz=timezone.utc)
    end = now + timedelta(hours=SCAN_HOURS)

    # Build satrec objects once
    satrecs = []
    for tle in tles:
        try:
            satrecs.append((tle, build_satrec(tle)))
        except Exception:
            pass

    results: list[Conjunction] = []

    for (tle_a, sat_a), (tle_b, sat_b) in combinations(satrecs, 2):
        try:
            conj = _check_pair(tle_a, sat_a, tle_b, sat_b, now, end)
            if conj is not None:
                results.append(conj)
        except Exception as exc:
            logger.debug("Pair check failed %s/%s: %s", tle_a.norad_id, tle_b.norad_id, exc)

    results.sort(key=lambda c: c.miss_distance_km)
    logger.info("Conjunction detection complete: %d events found", len(results))
    return results


def get_conjunction_detail(conj: Conjunction) -> ConjunctionDetail:
    """Enrich a Conjunction with current positions and approach track."""
    from .tle_fetcher import get_tle_by_norad

    tle1 = get_tle_by_norad(conj.sat1.norad_id)
    tle2 = get_tle_by_norad(conj.sat2.norad_id)

    def _pos(tle: TLERecord | None, sat: SatBrief) -> SatDetail:
        if tle:
            try:
                p = propagate_now(tle)
                return SatDetail(
                    norad_id=sat.norad_id,
                    name=sat.name,
                    category=sat.category,
                    lat=p["lat"],
                    lon=p["lon"],
                    alt_km=p["alt_km"],
                )
            except Exception:
                pass
        return SatDetail(norad_id=sat.norad_id, name=sat.name,
                         category=sat.category, lat=0, lon=0, alt_km=0)

    approach = _build_approach_track(conj.tca, tle1, tle2)

    return ConjunctionDetail(
        **conj.model_dump(),
        sat1=_pos(tle1, conj.sat1),
        sat2=_pos(tle2, conj.sat2),
        approach_track=approach,
    )


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _separation_km(sat_a, sat_b, t: datetime) -> float:
    e1, r1, _ = sat_a.sgp4_datetime(t)
    e2, r2, _ = sat_b.sgp4_datetime(t)
    if e1 != 0 or e2 != 0:
        return float("inf")
    r1a, r2a = np.array(r1), np.array(r2)
    return float(np.linalg.norm(r1a - r2a))


def _check_pair(tle_a, sat_a, tle_b, sat_b, start: datetime, end: datetime) -> Conjunction | None:
    """Scan a pair and return a Conjunction if they come within threshold."""
    min_dist = float("inf")
    min_t = start
    t = start
    step = timedelta(seconds=SCAN_STEP_S)

    # Coarse scan
    while t <= end:
        d = _separation_km(sat_a, sat_b, t)
        if d < min_dist:
            min_dist = d
            min_t = t
        t += step

    if min_dist > THRESHOLD_KM:
        return None

    # Fine optimisation around the coarse minimum
    t0 = (min_t - timedelta(seconds=SCAN_STEP_S)).timestamp()
    t1 = (min_t + timedelta(seconds=SCAN_STEP_S)).timestamp()

    def _obj(ts: float) -> float:
        return _separation_km(sat_a, sat_b, datetime.fromtimestamp(ts, tz=timezone.utc))

    res = minimize_scalar(_obj, bounds=(t0, t1), method="bounded")
    tca_ts = float(res.x)
    tca_dt = datetime.fromtimestamp(tca_ts, tz=timezone.utc)
    final_dist = float(res.fun)

    if final_dist > THRESHOLD_KM:
        return None

    severity = _classify(final_dist)

    # Relative velocity at TCA
    e1, r1, v1 = sat_a.sgp4_datetime(tca_dt)
    e2, r2, v2 = sat_b.sgp4_datetime(tca_dt)
    rel_v = 0.0
    if e1 == 0 and e2 == 0:
        rel_v = float(np.linalg.norm(np.array(v1) - np.array(v2)))

    # Deterministic ID from NORAD pair + TCA minute
    pair_str = f"{min(tle_a.norad_id, tle_b.norad_id)}-{max(tle_a.norad_id, tle_b.norad_id)}-{tca_dt.strftime('%Y%m%dT%H%M')}"
    conj_id = "conj-" + hashlib.md5(pair_str.encode()).hexdigest()[:8]

    # Simplified probability (exponential decay with miss distance)
    probability = round(math.exp(-final_dist / 0.5) * 0.01, 6)

    return Conjunction(
        id=conj_id,
        sat1=SatBrief(
            norad_id=tle_a.norad_id,
            name=tle_a.name,
            category=tle_a.category,  # type: ignore
        ),
        sat2=SatBrief(
            norad_id=tle_b.norad_id,
            name=tle_b.name,
            category=tle_b.category,  # type: ignore
        ),
        tca=tca_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
        miss_distance_km=round(final_dist, 4),
        miss_distance_m=round(final_dist * 1000, 1),
        relative_speed_km_s=round(rel_v, 4),
        probability=probability,
        severity=severity,
    )


def _classify(dist_km: float) -> str:
    if dist_km < SEVERITY_CRITICAL:
        return "critical"
    if dist_km < SEVERITY_WARNING:
        return "warning"
    return "watch"


def _build_approach_track(
    tca_str: str,
    tle1: TLERecord | None,
    tle2: TLERecord | None,
) -> list[ApproachPoint]:
    if not tle1 or not tle2:
        return []
    sat1 = build_satrec(tle1)
    sat2 = build_satrec(tle2)
    tca_dt = datetime.strptime(tca_str, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    offsets = [-60, -30, -10, -5, -2, -1, 0, 1, 2, 5, 10, 30, 60]  # minutes
    track = []
    for dt_min in offsets:
        t = tca_dt + timedelta(minutes=dt_min)
        d = _separation_km(sat1, sat2, t)
        if d < float("inf"):
            track.append(ApproachPoint(dt_min=dt_min, distance_km=round(d, 4)))
    return track
