"""Progress routes — learning progress CRUD."""
from __future__ import annotations

import logging
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.progress import LearningProgress
from app.models.user import User
from app.schemas.progress import ProgressCreate, ProgressOut

logger = logging.getLogger("signbridge.progress")
router = APIRouter(prefix="/progress", tags=["progress"])


# ---------------------------------------------------------------------------
# GET /progress
# ---------------------------------------------------------------------------

@router.get("", response_model=List[ProgressOut])
def list_progress(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[LearningProgress]:
    """Return all learning progress records for the authenticated user."""
    records = (
        db.query(LearningProgress)
        .filter(LearningProgress.user_id == current_user.id)
        .order_by(LearningProgress.completed_at.desc())
        .all()
    )
    return records


# ---------------------------------------------------------------------------
# POST /progress
# ---------------------------------------------------------------------------

@router.post("", response_model=ProgressOut, status_code=status.HTTP_201_CREATED)
def create_progress(
    payload: ProgressCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LearningProgress:
    """Record a new learning progress entry for the authenticated user."""
    record = LearningProgress(
        user_id=current_user.id,
        module=payload.module,
        lesson=payload.lesson,
        score=payload.score,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info("Progress recorded for user %s: %s / %s", current_user.id, payload.module, payload.lesson)
    return record
