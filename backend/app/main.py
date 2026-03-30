"""
Chainbreaker FastAPI application entry point.

Starts the APScheduler on startup, performs an initial TLE fetch
and conjunction detection, and includes all API routers.
"""
from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .scheduler import start_scheduler, stop_scheduler
from .tle_fetcher import get_tles
from .conjunction_detector import run_detection
from .cache import cache
from .routers import health, satellites, conjunctions

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Lifespan — startup / shutdown
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ---- Startup ----
    logger.info("=== Chainbreaker backend starting ===")

    # 1. Fetch TLEs (uses disk cache if fresh, otherwise hits Celestrak)
    tles = get_tles()
    logger.info("Loaded %d TLE records", len(tles))

    # 2. Run initial conjunction scan in the background (non-blocking)
    #    so the server becomes available immediately.
    import asyncio

    async def _background_scan():
        try:
            logger.info("Running initial conjunction detection (background)...")
            conj = await asyncio.to_thread(run_detection)
            cache.set("conjunctions", conj, ttl_seconds=35 * 60)
            logger.info("Initial conjunction detection: %d events", len(conj))
        except Exception as exc:
            logger.error("Background conjunction scan failed: %s", exc)

    asyncio.create_task(_background_scan())

    # 3. Start background scheduler
    start_scheduler()

    yield  # ← server runs here

    # ---- Shutdown ----
    stop_scheduler()
    logger.info("=== Chainbreaker backend stopped ===")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------

app = FastAPI(
    title="Chainbreaker API",
    description="Satellite conjunction detection backend — SEDS Hackathon",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS — allow the Vite dev server and any origin during hackathon
_cors_origins_env = os.getenv("CORS_ORIGINS", "")
_cors_origins = [o.strip() for o in _cors_origins_env.split(",") if o.strip()] or ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins if "*" not in _cors_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------
app.include_router(health.router)
app.include_router(satellites.router)
app.include_router(conjunctions.router)


@app.get("/", include_in_schema=False)
async def root():
    return {"message": "Chainbreaker API — visit /docs for the Swagger UI"}
