import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class ISLSign(Base):
    __tablename__ = "isl_signs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    sign_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    english_translation: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="general", index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    video_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    animation_key: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    landmark_profile: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    difficulty: Mapped[str] = mapped_column(String(20), default="Beginner", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class ISLLesson(Base):
    __tablename__ = "isl_lessons"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Basics")
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    sign_names: Mapped[str] = mapped_column(Text, nullable=False, default="[]")  # JSON string array
    quiz_data: Mapped[str] = mapped_column(Text, nullable=False, default="[]")  # JSON string array of questions
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)


class DatasetSample(Base):
    __tablename__ = "dataset_samples"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    sign_label: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    landmarks_json: Mapped[str] = mapped_column(Text, nullable=False)  # 21 points [[x, y, z], ...]
    handedness: Mapped[str] = mapped_column(String(20), default="Right", nullable=False)
    source: Mapped[str] = mapped_column(String(50), default="webcam", nullable=False)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)

    user: Mapped[Optional["User"]] = relationship("User")  # type: ignore[name-defined]


class TrainedModel(Base):
    __tablename__ = "trained_models"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    algorithm: Mapped[str] = mapped_column(String(50), default="RandomForest", nullable=False)
    sample_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    classes_json: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array of class names
    accuracy: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    report_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    trained_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, nullable=False)
