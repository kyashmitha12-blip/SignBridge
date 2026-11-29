import secrets
import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# ---------------------------------------------------------------------------
# Password utilities
# ---------------------------------------------------------------------------

def hash_password(plain_password: str) -> str:
    """Return bcrypt hash of a plain-text password."""
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Return True if plain_password matches the stored bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


# ---------------------------------------------------------------------------
# JWT utilities
# ---------------------------------------------------------------------------

def create_access_token(subject: str, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token.

    Args:
        subject: The user identifier (user.id) to embed as the 'sub' claim.
        expires_delta: Optional custom expiry.  Defaults to ACCESS_TOKEN_EXPIRE_MINUTES.

    Returns:
        Encoded JWT string.
    """
    if expires_delta is None:
        expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    expire = datetime.now(timezone.utc) + expires_delta
    payload = {
        "sub": subject,
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[str]:
    """Decode and verify a JWT access token.

    Returns:
        The 'sub' claim (user id) if the token is valid, otherwise None.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        subject: Optional[str] = payload.get("sub")
        return subject
    except JWTError:
        return None


# ---------------------------------------------------------------------------
# Password-reset token utilities
# ---------------------------------------------------------------------------

def generate_reset_token() -> str:
    """Return a URL-safe, cryptographically random reset token (raw form)."""
    return secrets.token_urlsafe(32)


def hash_reset_token(raw_token: str) -> str:
    """Return a SHA-256 hex digest of the raw reset token for safe DB storage."""
    return hashlib.sha256(raw_token.encode()).hexdigest()


def verify_reset_token(raw_token: str, stored_hash: str) -> bool:
    """Return True if the raw token matches the stored SHA-256 hash."""
    return secrets.compare_digest(hash_reset_token(raw_token), stored_hash)


def reset_token_expiry() -> datetime:
    """Return a UTC datetime suitable for SQLite storage."""
    return datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=1)


def utc_naive_now() -> datetime:
    """Return the current UTC time without timezone metadata for SQLite values."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def normalize_utc_naive(value: datetime) -> datetime:
    """Normalize an aware or SQLite-naive datetime for UTC comparisons."""
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)
