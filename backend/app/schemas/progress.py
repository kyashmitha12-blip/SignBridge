from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class ProgressCreate(BaseModel):
    module: str = Field(min_length=1, max_length=200)
    lesson: str = Field(min_length=1, max_length=200)
    score: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class ProgressOut(BaseModel):
    id: str
    user_id: str
    module: str
    lesson: str
    score: Optional[float]
    completed_at: datetime

    model_config = {"from_attributes": True}
