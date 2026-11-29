"""Phrasebook routes — personal saved phrases."""
from __future__ import annotations

import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.phrasebook import PhrasebookEntry
from app.models.user import User
from app.schemas.phrasebook import PhrasebookCreate, PhrasebookOut

logger = logging.getLogger("signbridge.phrasebook")
router = APIRouter(prefix="/phrasebook", tags=["phrasebook"])


# ---------------------------------------------------------------------------
# GET /phrasebook
# ---------------------------------------------------------------------------

@router.get("", response_model=List[PhrasebookOut])
def list_phrasebook(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[PhrasebookEntry]:
    """Return all phrasebook entries belonging to the authenticated user."""
    return (
        db.query(PhrasebookEntry)
        .filter(PhrasebookEntry.user_id == current_user.id)
        .order_by(PhrasebookEntry.created_at.desc())
        .all()
    )


# ---------------------------------------------------------------------------
# POST /phrasebook
# ---------------------------------------------------------------------------

@router.post("", response_model=PhrasebookOut, status_code=status.HTTP_201_CREATED)
def create_phrasebook_entry(
    payload: PhrasebookCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PhrasebookEntry:
    """Add a new phrase to the authenticated user's phrasebook."""
    entry = PhrasebookEntry(
        user_id=current_user.id,
        phrase=payload.phrase,
        sign_language=payload.sign_language,
        notes=payload.notes,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    logger.info("Phrasebook entry added for user %s: '%s'", current_user.id, payload.phrase[:40])
    return entry


# ---------------------------------------------------------------------------
# DELETE /phrasebook/{entry_id}
# ---------------------------------------------------------------------------

@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_phrasebook_entry(
    entry_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Delete a phrasebook entry.

    Only the owner may delete their own entries (ownership check enforced).
    """
    entry: PhrasebookEntry | None = db.get(PhrasebookEntry, entry_id)

    if entry is None or entry.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Phrasebook entry not found.",
        )

    db.delete(entry)
    db.commit()
    logger.info("Phrasebook entry %s deleted by user %s", entry_id, current_user.id)
