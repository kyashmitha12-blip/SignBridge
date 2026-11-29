from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.dependencies import get_db
from app.database.database import Base
from app.main import app
from app.models.auth import PasswordResetToken
from app.routes import auth as auth_routes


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
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register(client: TestClient, email: str, password: str = "Password123!", name: str = "Test User"):
    response = client.post(
        "/auth/register",
        json={"email": email, "password": password, "full_name": name},
    )
    assert response.status_code == 201
    return response.json()


def login(client: TestClient, email: str, password: str = "Password123!") -> str:
    response = client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_startup_health_database_and_default_preferences(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

    db = TestingSessionLocal()
    try:
        assert db is not None
    finally:
        db.close()

    register(client, "default@example.com")
    preferences = client.get(
        "/users/me/preferences",
        headers=auth_headers(login(client, "default@example.com")),
    )
    assert preferences.status_code == 200
    assert preferences.json()["sign_language"] == "ISL"

    existing_asl = client.patch(
        "/users/me/preferences",
        headers=auth_headers(login(client, "default@example.com")),
        json={"sign_language": "ASL"},
    )
    assert existing_asl.status_code == 200
    assert existing_asl.json()["sign_language"] == "ASL"


def test_registration_duplicate_login_profile_and_invalid_login(client: TestClient):
    register(client, "auth@example.com")

    duplicate = client.post(
        "/auth/register",
        json={"email": "auth@example.com", "password": "Password123!", "full_name": "Duplicate"},
    )
    assert duplicate.status_code == 409

    token = login(client, "auth@example.com")
    profile = client.get("/users/me", headers=auth_headers(token))
    assert profile.status_code == 200
    assert profile.json()["email"] == "auth@example.com"

    invalid = client.post(
        "/auth/login",
        json={"email": "auth@example.com", "password": "WrongPassword123!"},
    )
    assert invalid.status_code == 401


def test_forgot_reset_expiration_and_single_use(client: TestClient, monkeypatch):
    register(client, "reset@example.com")
    captured = {}

    def capture_email(email: str, raw_token: str):
        captured["email"] = email
        captured["token"] = raw_token

    monkeypatch.setattr(auth_routes, "send_password_reset_email", capture_email)

    forgot = client.post(
        "/auth/forgot-password",
        json={"email": "reset@example.com"},
    )
    assert forgot.status_code == 200
    assert captured["email"] == "reset@example.com"

    reset = client.post(
        "/auth/reset-password",
        json={"token": captured["token"], "new_password": "NewPassword123!"},
    )
    assert reset.status_code == 200

    reused = client.post(
        "/auth/reset-password",
        json={"token": captured["token"], "new_password": "AnotherPassword123!"},
    )
    assert reused.status_code == 400

    old_login = client.post(
        "/auth/login",
        json={"email": "reset@example.com", "password": "Password123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/auth/login",
        json={"email": "reset@example.com", "password": "NewPassword123!"},
    )
    assert new_login.status_code == 200


def test_expired_reset_token_and_invalid_token_are_rejected(client: TestClient, monkeypatch):
    register(client, "expired@example.com")
    captured = {}

    monkeypatch.setattr(
        auth_routes,
        "send_password_reset_email",
        lambda email, raw_token: captured.update({"token": raw_token}),
    )

    response = client.post(
        "/auth/forgot-password",
        json={"email": "expired@example.com"},
    )
    assert response.status_code == 200

    db = TestingSessionLocal()
    try:
        record = db.query(PasswordResetToken).first()
        record.expires_at = record.expires_at - timedelta(hours=2)
        db.commit()
    finally:
        db.close()

    expired = client.post(
        "/auth/reset-password",
        json={"token": captured["token"], "new_password": "ExpiredPassword123!"},
    )
    assert expired.status_code == 400

    invalid = client.post(
        "/auth/reset-password",
        json={"token": "not-a-valid-reset-token", "new_password": "InvalidPassword123!"},
    )
    assert invalid.status_code == 400


def test_phrasebook_progress_and_history_are_user_owned(client: TestClient):
    register(client, "owner@example.com")
    register(client, "other@example.com")
    owner_token = login(client, "owner@example.com")
    other_token = login(client, "other@example.com")

    phrase = client.post(
        "/phrasebook",
        headers=auth_headers(owner_token),
        json={"phrase": "Hello", "notes": "Greeting"},
    )
    assert phrase.status_code == 201
    phrase_id = phrase.json()["id"]

    foreign_delete = client.delete(
        f"/phrasebook/{phrase_id}",
        headers=auth_headers(other_token),
    )
    assert foreign_delete.status_code == 404

    owner_delete = client.delete(
        f"/phrasebook/{phrase_id}",
        headers=auth_headers(owner_token),
    )
    assert owner_delete.status_code == 204

    owner_progress = client.post(
        "/progress",
        headers=auth_headers(owner_token),
        json={"module": "Basics", "lesson": "Greetings", "score": 95},
    )
    assert owner_progress.status_code == 201

    owner_progress_list = client.get("/progress", headers=auth_headers(owner_token))
    other_progress_list = client.get("/progress", headers=auth_headers(other_token))
    assert len(owner_progress_list.json()) == 1
    assert other_progress_list.json() == []

    owner_history = client.post(
        "/history",
        headers=auth_headers(owner_token),
        json={"input_text": "Hello", "output_type": "text"},
    )
    assert owner_history.status_code == 201

    owner_history_list = client.get("/history", headers=auth_headers(owner_token))
    other_history_list = client.get("/history", headers=auth_headers(other_token))
    assert len(owner_history_list.json()) == 1
    assert other_history_list.json() == []
