from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=200)

    @model_validator(mode="after")
    def password_not_whitespace(self) -> "UserCreate":
        if self.password and not self.password.strip():
            raise ValueError("Password must not be blank.")
        return self


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=200)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class UserPreferencesOut(BaseModel):
    id: str
    user_id: str
    theme: str
    sign_language: str
    accessibility_prefs: Optional[str]
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserPreferencesUpdate(BaseModel):
    theme: Optional[str] = Field(default=None, max_length=50)
    sign_language: Optional[str] = Field(default=None, max_length=50)
    # Send as a JSON-encoded string; the route layer validates + stores it
    accessibility_prefs: Optional[str] = None
