"""SignBridge XR — Backend API with ISL Recognition & Learning."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database.init_db import init_db
from app.routes import auth, history, phrasebook, progress, users, isl, trainer
from app.services.trainer_service import load_model_from_disk

logging.basicConfig(
    level=logging.DEBUG if settings.DEV_MODE else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger("signbridge")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initialising database tables & seeding canonical ISL curriculum …")
    init_db()
    loaded = load_model_from_disk()
    logger.info("Persistent ISL Model loaded from disk: %s. DEV_MODE=%s", loaded, settings.DEV_MODE)
    yield


app = FastAPI(
    title="SignBridge XR API",
    description="Indian Sign Language (ISL) communication, real-time recognition, and learning platform.",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in settings.CORS_ORIGINS.split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Core & Feature Routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(progress.router)
app.include_router(phrasebook.router)
app.include_router(history.router)
app.include_router(isl.router)
app.include_router(trainer.router)


@app.get("/health", tags=["health"])
def health_check() -> dict:
    return {"status": "ok", "version": "2.0.0", "sign_language": "ISL"}
