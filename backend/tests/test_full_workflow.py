import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.database import Base
from app.core.dependencies import get_db
from app.main import app
from app.database.init_db import seed_initial_data
from app.services.trainer_service import get_default_isl_seed_data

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
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_complete_end_to_end_user_journey(client):
    # 1. Unauthenticated request to protected route is rejected with 401
    unauth_resp = client.get("/users/me")
    assert unauth_resp.status_code == 401

    # 2. Register user
    reg_resp = client.post(
        "/auth/register",
        json={"email": "signer_journey@signbridge.com", "password": "SecurePassword123!", "full_name": "Aarav Sharma"},
    )
    assert reg_resp.status_code == 201
    user_data = reg_resp.json()
    assert user_data["email"] == "signer_journey@signbridge.com"
    assert user_data["full_name"] == "Aarav Sharma"

    # 3. Duplicate registration is rejected
    dup_resp = client.post(
        "/auth/register",
        json={"email": "signer_journey@signbridge.com", "password": "SecurePassword123!"},
    )
    assert dup_resp.status_code == 409

    # 4. Login to obtain access token
    login_resp = client.post(
        "/auth/login",
        json={"email": "signer_journey@signbridge.com", "password": "SecurePassword123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 5. Fetch profile and preferences
    me_resp = client.get("/users/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["full_name"] == "Aarav Sharma"

    prefs_resp = client.get("/users/me/preferences", headers=headers)
    assert prefs_resp.status_code == 200
    assert prefs_resp.json()["sign_language"] == "ISL"

    # Update theme to 'nature'
    patch_prefs = client.patch("/users/me/preferences", headers=headers, json={"theme": "nature"})
    assert patch_prefs.status_code == 200
    assert patch_prefs.json()["theme"] == "nature"

    # 6. Browse ISL Dictionary & search
    signs_resp = client.get("/isl/signs", headers=headers)
    assert signs_resp.status_code == 200
    signs = signs_resp.json()
    assert len(signs) >= 15

    search_resp = client.get("/isl/signs?search=namaste", headers=headers)
    assert search_resp.status_code == 200
    assert any(s["sign_name"] == "Namaste" for s in search_resp.json())

    # 7. Lessons and Quiz Submission
    lessons_resp = client.get("/isl/lessons", headers=headers)
    assert lessons_resp.status_code == 200
    lessons = lessons_resp.json()
    assert len(lessons) >= 3
    lesson_id = lessons[0]["id"]

    quiz_resp = client.post(
        f"/isl/lessons/{lesson_id}/submit-quiz",
        headers=headers,
        json={"score": 85.0, "total_questions": 3, "correct_count": 2},
    )
    assert quiz_resp.status_code == 200
    assert quiz_resp.json()["passed"] is True

    # 8. Record Phrasebook & Translation History entries
    phrase_resp = client.post(
        "/phrasebook",
        headers=headers,
        json={"phrase": "Where is the railway station?", "sign_language": "ISL", "notes": "Travel phrase"},
    )
    assert phrase_resp.status_code == 201

    history_resp = client.post(
        "/history",
        headers=headers,
        json={"input_text": "Emergency! Need immediate help.", "output_type": "emergency_alert"},
    )
    assert history_resp.status_code == 201

    # 9. Verify User Analytics Updates
    analytics_resp = client.get("/isl/analytics", headers=headers)
    assert analytics_resp.status_code == 200
    analytics = analytics_resp.json()
    assert analytics["completed_lessons"] >= 1
    assert analytics["total_saved_phrases"] >= 1
    assert analytics["average_quiz_score"] == 85.0

    # 10. Landmark Recording & Classification
    seed = get_default_isl_seed_data()
    sample_pts = seed[0]["landmarks"]

    record_resp = client.post(
        "/trainer/dataset/samples",
        headers=headers,
        json={"sign_label": "Namaste", "landmarks": sample_pts, "handedness": "Right", "source": "webcam"},
    )
    assert record_resp.status_code == 201

    classify_resp = client.post(
        "/trainer/classify",
        headers=headers,
        json={"landmarks": sample_pts, "handedness": "Right"},
    )
    assert classify_resp.status_code == 200
    assert "predicted_sign" in classify_resp.json()

    # 11. Logout
    logout_resp = client.post("/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
