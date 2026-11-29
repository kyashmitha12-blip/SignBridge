from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class PhrasebookCreate(BaseModel):
    phrase: str = Field(min_length=1, max_length=2000)
    sign_language: str = Field(default="ISL", max_length=50)
    notes: Optional[str] = Field(default=None, max_length=5000)


class PhrasebookOut(BaseModel):
    id: str
    user_id: str
    phrase: str
    sign_language: str
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}
