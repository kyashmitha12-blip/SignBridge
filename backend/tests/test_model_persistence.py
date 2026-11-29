import os
import shutil
import pytest
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.database import Base
from app.models.isl import DatasetSample, TrainedModel
from app.services.trainer_service import (
    MODEL_DIR,
    MODEL_PATH,
    METADATA_PATH,
    _generate_canonical_handshape,
    classify_live_landmarks,
    extract_features,
    get_default_isl_seed_data,
    load_model_from_disk,
    train_classifier,
)

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def setup_test_env():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def test_model_persistence_and_backend_restart():
    """Verify that training saves to disk and a simulated server restart loads the model without retraining."""
    seed_data = get_default_isl_seed_data()
    result = train_classifier(seed_data[:40], algorithm="RandomForest")
    assert result["sample_count"] == 40
    assert MODEL_PATH.exists()
    assert METADATA_PATH.exists()

    # Simulate server shutdown: wipe in-memory globals
    import app.services.trainer_service as ts
    ts._CURRENT_MODEL = None
    ts._CURRENT_CLASSES = []

    # Verify memory is wiped
    assert ts._CURRENT_MODEL is None
    assert len(ts._CURRENT_CLASSES) == 0

    # Simulate server boot: call load_model_from_disk
    loaded = load_model_from_disk()
    assert loaded is True
    assert ts._CURRENT_MODEL is not None
    assert len(ts._CURRENT_CLASSES) > 0

    # Test classification using the restored model
    sample_pts = seed_data[0]["landmarks"]
    prediction = classify_live_landmarks(sample_pts)
    assert "predicted_sign" in prediction
    assert prediction["confidence"] > 0.0


def test_dataset_sample_database_persistence():
    """Verify storing, querying, and deleting landmark dataset samples in the database."""
    session = TestingSessionLocal()
    pts = [[float(i), float(i * 2), float(i * 3)] for i in range(21)]

    sample = DatasetSample(
        sign_label="TestSign",
        landmarks_json=str(pts),
        handedness="Right",
        source="test_script",
    )
    session.add(sample)
    session.commit()
    session.refresh(sample)

    assert sample.id is not None
    sample_id = sample.id

    # Query back
    retrieved = session.get(DatasetSample, sample_id)
    assert retrieved is not None
    assert retrieved.sign_label == "TestSign"

    # Delete
    session.delete(retrieved)
    session.commit()
    assert session.get(DatasetSample, sample_id) is None
    session.close()


def test_bimanual_and_single_hand_landmarks():
    """Verify extract_features supports both 21 (single hand) and 42 (both hands) landmarks."""
    single_hand = [[0.1, 0.2, 0.3]] * 21
    feats21 = extract_features(single_hand)
    assert len(feats21) == 83

    both_hands = [[0.1, 0.2, 0.3]] * 42
    feats42 = extract_features(both_hands)
    assert len(feats42) == 83
