"""User routes — profile and preferences."""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.core.security import hash_password
from app.models.user import User, UserPreferences
from app.schemas.user import (
    UserOut,
    UserPreferencesOut,
    UserPreferencesUpdate,
    UserUpdate,
)

logger = logging.getLogger("signbridge.users")
router = APIRouter(prefix="/users", tags=["users"])


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# GET /users/me
# ---------------------------------------------------------------------------

@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    """Return the authenticated user's profile."""
    return current_user


# ---------------------------------------------------------------------------
# PATCH /users/me
# ---------------------------------------------------------------------------

@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    """Update the authenticated user's profile.

    Accepts a partial payload — only provided fields are updated.
    """
    if payload.full_name is not None:
        current_user.full_name = payload.full_name

    if payload.password is not None:
        current_user.hashed_password = hash_password(payload.password)

    current_user.updated_at = _now()
    db.commit()
    db.refresh(current_user)
    return current_user


# ---------------------------------------------------------------------------
# GET /users/me/preferences
# ---------------------------------------------------------------------------

@router.get("/me/preferences", response_model=UserPreferencesOut)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferences:
    """Return the authenticated user's preferences."""
    prefs: UserPreferences | None = current_user.preferences
    if prefs is None:
        # Lazily create preferences if they were somehow missing
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


# ---------------------------------------------------------------------------
# PATCH /users/me/preferences
# ---------------------------------------------------------------------------

@router.patch("/me/preferences", response_model=UserPreferencesOut)
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferences:
    """Update the authenticated user's preferences.

    Accepts a partial payload.  ``accessibility_prefs`` must be valid JSON
    when provided.
    """
    prefs: UserPreferences | None = current_user.preferences
    if prefs is None:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
        db.flush()

    if payload.theme is not None:
        prefs.theme = payload.theme

    if payload.sign_language is not None:
        prefs.sign_language = payload.sign_language

    if payload.accessibility_prefs is not None:
        # Validate that the caller sent valid JSON
        try:
            json.loads(payload.accessibility_prefs)
        except json.JSONDecodeError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="accessibility_prefs must be a valid JSON string.",
            )
        prefs.accessibility_prefs = payload.accessibility_prefs

    prefs.updated_at = _now()
    db.commit()
    db.refresh(prefs)
    return prefs
