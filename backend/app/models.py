"""Pydantic v2 data models for Chainbreaker."""
from __future__ import annotations
from typing import Literal
from pydantic import BaseModel, Field


SeverityLevel = Literal["critical", "warning", "watch"]
Category = Literal["active", "debris", "rocket_body", "unknown"]


class SatelliteListItem(BaseModel):
    id: str
    name: str
    norad_id: int
    category: Category
    country: str = ""
    launch_date: str = ""


class SatellitePosition(BaseModel):
    norad_id: int
    name: str
    lat: float
    lon: float
    alt_km: float
    velocity_km_s: float
    x_km: float
    y_km: float
    z_km: float
    epoch: str  # ISO-8601 UTC


class TrackPoint(BaseModel):
    lat: float
    lon: float
    alt_km: float
    t: str  # ISO-8601 UTC


class SatBrief(BaseModel):
    norad_id: int
    name: str
    category: Category


class SatDetail(SatBrief):
    lat: float
    lon: float
    alt_km: float


class ApproachPoint(BaseModel):
    dt_min: float = Field(..., description="Minutes from TCA (negative = before)")
    distance_km: float


class Conjunction(BaseModel):
    id: str
    sat1: SatBrief
    sat2: SatBrief
    tca: str          # ISO-8601 UTC — time of closest approach
    miss_distance_km: float
    miss_distance_m: float
    relative_speed_km_s: float
    probability: float
    severity: SeverityLevel


class ConjunctionDetail(Conjunction):
    sat1: SatDetail   # type: ignore[assignment]
    sat2: SatDetail   # type: ignore[assignment]
    approach_track: list[ApproachPoint] = []


class HealthResponse(BaseModel):
    status: str = "ok"
    tle_age_minutes: float
    conjunction_count: int
    server_time: str
