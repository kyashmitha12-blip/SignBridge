"""History routes — translation history."""
from __future__ import annotations

import logging
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.history import TranslationHistory
from app.models.user import User
from app.schemas.history import HistoryCreate, HistoryOut

logger = logging.getLogger("signbridge.history")
router = APIRouter(prefix="/history", tags=["history"])


# ---------------------------------------------------------------------------
# GET /history
# ---------------------------------------------------------------------------

@router.get("", response_model=List[HistoryOut])
def list_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TranslationHistory]:
    """Return all translation history entries for the authenticated user."""
    return (
        db.query(TranslationHistory)
        .filter(TranslationHistory.user_id == current_user.id)
        .order_by(TranslationHistory.created_at.desc())
        .all()
    )


# ---------------------------------------------------------------------------
# POST /history
# ---------------------------------------------------------------------------

@router.post("", response_model=HistoryOut, status_code=status.HTTP_201_CREATED)
def create_history_entry(
    payload: HistoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TranslationHistory:
    """Record a new translation in the authenticated user's history."""
    entry = TranslationHistory(
        user_id=current_user.id,
        input_text=payload.input_text,
        output_type=payload.output_type,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    logger.info(
        "Translation recorded for user %s: output_type=%s",
        current_user.id,
        payload.output_type,
    )
    return entry
