"""Auth routes — register, login, logout, forgot-password, reset-password."""
from __future__ import annotations

import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    normalize_utc_naive,
    reset_token_expiry,
    utc_naive_now,
    verify_password,
    verify_reset_token,
)
from app.models.auth import PasswordResetToken
from app.models.user import User, UserPreferences
from app.schemas.auth import ForgotPasswordRequest, LoginRequest, ResetPasswordRequest, Token
from app.schemas.user import UserCreate, UserOut
from app.services.email_service import send_password_reset_email

logger = logging.getLogger("signbridge.auth")
router = APIRouter(prefix="/auth", tags=["auth"])


# ---------------------------------------------------------------------------
# POST /auth/register
# ---------------------------------------------------------------------------

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> User:
    """Create a new user account.

    Returns the created user.  Raises 409 if the email is already taken.
    """
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
    )
    db.add(user)
    db.flush()  # assign PK before creating preferences FK

    # Create default preferences for every new user
    prefs = UserPreferences(user_id=user.id)
    db.add(prefs)

    db.commit()
    db.refresh(user)
    logger.info("New user registered: %s (id=%s)", user.email, user.id)
    return user


# ---------------------------------------------------------------------------
# POST /auth/login
# ---------------------------------------------------------------------------

@router.post("/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    """Authenticate a user and return a JWT access token.

    Raises 401 for invalid credentials to avoid leaking whether the email
    exists.
    """
    user: User | None = db.query(User).filter(User.email == payload.email).first()
    invalid_creds = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect email or password.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if user is None or not verify_password(payload.password, user.hashed_password):
        raise invalid_creds

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    token = create_access_token(subject=user.id)
    logger.info("User logged in: %s", user.email)
    return {"access_token": token, "token_type": "bearer"}


# ---------------------------------------------------------------------------
# POST /auth/logout
# ---------------------------------------------------------------------------

@router.post("/logout", status_code=status.HTTP_200_OK)
def logout(current_user: User = Depends(get_current_user)) -> dict:
    """Invalidate the session on the client side.

    JWTs are stateless; this endpoint signals the client to discard the token.
    For true server-side revocation, store tokens in a denylist (e.g. Redis).
    """
    logger.info("User logged out: %s", current_user.email)
    return {"message": "Successfully logged out."}


# ---------------------------------------------------------------------------
# POST /auth/forgot-password
# ---------------------------------------------------------------------------

@router.post("/forgot-password", status_code=status.HTTP_200_OK)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> dict:
    """Initiate the password-reset flow.

    Always returns the same success response regardless of whether the email
    exists in the database to prevent user-enumeration attacks.
    """
    user: User | None = db.query(User).filter(User.email == payload.email).first()

    if user and user.is_active:
        raw_token = generate_reset_token()
        token_hash = hash_reset_token(raw_token)
        expires = reset_token_expiry()

        reset_record = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires,
            used=False,
        )
        db.add(reset_record)
        db.commit()

        # Fire-and-forget: in dev mode this just prints to stdout
        try:
            send_password_reset_email(user.email, raw_token)
        except Exception as exc:  # pragma: no cover
            logger.error("Failed to send password reset email: %s", exc)

    # Always return success
    return {"message": "If that email is registered, a reset link has been sent."}


# ---------------------------------------------------------------------------
# POST /auth/reset-password
# ---------------------------------------------------------------------------

@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> dict:
    """Consume a reset token and update the user's password.

    Token requirements:
      - Must exist in the database.
      - Must not have been used before.
      - Must not be expired.
    """
    now = utc_naive_now()

    # SQLite returns naive UTC datetimes. Do expiry validation in Python after
    # normalizing each value so timezone metadata cannot affect the comparison.
    candidates = db.query(PasswordResetToken).filter(
        PasswordResetToken.used == False  # noqa: E712
    ).all()

    matched: PasswordResetToken | None = None
    for candidate in candidates:
        if normalize_utc_naive(candidate.expires_at) <= now:
            continue
        if verify_reset_token(payload.token, candidate.token_hash):
            matched = candidate
            break

    invalid_token_exc = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired password reset token.",
    )

    if matched is None:
        raise invalid_token_exc

    user: User | None = db.get(User, matched.user_id)
    if user is None or not user.is_active:
        raise invalid_token_exc

    # Update the password and invalidate the token (single-use)
    user.hashed_password = hash_password(payload.new_password)
    matched.used = True
    db.commit()

    logger.info("Password reset completed for user: %s", user.email)
    return {"message": "Password has been reset successfully."}
