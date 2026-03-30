"""
Conjunction endpoints.

GET /api/conjunctions         — list all upcoming conjunction events
GET /api/conjunctions/{id}    — detail for one conjunction
POST /api/admin/refresh-tles  — manually trigger a TLE refresh
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, Query, BackgroundTasks

from ..models import Conjunction, ConjunctionDetail
from ..conjunction_detector import run_detection, get_conjunction_detail
from ..tle_fetcher import get_tles
from ..cache import cache

logger = logging.getLogger(__name__)
router = APIRouter(tags=["conjunctions"])


# ---------------------------------------------------------------------------
# GET /api/conjunctions
# ---------------------------------------------------------------------------
@router.get("/api/conjunctions", response_model=list[Conjunction])
async def list_conjunctions(
    severity: str = Query("all", description="Filter: critical|warning|watch|all"),
    within_hours: int = Query(24, ge=1, le=72),
) -> list[Conjunction]:
    conjunctions: list[Conjunction] = cache.get("conjunctions") or []

    # If cache is cold run detection synchronously (startup edge case)
    if not conjunctions:
        logger.info("Conjunction cache cold — running detection now")
        conjunctions = run_detection()
        cache.set("conjunctions", conjunctions, ttl_seconds=35 * 60)

    if severity != "all":
        conjunctions = [c for c in conjunctions if c.severity == severity]

    return conjunctions


# ---------------------------------------------------------------------------
# GET /api/conjunctions/{id}
# ---------------------------------------------------------------------------
@router.get("/api/conjunctions/{conj_id}", response_model=ConjunctionDetail)
async def conjunction_detail(conj_id: str) -> ConjunctionDetail:
    conjunctions: list[Conjunction] = cache.get("conjunctions") or []
    conj = next((c for c in conjunctions if c.id == conj_id), None)
    if conj is None:
        raise HTTPException(status_code=404, detail=f"Conjunction '{conj_id}' not found")
    return get_conjunction_detail(conj)


# ---------------------------------------------------------------------------
# POST /api/admin/refresh-tles  — manual trigger (from workflow)
# ---------------------------------------------------------------------------
@router.post("/api/admin/refresh-tles")
async def refresh_tles(background_tasks: BackgroundTasks) -> dict:
    background_tasks.add_task(_do_refresh)
    return {"status": "refresh_started"}


async def _do_refresh() -> None:
    tles = get_tles(force_refresh=True)
    conjunctions = run_detection()
    cache.set("conjunctions", conjunctions, ttl_seconds=35 * 60)
    logger.info("Manual refresh complete: %d TLEs, %d conjunctions", len(tles), len(conjunctions))
