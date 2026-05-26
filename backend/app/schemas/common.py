from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class ApiMessage(BaseModel):
    message: str


class PaginationMeta(BaseModel):
    total: int


class HealthResponse(BaseModel):
    status: str
    timestamp: datetime


class IdResponse(BaseModel):
    id: UUID
