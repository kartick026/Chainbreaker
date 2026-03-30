"""
APScheduler background task scheduler.

Jobs:
  - Refresh TLEs from Celestrak every 6 hours
  - Re-run conjunction detection every 30 minutes

Results are stored in the shared cache so routes can serve them instantly.
"""
from __future__ import annotations

import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from .tle_fetcher import get_tles
from .conjunction_detector import run_detection
from .cache import cache

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


def _refresh_tles() -> None:
    logger.info("[Scheduler] Refreshing TLEs...")
    tles = get_tles(force_refresh=True)
    logger.info("[Scheduler] TLE refresh complete: %d satellites", len(tles))


def _refresh_conjunctions() -> None:
    logger.info("[Scheduler] Running conjunction detection...")
    conjunctions = run_detection()
    cache.set("conjunctions", conjunctions, ttl_seconds=35 * 60)
    logger.info("[Scheduler] Conjunction detection complete: %d events", len(conjunctions))


def start_scheduler() -> None:
    """Register and start all background jobs."""
    scheduler.add_job(
        _refresh_tles,
        trigger=IntervalTrigger(hours=6),
        id="refresh_tles",
        replace_existing=True,
        misfire_grace_time=300,
    )
    scheduler.add_job(
        _refresh_conjunctions,
        trigger=IntervalTrigger(minutes=30),
        id="refresh_conjunctions",
        replace_existing=True,
        misfire_grace_time=120,
    )
    scheduler.start()
    logger.info("Scheduler started — TLE refresh every 6h, conjunction scan every 30min")


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Scheduler stopped")
