import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.phrasebook import PhrasebookEntry
from app.models.progress import LearningProgress
from app.models.history import TranslationHistory
from app.models.isl import ISLSign, ISLLesson
from app.schemas.isl import (
    ISLSignCreate,
    ISLSignOut,
    ISLSignUpdate,
    ISLLessonCreate,
    ISLLessonOut,
    QuizSubmitRequest,
    AnalyticsSummary,
)

router = APIRouter(prefix="/isl", tags=["isl"])


# ---------------------------------------------------------------------------
# Signs / Dictionary
# ---------------------------------------------------------------------------

@router.get("/signs", response_model=List[ISLSignOut])
def list_signs(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(ISLSign).where(ISLSign.is_active.is_(True))
    if category and category.lower() != "all":
        query = query.where(ISLSign.category == category)
    if search:
        search_filter = f"%{search}%"
        query = query.where(
            (ISLSign.sign_name.ilike(search_filter))
            | (ISLSign.english_translation.ilike(search_filter))
            | (ISLSign.description.ilike(search_filter))
        )
    return db.scalars(query.order_by(ISLSign.sign_name)).all()


@router.get("/signs/{sign_id}", response_model=ISLSignOut)
def get_sign(
    sign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sign = db.scalar(select(ISLSign).where(ISLSign.id == sign_id))
    if not sign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found")
    return sign


@router.post("/signs", response_model=ISLSignOut, status_code=status.HTTP_201_CREATED)
def create_sign(
    payload: ISLSignCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = db.scalar(select(ISLSign).where(ISLSign.sign_name.ilike(payload.sign_name)))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Sign '{payload.sign_name}' already exists.",
        )
    sign = ISLSign(**payload.model_dump())
    db.add(sign)
    db.commit()
    db.refresh(sign)
    return sign


@router.put("/signs/{sign_id}", response_model=ISLSignOut)
def update_sign(
    sign_id: str,
    payload: ISLSignUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sign = db.scalar(select(ISLSign).where(ISLSign.id == sign_id))
    if not sign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(sign, key, value)
    db.commit()
    db.refresh(sign)
    return sign


@router.delete("/signs/{sign_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sign(
    sign_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sign = db.scalar(select(ISLSign).where(ISLSign.id == sign_id))
    if not sign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sign not found")
    db.delete(sign)
    db.commit()


# ---------------------------------------------------------------------------
# Lessons & Curriculum
# ---------------------------------------------------------------------------

@router.get("/lessons", response_model=List[ISLLessonOut])
def list_lessons(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = db.scalars(select(ISLLesson).order_by(ISLLesson.order_index)).all()
    results = []
    for r in records:
        results.append(
            ISLLessonOut(
                id=r.id,
                title=r.title,
                category=r.category,
                order_index=r.order_index,
                description=r.description,
                sign_names=json.loads(r.sign_names or "[]"),
                quiz_data=json.loads(r.quiz_data or "[]"),
                created_at=r.created_at,
            )
        )
    return results


@router.post("/lessons/{lesson_id}/submit-quiz", status_code=status.HTTP_200_OK)
def submit_lesson_quiz(
    lesson_id: str,
    payload: QuizSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lesson = db.scalar(select(ISLLesson).where(ISLLesson.id == lesson_id))
    if not lesson:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lesson not found")

    progress_entry = LearningProgress(
        user_id=current_user.id,
        module=lesson.category,
        lesson=f"{lesson.title} - Quiz",
        score=payload.score,
    )
    db.add(progress_entry)
    db.commit()
    return {
        "message": "Quiz progress recorded successfully",
        "lesson": lesson.title,
        "score": payload.score,
        "passed": payload.score >= 60.0,
    }


# ---------------------------------------------------------------------------
# Learning Analytics
# ---------------------------------------------------------------------------

@router.get("/analytics", response_model=AnalyticsSummary)
def get_user_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Total dictionary signs
    total_signs = db.scalar(select(func.count()).select_from(ISLSign).where(ISLSign.is_active.is_(True))) or 0

    # User saved phrases
    total_phrases = (
        db.scalar(select(func.count()).select_from(PhrasebookEntry).where(PhrasebookEntry.user_id == current_user.id))
        or 0
    )

    # Progress records
    progress_records = (
        db.scalars(
            select(LearningProgress)
            .where(LearningProgress.user_id == current_user.id)
            .order_by(LearningProgress.completed_at.desc())
        ).all()
    )

    completed_lessons = len(progress_records)
    scores = [p.score for p in progress_records if p.score is not None]
    avg_score = float(sum(scores) / len(scores)) if scores else 0.0

    # Category breakdown
    cat_counts = {}
    for p in progress_records:
        cat_counts[p.module] = cat_counts.get(p.module, 0) + 1

    recent = []
    for p in progress_records[:6]:
        recent.append({
            "module": p.module,
            "lesson": p.lesson,
            "score": p.score,
            "date": p.completed_at.isoformat(),
        })

    # Simple streak calculation (mock 1-7 days based on activity count)
    streak_days = min(7, max(1, len(progress_records))) if progress_records else 0

    return AnalyticsSummary(
        total_signs=total_signs,
        completed_lessons=completed_lessons,
        total_saved_phrases=total_phrases,
        average_quiz_score=round(avg_score, 1),
        streak_days=streak_days,
        recent_activity=recent,
        category_progress=cat_counts,
    )
