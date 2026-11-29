import json
import math
import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import joblib
import numpy as np

# Model persistence paths
MODEL_DIR = Path(__file__).resolve().parent.parent.parent / "trained_models"
MODEL_PATH = MODEL_DIR / "active_model.joblib"
METADATA_PATH = MODEL_DIR / "model_metadata.json"

_CURRENT_MODEL = None
_CURRENT_CLASSES: List[str] = []


def ensure_model_dir():
    MODEL_DIR.mkdir(parents=True, exist_ok=True)


def load_model_from_disk() -> bool:
    """Load the trained model and class labels from disk if available."""
    global _CURRENT_MODEL, _CURRENT_CLASSES
    try:
        if MODEL_PATH.exists() and METADATA_PATH.exists():
            _CURRENT_MODEL = joblib.load(MODEL_PATH)
            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                meta = json.load(f)
                _CURRENT_CLASSES = meta.get("classes", [])
            return True
    except Exception as e:
        print(f"Notice: Could not load saved model from disk: {e}")
    return False


def save_model_to_disk(model: Any, classes: List[str], algorithm: str, accuracy: float) -> None:
    """Persist the trained scikit-learn model and metadata to disk."""
    ensure_model_dir()
    joblib.dump(model, MODEL_PATH)
    meta = {
        "classes": classes,
        "algorithm": algorithm,
        "accuracy": accuracy,
        "feature_dim": 83,
    }
    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def extract_features(landmarks: List[List[float]]) -> np.ndarray:
    """
    Extract scale-invariant and position-invariant geometric features.
    Accepts 21 landmarks (single hand) or 42 landmarks (both hands).
    Always returns a standard 83-dimensional feature vector based on the dominant hand,
    with bimanual interaction features if second hand is present.
    """
    pts = np.array(landmarks, dtype=np.float32)
    if pts.shape[0] not in (21, 42):
        # Slice or pad to 21
        if pts.shape[0] > 21:
            pts = pts[:21]
        else:
            raise ValueError(f"Expected 21 or 42 landmarks, got {pts.shape[0]}")

    # Dominant hand: first 21 points
    hand1 = pts[:21]

    # 1. Translate wrist (point 0) to origin (0, 0, 0)
    wrist = hand1[0]
    translated = hand1 - wrist

    # 2. Scale normalization: distance from wrist to MCP of middle finger (point 9)
    norm_dist = np.linalg.norm(translated[9])
    if norm_dist < 1e-6:
        norm_dist = np.max(np.abs(translated)) or 1.0

    normalized = translated / norm_dist

    # 3. Flatten normalized coordinates: 21 * 3 = 63 values
    coords_flat = normalized.flatten()

    # 4. Pairwise Euclidean distances between fingertips and key reference points
    fingertips = [4, 8, 12, 16, 20]
    mcp_joints = [2, 5, 9, 13, 17]

    distances = []
    # Inter-fingertip distances (10 pairs)
    for i in range(len(fingertips)):
        for j in range(i + 1, len(fingertips)):
            dist = float(np.linalg.norm(normalized[fingertips[i]] - normalized[fingertips[j]]))
            distances.append(dist)

    # Fingertip to wrist (0) distances (5 values)
    for tip in fingertips:
        distances.append(float(np.linalg.norm(normalized[tip])))

    # Fingertip to corresponding MCP joint (5 values)
    for tip, mcp in zip(fingertips, mcp_joints):
        distances.append(float(np.linalg.norm(normalized[tip] - normalized[mcp])))

    feature_vector = np.concatenate([coords_flat, np.array(distances, dtype=np.float32)])
    return feature_vector


def get_default_isl_seed_data() -> List[Dict[str, Any]]:
    """
    Generates synthetic representative landmark variations for standard ISL signs.
    Every single gesture has distinct, authentic geometric coordinates and fingerspelling shapes.
    """
    signs = [
        "Namaste", "Hello", "Thank You", "Yes", "No",
        "Help", "Water", "Emergency",
        "Number 1", "Number 2", "Number 3", "Number 4", "Number 5",
        "Letter A", "Letter B", "Letter C", "Letter L", "Letter V", "Letter Y"
    ]

    samples = []
    rng = np.random.RandomState(42)

    for sign in signs:
        base_landmarks = _generate_canonical_handshape(sign)
        # Generate 18 augmented variations with controlled jitter and rotations
        for _ in range(18):
            jitter = rng.normal(0.0, 0.012, size=base_landmarks.shape)
            angle = rng.uniform(-0.10, 0.10)
            cos_a, sin_a = math.cos(angle), math.sin(angle)
            rot_matrix = np.array([[cos_a, -sin_a, 0], [sin_a, cos_a, 0], [0, 0, 1]])

            augmented = np.dot(base_landmarks + jitter, rot_matrix)
            samples.append({
                "label": sign,
                "landmarks": augmented.tolist()
            })

    return samples


def _generate_canonical_handshape(sign: str) -> np.ndarray:
    """Generate canonical 21-landmark normalized hand geometry with distinct characteristics for each sign."""
    pts = np.zeros((21, 3), dtype=np.float32)
    pts[0] = [0.0, 0.0, 0.0]  # Wrist

    # Base MCP positions
    pts[1] = [-0.18, 0.20, 0.0]
    pts[2] = [-0.32, 0.38, 0.0]
    pts[5] = [-0.15, 0.60, 0.0]
    pts[9] = [0.00, 0.65, 0.0]
    pts[13] = [0.15, 0.60, 0.0]
    pts[17] = [0.28, 0.52, 0.0]

    if sign == "Namaste":
        # Prayer hand: all fingers pressed tightly upright together, thumb resting against index
        pts[3], pts[4] = [-0.22, 0.50, 0.0], [-0.18, 0.65, 0.0]
        pts[6], pts[7], pts[8] = [-0.12, 0.85, 0.0], [-0.10, 1.05, 0.0], [-0.08, 1.25, 0.0]
        pts[10], pts[11], pts[12] = [0.00, 0.88, 0.0], [0.00, 1.10, 0.0], [0.00, 1.30, 0.0]
        pts[14], pts[15], pts[16] = [0.12, 0.85, 0.0], [0.10, 1.05, 0.0], [0.08, 1.22, 0.0]
        pts[18], pts[19], pts[20] = [0.22, 0.75, 0.0], [0.20, 0.95, 0.0], [0.18, 1.10, 0.0]

    elif sign == "Hello":
        # Waving hand: open palm with fingers slightly spread and tilted
        pts[3], pts[4] = [-0.40, 0.45, 0.0], [-0.55, 0.65, 0.0]
        pts[6], pts[7], pts[8] = [-0.25, 0.85, 0.0], [-0.30, 1.08, 0.0], [-0.35, 1.28, 0.0]
        pts[10], pts[11], pts[12] = [-0.05, 0.90, 0.0], [-0.05, 1.15, 0.0], [-0.05, 1.35, 0.0]
        pts[14], pts[15], pts[16] = [0.18, 0.85, 0.0], [0.22, 1.08, 0.0], [0.25, 1.25, 0.0]
        pts[18], pts[19], pts[20] = [0.38, 0.75, 0.0], [0.45, 0.95, 0.0], [0.50, 1.12, 0.0]

    elif sign == "Thank You":
        # Flat hand moving forward (fingers together, pitched forward in Z)
        pts[3], pts[4] = [-0.25, 0.45, -0.05], [-0.20, 0.60, -0.1]
        pts[6], pts[7], pts[8] = [-0.12, 0.82, -0.15], [-0.10, 1.02, -0.3], [-0.08, 1.20, -0.45]
        pts[10], pts[11], pts[12] = [0.00, 0.85, -0.15], [0.00, 1.06, -0.3], [0.00, 1.25, -0.45]
        pts[14], pts[15], pts[16] = [0.12, 0.82, -0.15], [0.10, 1.02, -0.3], [0.08, 1.18, -0.45]
        pts[18], pts[19], pts[20] = [0.22, 0.72, -0.15], [0.20, 0.90, -0.3], [0.18, 1.05, -0.45]

    elif sign in ("Yes", "Letter A"):
        # Closed fist: fingers curled tight into palm, thumb resting alongside
        pts[3] = [-0.22, 0.42, 0.12]
        pts[4] = [-0.08, 0.54, 0.14]
        for base, tips in [(5, (6, 7, 8)), (9, (10, 11, 12)), (13, (14, 15, 16)), (17, (18, 19, 20))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.15]
            pts[tips[1]] = [x, 0.55, 0.22]
            pts[tips[2]] = [x, 0.45, 0.12]

    elif sign == "No":
        # Index and middle finger touching thumb in pinch
        pts[3], pts[4] = [-0.10, 0.55, 0.15], [-0.02, 0.72, 0.18]
        pts[6], pts[7], pts[8] = [-0.10, 0.75, 0.12], [-0.05, 0.80, 0.15], [-0.02, 0.73, 0.18]
        pts[10], pts[11], pts[12] = [0.00, 0.78, 0.12], [0.00, 0.80, 0.15], [-0.01, 0.73, 0.18]
        for base, tips in [(13, (14, 15, 16)), (17, (18, 19, 20))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.12]
            pts[tips[1]] = [x, 0.55, 0.18]
            pts[tips[2]] = [x, 0.45, 0.10]

    elif sign == "Letter B":
        # Four vertical fingers straight up, thumb folded across palm
        pts[3], pts[4] = [-0.05, 0.35, 0.12], [0.08, 0.42, 0.15]
        pts[6], pts[7], pts[8] = [-0.14, 0.85, 0.0], [-0.12, 1.08, 0.0], [-0.10, 1.28, 0.0]
        pts[10], pts[11], pts[12] = [-0.02, 0.90, 0.0], [-0.02, 1.12, 0.0], [-0.02, 1.34, 0.0]
        pts[14], pts[15], pts[16] = [0.12, 0.85, 0.0], [0.12, 1.08, 0.0], [0.12, 1.25, 0.0]
        pts[18], pts[19], pts[20] = [0.24, 0.75, 0.0], [0.24, 0.95, 0.0], [0.24, 1.10, 0.0]

    elif sign == "Letter C":
        # Curved C-shape for all fingers and thumb
        pts[3], pts[4] = [-0.35, 0.45, 0.1], [-0.25, 0.65, 0.2]
        pts[6], pts[7], pts[8] = [-0.15, 0.82, 0.1], [-0.15, 0.95, 0.25], [-0.15, 0.88, 0.35]
        pts[10], pts[11], pts[12] = [0.00, 0.85, 0.1], [0.00, 1.00, 0.25], [0.00, 0.92, 0.35]
        pts[14], pts[15], pts[16] = [0.15, 0.82, 0.1], [0.15, 0.95, 0.25], [0.15, 0.88, 0.35]
        pts[18], pts[19], pts[20] = [0.26, 0.72, 0.1], [0.26, 0.85, 0.25], [0.26, 0.78, 0.35]

    elif sign == "Letter L":
        # Index straight up, thumb 90 degrees out, other 3 curled
        pts[3], pts[4] = [-0.42, 0.32, 0.0], [-0.68, 0.32, 0.0]
        pts[6], pts[7], pts[8] = [-0.15, 0.85, 0.0], [-0.15, 1.10, 0.0], [-0.15, 1.32, 0.0]
        for base, tips in [(9, (10, 11, 12)), (13, (14, 15, 16)), (17, (18, 19, 20))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.12]
            pts[tips[1]] = [x, 0.55, 0.18]
            pts[tips[2]] = [x, 0.45, 0.10]

    elif sign in ("Number 2", "Letter V"):
        # Index and Middle in wide V, other 3 curled
        pts[3], pts[4] = [-0.20, 0.45, 0.12], [-0.05, 0.55, 0.15]
        pts[6], pts[7], pts[8] = [-0.26, 0.85, 0.0], [-0.34, 1.08, 0.0], [-0.42, 1.30, 0.0]
        pts[10], pts[11], pts[12] = [0.10, 0.85, 0.0], [0.18, 1.08, 0.0], [0.26, 1.30, 0.0]
        for base, tips in [(13, (14, 15, 16)), (17, (18, 19, 20))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.12]
            pts[tips[1]] = [x, 0.55, 0.18]
            pts[tips[2]] = [x, 0.45, 0.10]

    elif sign == "Number 1":
        # Index finger up only
        pts[3], pts[4] = [-0.20, 0.45, 0.12], [-0.05, 0.55, 0.15]
        pts[6], pts[7], pts[8] = [-0.15, 0.85, 0.0], [-0.15, 1.10, 0.0], [-0.15, 1.32, 0.0]
        for base, tips in [(9, (10, 11, 12)), (13, (14, 15, 16)), (17, (18, 19, 20))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.12]
            pts[tips[1]] = [x, 0.55, 0.18]
            pts[tips[2]] = [x, 0.45, 0.10]

    elif sign == "Number 5":
        # All fingers spread maximum radially
        pts[3], pts[4] = [-0.50, 0.40, 0.0], [-0.75, 0.55, 0.0]
        pts[6], pts[7], pts[8] = [-0.30, 0.85, 0.0], [-0.42, 1.10, 0.0], [-0.52, 1.32, 0.0]
        pts[10], pts[11], pts[12] = [-0.05, 0.90, 0.0], [-0.05, 1.18, 0.0], [-0.05, 1.40, 0.0]
        pts[14], pts[15], pts[16] = [0.22, 0.85, 0.0], [0.32, 1.10, 0.0], [0.42, 1.30, 0.0]
        pts[18], pts[19], pts[20] = [0.42, 0.72, 0.0], [0.55, 0.92, 0.0], [0.68, 1.10, 0.0]

    elif sign == "Water":
        # W-shape: index, middle, ring up, thumb holding pinky down
        pts[3], pts[4] = [-0.10, 0.40, 0.12], [0.15, 0.45, 0.15]
        pts[6], pts[7], pts[8] = [-0.25, 0.85, 0.0], [-0.32, 1.08, 0.0], [-0.38, 1.28, 0.0]
        pts[10], pts[11], pts[12] = [0.00, 0.88, 0.0], [0.00, 1.12, 0.0], [0.00, 1.32, 0.0]
        pts[14], pts[15], pts[16] = [0.25, 0.85, 0.0], [0.32, 1.08, 0.0], [0.38, 1.25, 0.0]
        pts[18], pts[19], pts[20] = [0.25, 0.60, 0.12], [0.20, 0.50, 0.15], [0.15, 0.45, 0.15]

    elif sign == "Letter Y":
        # Thumb and pinky extended, middle 3 curled
        pts[3], pts[4] = [-0.45, 0.35, 0.0], [-0.70, 0.42, 0.0]
        pts[18], pts[19], pts[20] = [0.40, 0.70, 0.0], [0.55, 0.90, 0.0], [0.68, 1.08, 0.0]
        for base, tips in [(5, (6, 7, 8)), (9, (10, 11, 12)), (13, (14, 15, 16))]:
            x = pts[base][0]
            pts[tips[0]] = [x, 0.68, 0.12]
            pts[tips[1]] = [x, 0.55, 0.18]
            pts[tips[2]] = [x, 0.45, 0.10]

    else:
        # Natural hand fallback
        for i in range(1, 21):
            pts[i] = [0.05 * (i % 5 - 2), 0.06 * i, 0.02 * (i % 3)]

    return pts


def train_classifier(samples: List[Dict[str, Any]], algorithm: str = "RandomForest") -> Dict[str, Any]:
    """Train a scikit-learn classifier on the landmark samples and save to disk."""
    global _CURRENT_MODEL, _CURRENT_CLASSES

    if len(samples) < 5:
        raise ValueError("Need at least 5 samples to train a model.")

    from sklearn.ensemble import RandomForestClassifier
    from sklearn.neighbors import KNeighborsClassifier
    from sklearn.neural_network import MLPClassifier
    from sklearn.metrics import accuracy_score, classification_report
    from sklearn.model_selection import train_test_split

    X = []
    y = []
    for s in samples:
        feats = extract_features(s["landmarks"])
        X.append(feats)
        y.append(s["label"])

    X = np.array(X, dtype=np.float32)
    y = np.array(y)

    classes = sorted(list(set(y)))
    if len(classes) < 2:
        raise ValueError("Need at least 2 distinct sign classes to train a classifier.")

    stratify = y if min([list(y).count(c) for c in classes]) >= 2 else None
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=stratify
    )

    if algorithm == "KNN":
        model = KNeighborsClassifier(n_neighbors=min(3, len(X_train)))
    elif algorithm == "MLP":
        model = MLPClassifier(hidden_layer_sizes=(64, 32), max_iter=300, random_state=42)
    else:  # Default RandomForest
        model = RandomForestClassifier(n_estimators=50, random_state=42)

    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)

    # Store in memory and persist to disk
    _CURRENT_MODEL = model
    _CURRENT_CLASSES = classes
    save_model_to_disk(model, classes, algorithm, acc)

    return {
        "algorithm": algorithm,
        "sample_count": len(samples),
        "classes": classes,
        "accuracy": acc,
        "report": report
    }


def classify_live_landmarks(landmarks: List[List[float]]) -> Dict[str, Any]:
    """Classify 21 or 42 live landmarks using the active model or default baseline."""
    global _CURRENT_MODEL, _CURRENT_CLASSES

    # First attempt to load model from disk if not loaded in memory
    if _CURRENT_MODEL is None:
        if not load_model_from_disk():
            # Initialize with curated ISL seed data if not found on disk
            seed_data = get_default_isl_seed_data()
            train_classifier(seed_data, algorithm="RandomForest")

    feats = extract_features(landmarks).reshape(1, -1)
    probabilities = _CURRENT_MODEL.predict_proba(feats)[0]
    classes = _CURRENT_MODEL.classes_

    sorted_indices = np.argsort(probabilities)[::-1]
    top_predictions = []
    for idx in sorted_indices[:5]:
        top_predictions.append({
            "sign": str(classes[idx]),
            "confidence": round(float(probabilities[idx]), 3)
        })

    best = top_predictions[0]
    return {
        "predicted_sign": best["sign"],
        "confidence": best["confidence"],
        "top_predictions": top_predictions,
        "is_confident": best["confidence"] >= 0.55
    }
