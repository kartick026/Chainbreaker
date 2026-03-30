"""
Satellite endpoints.

GET /api/satellites           — list all satellites (filterable by category)
GET /api/satellites/{id}/position  — real-time SGP4 position
GET /api/satellites/{id}/track     — 90-minute ground track
"""
from __future__ import annotations

import logging
from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from ..models import SatelliteListItem, SatellitePosition, TrackPoint
from ..tle_fetcher import get_tles, get_tle_by_norad
from ..propagator import propagate_now, propagate_track
from ..cache import cache

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/satellites", tags=["satellites"])


# ---------------------------------------------------------------------------
# GET /api/satellites
# ---------------------------------------------------------------------------
@router.get("", response_model=list[SatelliteListItem])
async def list_satellites(
    category: str = Query("all", description="Filter: active|debris|rocket_body|all"),
    limit: int = Query(500, ge=1, le=5000),
) -> list[SatelliteListItem]:
    cache_key = f"sat_list:{category}:{limit}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    tles = get_tles()
    items: list[SatelliteListItem] = []
    for tle in tles:
        if category != "all" and tle.category != category:
            continue
        items.append(SatelliteListItem(
            id=str(tle.norad_id),
            name=tle.name,
            norad_id=tle.norad_id,
            category=tle.category,  # type: ignore
            country=tle.country,
            launch_date=tle.launch_date,
        ))
        if len(items) >= limit:
            break

    cache.set(cache_key, items, ttl_seconds=300)
    return items


# ---------------------------------------------------------------------------
# GET /api/satellites/{norad_id}/position
# ---------------------------------------------------------------------------
@router.get("/{norad_id}/position", response_model=SatellitePosition)
async def satellite_position(norad_id: int) -> SatellitePosition:
    cache_key = f"sat_pos:{norad_id}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    tle = get_tle_by_norad(norad_id)
    if not tle:
        raise HTTPException(status_code=404, detail=f"Satellite {norad_id} not found")

    try:
        pos_dict = propagate_now(tle)
    except Exception as exc:
        logger.error("Propagation failed for NORAD %d: %s", norad_id, exc)
        raise HTTPException(status_code=500, detail="Orbit propagation failed")

    pos = SatellitePosition(**pos_dict)
    cache.set(cache_key, pos, ttl_seconds=30)  # positions go stale fast
    return pos


# ---------------------------------------------------------------------------
# GET /api/satellites/{norad_id}/track
# ---------------------------------------------------------------------------
@router.get("/{norad_id}/track", response_model=list[TrackPoint])
async def satellite_track(
    norad_id: int,
    minutes: int = Query(90, ge=1, le=720),
    step_s: int = Query(60, ge=10, le=300),
) -> list[TrackPoint]:
    cache_key = f"sat_track:{norad_id}:{minutes}:{step_s}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    tle = get_tle_by_norad(norad_id)
    if not tle:
        raise HTTPException(status_code=404, detail=f"Satellite {norad_id} not found")

    try:
        track_dicts = propagate_track(tle, minutes=minutes, step_s=step_s)
    except Exception as exc:
        logger.error("Track generation failed for NORAD %d: %s", norad_id, exc)
        raise HTTPException(status_code=500, detail="Track generation failed")

    track = [TrackPoint(**p) for p in track_dicts]
    cache.set(cache_key, track, ttl_seconds=60)
    return track
