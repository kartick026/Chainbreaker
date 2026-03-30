"""
Fetch and cache Two-Line Element (TLE) sets from Celestrak.

Uses the Celestrak GP JSON data API — no authentication required.
TLEs are cached to disk with a configurable TTL (default 6 hours).
"""
from __future__ import annotations

import json
import logging
import os
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Celestrak GP JSON catalog — returns [{OBJECT_NAME, TLE_LINE1, TLE_LINE2, ...}, ...]
# ---------------------------------------------------------------------------
CATALOG_URLS: dict[str, str] = {
    "stations":    "https://celestrak.org/gp.php?GROUP=stations&FORMAT=json",
    "active":      "https://celestrak.org/gp.php?GROUP=active&FORMAT=json",
    "debris":      "https://celestrak.org/gp.php?GROUP=cosmos-1408-debris&FORMAT=json",
    "rocket_body": "https://celestrak.org/gp.php?GROUP=analyst&FORMAT=json",
}

CATEGORY_MAP: dict[str, str] = {
    "stations":    "active",
    "active":      "active",
    "debris":      "debris",
    "rocket_body": "rocket_body",
}

CACHE_FILE = Path(os.getenv("TLE_CACHE_FILE", "/tmp/chainbreaker_tles.json"))
CACHE_TTL_S = float(os.getenv("TLE_CACHE_TTL_HOURS", "6")) * 3600


# ---------------------------------------------------------------------------
# Data structure
# ---------------------------------------------------------------------------

@dataclass
class TLERecord:
    norad_id: int
    name: str
    line1: str
    line2: str
    category: str = "unknown"
    country: str = ""
    launch_date: str = ""


# Module-level state
_tle_records: list[TLERecord] = []
_fetch_timestamp: float = 0.0


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def get_tles(force_refresh: bool = False) -> list[TLERecord]:
    """Return the cached TLE list, refreshing from Celestrak if stale."""
    global _tle_records, _fetch_timestamp

    if not force_refresh and _tle_records and (time.time() - _fetch_timestamp) < CACHE_TTL_S:
        return _tle_records

    # Try disk cache first to avoid hitting Celestrak on every restart
    if not force_refresh and _load_disk_cache():
        return _tle_records

    _fetch_from_celestrak()
    return _tle_records


def get_tle_age_minutes() -> float:
    """Return how many minutes ago TLEs were last refreshed (inf if never)."""
    if _fetch_timestamp == 0.0:
        return float("inf")
    return (time.time() - _fetch_timestamp) / 60.0


def get_tle_by_norad(norad_id: int) -> TLERecord | None:
    for t in get_tles():
        if t.norad_id == norad_id:
            return t
    return None


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _fetch_from_celestrak() -> None:
    global _tle_records, _fetch_timestamp
    records: list[TLERecord] = []

    for group, url in CATALOG_URLS.items():
        try:
            logger.info("Fetching TLEs — group=%s", group)
            resp = httpx.get(url, timeout=30.0, follow_redirects=True)
            resp.raise_for_status()
            data: list[dict] = resp.json()
            category = CATEGORY_MAP.get(group, "unknown")
            for item in data:
                norad_id = int(item.get("NORAD_CAT_ID", 0))
                line1 = item.get("TLE_LINE1", "")
                line2 = item.get("TLE_LINE2", "")
                if not line1 or not line2 or norad_id == 0:
                    continue
                records.append(TLERecord(
                    norad_id=norad_id,
                    name=item.get("OBJECT_NAME", "UNKNOWN").strip(),
                    line1=line1.strip(),
                    line2=line2.strip(),
                    category=category,
                    country=item.get("COUNTRY_CODE", ""),
                    launch_date=item.get("LAUNCH_DATE", ""),
                ))
        except Exception as exc:
            logger.warning("Failed to fetch Celestrak group '%s': %s", group, exc)

    if not records:
        logger.error("No TLE records fetched — keeping stale data.")
        return

    # Deduplicate by NORAD ID (stations group overlaps with active)
    seen: set[int] = set()
    unique: list[TLERecord] = []
    for r in records:
        if r.norad_id not in seen:
            seen.add(r.norad_id)
            unique.append(r)

    _tle_records = unique
    _fetch_timestamp = time.time()
    _save_disk_cache()
    logger.info("TLE cache updated: %d unique satellites", len(_tle_records))


def _save_disk_cache() -> None:
    try:
        CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "timestamp": _fetch_timestamp,
            "records": [
                {
                    "norad_id":    r.norad_id,
                    "name":        r.name,
                    "line1":       r.line1,
                    "line2":       r.line2,
                    "category":    r.category,
                    "country":     r.country,
                    "launch_date": r.launch_date,
                }
                for r in _tle_records
            ],
        }
        CACHE_FILE.write_text(json.dumps(payload), encoding="utf-8")
    except Exception as exc:
        logger.warning("Could not write TLE disk cache: %s", exc)


def _load_disk_cache() -> bool:
    global _tle_records, _fetch_timestamp
    try:
        if not CACHE_FILE.exists():
            return False
        payload = json.loads(CACHE_FILE.read_text(encoding="utf-8"))
        ts = float(payload["timestamp"])
        if (time.time() - ts) > CACHE_TTL_S:
            return False
        _tle_records = [
            TLERecord(
                norad_id=r["norad_id"],
                name=r["name"],
                line1=r["line1"],
                line2=r["line2"],
                category=r.get("category", "unknown"),
                country=r.get("country", ""),
                launch_date=r.get("launch_date", ""),
            )
            for r in payload["records"]
        ]
        _fetch_timestamp = ts
        logger.info("Loaded %d TLEs from disk cache (age %.1f min)",
                    len(_tle_records), get_tle_age_minutes())
        return True
    except Exception as exc:
        logger.warning("Could not load TLE disk cache: %s", exc)
        return False
