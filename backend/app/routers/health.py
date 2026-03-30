"""
GET /api/health — server heartbeat for the frontend connectivity indicator.
"""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from ..models import HealthResponse
from ..tle_fetcher import get_tle_age_minutes
from ..cache import cache

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    conjunctions = cache.get("conjunctions") or []
    return HealthResponse(
        status="ok",
        tle_age_minutes=round(get_tle_age_minutes(), 1),
        conjunction_count=len(conjunctions),
        server_time=datetime.now(tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    )
