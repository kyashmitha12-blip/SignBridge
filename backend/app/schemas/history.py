from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

OutputType = Literal["video", "gif", "text", "ar_overlay", "other"]


class HistoryCreate(BaseModel):
    input_text: str = Field(min_length=1, max_length=10_000)
    output_type: str = Field(min_length=1, max_length=50)


class HistoryOut(BaseModel):
    id: str
    user_id: str
    input_text: str
    output_type: str
    created_at: datetime

    model_config = {"from_attributes": True}
