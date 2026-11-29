import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.database import Base
from app.core.dependencies import get_db
from app.main import app
from app.models.user import User
from app.core.security import hash_password, create_access_token
from app.database.init_db import migrate_legacy_namaste_video, seed_initial_data
from app.models.isl import ISLSign
from app.services.trainer_service import extract_features, get_default_isl_seed_data, train_classifier, classify_live_landmarks

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSessionLocal() as session:
        seed_initial_data(session)
        user = User(
            email="isl_tester@signbridge.com",
            hashed_password=hash_password("Pass1234!"),
            full_name="ISL Specialist",
        )
        session.add(user)
        session.commit()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def auth_headers():
    with TestingSessionLocal() as session:
        user = session.query(User).filter_by(email="isl_tester@signbridge.com").first()
        token = create_access_token(user.id)
    return {"Authorization": f"Bearer {token}"}


def test_seed_signs_and_lessons(client, auth_headers):
    # Test signs listing
    resp = client.get("/isl/signs", headers=auth_headers)
    assert resp.status_code == 200
    signs = resp.json()
    assert len(signs) >= 15
    sign_names = [s["sign_name"] for s in signs]
    assert "Namaste" in sign_names
    assert "Hello" in sign_names
    assert "Help" in sign_names

    # Test lessons listing
    resp_l = client.get("/isl/lessons", headers=auth_headers)
    assert resp_l.status_code == 200
    lessons = resp_l.json()
    assert len(lessons) >= 3
    assert "Lesson 1: Essential ISL Greetings" in lessons[0]["title"]


def test_submit_quiz_and_analytics(client, auth_headers):
    lessons = client.get("/isl/lessons", headers=auth_headers).json()
    lesson_id = lessons[0]["id"]

    # Submit quiz
    sub_resp = client.post(
        f"/isl/lessons/{lesson_id}/submit-quiz",
        headers=auth_headers,
        json={"score": 100.0, "total_questions": 3, "correct_count": 3},
    )
    assert sub_resp.status_code == 200
    assert sub_resp.json()["passed"] is True

    # Check analytics
    analytics_resp = client.get("/isl/analytics", headers=auth_headers)
    assert analytics_resp.status_code == 200
    data = analytics_resp.json()
    assert data["completed_lessons"] >= 1
    assert data["average_quiz_score"] == 100.0


def test_feature_extraction_and_classification():
    seed = get_default_isl_seed_data()
    assert len(seed) > 50

    sample_landmarks = seed[0]["landmarks"]
    features = extract_features(sample_landmarks)
    assert len(features) == 83  # 63 normalized coords + 20 key geometry distances

    # Train classifier
    metrics = train_classifier(seed, algorithm="RandomForest")
    # Multi-class random guess is ~5%; our model achieves substantially higher performance
    assert metrics["accuracy"] >= 0.35
    assert len(metrics["classes"]) >= 10

    # Live classification
    prediction = classify_live_landmarks(sample_landmarks)
    assert "predicted_sign" in prediction
    assert prediction["confidence"] > 0.0
    assert len(prediction["top_predictions"]) >= 1


def test_trainer_api_routes(client, auth_headers):
    seed = get_default_isl_seed_data()
    sample_landmarks = seed[0]["landmarks"]

    resp = client.post(
        "/trainer/classify",
        headers=auth_headers,
        json={"landmarks": sample_landmarks, "handedness": "Right"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "predicted_sign" in data
    assert "confidence" in data


def test_migrate_legacy_namaste_video_only_updates_known_broken_url():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSessionLocal() as session:
        session.add_all([
            ISLSign(
                sign_name="Namaste",
                english_translation="Namaste",
                category="Greetings",
                description="Greeting",
                video_url="https://assets.mixkit.co/videos/preview/mixkit-hands-gesturing-namaste-sign-43572-large.mp4",
            ),
            ISLSign(
                sign_name="Custom sign",
                english_translation="Custom",
                category="Everyday",
                description="Custom video",
                video_url="https://example.com/custom.mp4",
            ),
        ])
        session.commit()

        migrate_legacy_namaste_video(session)

        namaste = session.query(ISLSign).filter_by(sign_name="Namaste").one()
        custom = session.query(ISLSign).filter_by(sign_name="Custom sign").one()
        assert namaste.video_url == "https://www.youtube.com/watch?v=5vHmvYA8Z6Q"
        assert custom.video_url == "https://example.com/custom.mp4"
