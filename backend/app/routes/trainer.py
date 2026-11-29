import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.isl import DatasetSample, TrainedModel
from app.schemas.isl import (
    DatasetSampleCreate,
    DatasetSampleOut,
    TrainModelRequest,
    TrainModelResponse,
    ClassifyLandmarksRequest,
    ClassifyLandmarksResponse,
)
from app.services.trainer_service import (
    classify_live_landmarks,
    get_default_isl_seed_data,
    train_classifier,
)

router = APIRouter(prefix="/trainer", tags=["trainer"])


@router.get("/dataset/samples", response_model=List[DatasetSampleOut])
def list_dataset_samples(
    sign_label: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(DatasetSample)
    if sign_label:
        query = query.where(DatasetSample.sign_label == sign_label)
    records = db.scalars(query.order_by(DatasetSample.captured_at.desc()).limit(100)).all()
    return records


@router.post("/dataset/samples", response_model=DatasetSampleOut, status_code=status.HTTP_201_CREATED)
def record_sample(
    payload: DatasetSampleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if len(payload.landmarks) != 21:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Landmark sample must have exactly 21 hand keypoints.",
        )
    sample = DatasetSample(
        user_id=current_user.id,
        sign_label=payload.sign_label,
        landmarks_json=json.dumps(payload.landmarks),
        handedness=payload.handedness,
        source=payload.source,
    )
    db.add(sample)
    db.commit()
    db.refresh(sample)
    return sample


@router.delete("/dataset/samples/{sample_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sample(
    sample_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sample = db.scalar(select(DatasetSample).where(DatasetSample.id == sample_id))
    if not sample:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sample not found")
    db.delete(sample)
    db.commit()


@router.post("/dataset/seed", status_code=status.HTTP_200_OK)
def seed_canonical_isl_dataset(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Seed synthetic canonical landmark variations into database to kickstart training."""
    count = db.scalar(select(func.count()).select_from(DatasetSample)) or 0
    if count > 20:
        return {"message": "Dataset already contains samples.", "count": count}

    seed_items = get_default_isl_seed_data()
    added = 0
    for item in seed_items:
        db.add(
            DatasetSample(
                user_id=current_user.id,
                sign_label=item["label"],
                landmarks_json=json.dumps(item["landmarks"]),
                handedness="Right",
                source="isl_canonical_seed",
            )
        )
        added += 1
    db.commit()
    return {"message": f"Successfully seeded {added} canonical ISL landmark samples.", "total": added + count}


@router.post("/train", response_model=TrainModelResponse)
def trigger_training(
    payload: TrainModelRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    samples_in_db = db.scalars(select(DatasetSample)).all()
    training_data = []
    for s in samples_in_db:
        try:
            pts = json.loads(s.landmarks_json)
            training_data.append({"label": s.sign_label, "landmarks": pts})
        except Exception:
            continue

    # Fallback to seed data if not enough user samples
    if len(training_data) < 10:
        seed = get_default_isl_seed_data()
        training_data.extend(seed)

    try:
        metrics = train_classifier(training_data, algorithm=payload.algorithm)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    trained = TrainedModel(
        model_name=payload.model_name,
        algorithm=payload.algorithm,
        sample_count=metrics["sample_count"],
        classes_json=json.dumps(metrics["classes"]),
        accuracy=metrics["accuracy"],
        report_json=json.dumps(metrics["report"]),
        is_active=True,
    )
    db.add(trained)
    db.commit()
    db.refresh(trained)

    return TrainModelResponse(
        model_id=trained.id,
        model_name=trained.model_name,
        algorithm=trained.algorithm,
        sample_count=trained.sample_count,
        classes=metrics["classes"],
        accuracy=round(metrics["accuracy"], 3),
        report=metrics["report"],
    )


@router.post("/classify", response_model=ClassifyLandmarksResponse)
def classify_landmarks(
    payload: ClassifyLandmarksRequest,
    current_user: User = Depends(get_current_user),
):
    """Classify 21 hand landmarks captured from webcam in real-time."""
    if len(payload.landmarks) != 21:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Must provide exactly 21 landmarks.",
        )
    result = classify_live_landmarks(payload.landmarks)
    return ClassifyLandmarksResponse(**result)
