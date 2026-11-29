from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field


class ISLSignBase(BaseModel):
    sign_name: str = Field(..., max_length=100)
    english_translation: str = Field(..., max_length=200)
    category: str = Field(default="general", max_length=50)
    description: str
    video_url: Optional[str] = None
    animation_key: Optional[str] = None
    landmark_profile: Optional[str] = None
    difficulty: str = Field(default="Beginner", max_length=20)
    is_active: bool = True


class ISLSignCreate(ISLSignBase):
    pass


class ISLSignUpdate(BaseModel):
    sign_name: Optional[str] = None
    english_translation: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    video_url: Optional[str] = None
    animation_key: Optional[str] = None
    landmark_profile: Optional[str] = None
    difficulty: Optional[str] = None
    is_active: Optional[bool] = None


class ISLSignOut(ISLSignBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


class QuizQuestion(BaseModel):
    id: str
    question: str
    options: List[str]
    correct_index: int
    explanation: Optional[str] = None


class ISLLessonBase(BaseModel):
    title: str = Field(..., max_length=200)
    category: str = Field(default="Basics", max_length=50)
    order_index: int = 0
    description: str
    sign_names: List[str] = []
    quiz_data: List[QuizQuestion] = []


class ISLLessonCreate(ISLLessonBase):
    pass


class ISLLessonOut(ISLLessonBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


class QuizSubmitRequest(BaseModel):
    score: float = Field(..., ge=0.0, le=100.0)
    total_questions: int
    correct_count: int


class DatasetSampleCreate(BaseModel):
    sign_label: str = Field(..., max_length=100)
    landmarks: List[List[float]] = Field(..., description="21 3D landmarks [[x,y,z], ...]")
    handedness: str = Field(default="Right", max_length=20)
    source: str = Field(default="webcam", max_length=50)


class DatasetSampleOut(BaseModel):
    id: str
    sign_label: str
    handedness: str
    source: str
    captured_at: datetime

    class Config:
        from_attributes = True


class TrainModelRequest(BaseModel):
    model_name: str = Field(default="ISL-Classifier-v1", max_length=100)
    algorithm: str = Field(default="RandomForest", description="RandomForest, KNN, or MLP")
    min_samples_per_class: int = Field(default=3, ge=1)


class TrainModelResponse(BaseModel):
    model_id: str
    model_name: str
    algorithm: str
    sample_count: int
    classes: List[str]
    accuracy: float
    report: Any


class ClassifyLandmarksRequest(BaseModel):
    landmarks: List[List[float]] = Field(..., description="21 landmarks with x,y,z")
    handedness: str = Field(default="Right")


class ClassifyLandmarksResponse(BaseModel):
    predicted_sign: str
    confidence: float
    top_predictions: List[dict]
    is_confident: bool


class AnalyticsSummary(BaseModel):
    total_signs: int
    completed_lessons: int
    total_saved_phrases: int
    average_quiz_score: float
    streak_days: int
    recent_activity: List[dict]
    category_progress: dict
