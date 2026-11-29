# SignBridge XR — Indian Sign Language (ISL) Platform

SignBridge XR is an assistive communication and Indian Sign Language (ISL) learning platform designed for Deaf individuals, hard-of-hearing signers, educators, and hearing communication partners.

---

## 🚀 Key Modules & Capabilities

1. **Live Sign Translator (`/translator`)**
   - Real-time webcam tracking using MediaPipe Hands (21 3D landmarks per hand).
   - Dual-hand (bimanual) detection with separate dominant/non-dominant skeleton overlays.
   - Scale- and position-invariant 83-dimensional feature extraction.
   - Real-time gesture prediction with confidence metrics and transcript accumulation.

2. **Text to ISL Video Player (`/text-to-sign`)**
   - Text sequence parser that decomposes phrases into matching ISL signs.
   - Searchable ISL sign library categorized into Greetings, Emergency, Everyday, Alphabet, and Numbers.
   - Speed control (0.5x, 0.75x, 1x, 1.25x) and letter-by-letter manual fingerspelling fallback.
   - Automatic fallback to verified manual sign diagrams when network-restricted or offline.

3. **Speech & Communication Studio (`/communication`)**
   - Two-way bridge between Deaf and hearing users.
   - Text-to-Speech (TTS) via Web Speech API with voice model and speech rate selection.
   - Speech-to-Text (STT) microphone dictation capturing spoken words into the transcript.
   - Quick-access pre-recorded everyday phrases.

4. **Emergency Communication Phraseboard (`/emergency`)**
   - High-contrast, rapid-access emergency tiles: Medical (Ambulance 108, Chest Pain, Breathing), Police (112, Danger), Fire (101), Immediate Needs.
   - One-tap audio broadcast to alert bystanders and first responders.
   - One-tap visual SOS beacon and full-screen responder cards.

5. **Interactive Curriculum & Quizzes (`/learn`)**
   - Structured lessons covering ISL Greetings, Emergency Signs, and Manual Alphabet/Numbers.
   - Flashcards with anatomical handshape descriptions and practice tips.
   - Multiple-choice quizzes with instant answer feedback, explanations, and backend score recording.

6. **XR 3D Learning Studio (`/xr-studio`)**
   - Interactive Three.js WebGL 3D hand model with articulated finger joints (MCP, PIP, DIP).
   - 360-degree orbit rotation, pitch tilt, and zoom controls.
   - Joint inspection mode with anatomical markers.
   - Transparently distinguishes between `Validated Manual Signs` and `Kinematic Single-Hand Approximations`.

7. **ISL Dataset Collector & Model Training Studio (`/trainer`)**
   - Webcam landmark recording tool to capture custom 21/42-coordinate samples directly to SQLite.
   - Benchmark dataset seeding with canonical ISL handshape reference variations.
   - Scikit-learn training pipeline supporting Random Forest, K-Nearest Neighbors, and Multi-Layer Perceptron.
   - Persistent model serialization (`active_model.joblib`) that auto-loads on server boot.

8. **Admin Management Console (`/admin`)**
   - Create, edit, and delete ISL dictionary signs and descriptions.
   - Inspect dataset sample records and system statistics.

9. **Workspace Dashboard & Analytics (`/dashboard`)**
   - Visual metrics: total dictionary signs, completed lessons, average quiz score, personal phrases.
   - Daily practice streak tracking.
   - Curriculum category mastery progress bars.
   - Quick launchpad for all core features.

10. **Settings & Themes (`/settings`)**
    - Three accessible editorial color themes: **Calm Indigo**, **Nature**, and **High Contrast**.
    - Sign language preferences and local storage persistence.

---

## 📋 Technology Stack

- **Frontend**: React 19, TypeScript, Vite, React Router 7, Three.js, MediaPipe Hands.
- **Backend**: Python FastAPI, Uvicorn, SQLAlchemy 2.0 (SQLite database).
- **Machine Learning**: Scikit-learn (RandomForest, KNN, MLP), NumPy, SciPy, Joblib.
- **Authentication**: JWT (JSON Web Tokens), Bcrypt password hashing.

---

## 🛠️ Windows 11 Setup & Run Instructions

### Prerequisites
1. **Python 3.11+** installed (verify with `python --version`). Ensure `python` and `pip` are on your PATH.
2. **Node.js 18+ and npm** installed (verify with `node --version` and `npm --version`).

---

### Step 1: Backend Setup

Open a terminal (PowerShell) and run:

```powershell
cd c:\Users\Yashmitha\Downloads\SignBridge\backend

# 1. Create a Python virtual environment (recommended)
python -m venv venv

# 2. Activate the virtual environment
.\venv\Scripts\activate

# 3. Install backend dependencies
python -m pip install -r requirements.txt

# 4. Configure environment variables
# Copy .env.example to .env
Copy-Item .env.example .env

# 5. Initialize the database and seed curriculum
python -c "from app.database.init_db import init_db; init_db()"

# 6. Start the FastAPI backend server
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

* API Docs (Swagger UI): **http://localhost:8000/docs**
* API Health Check: **http://localhost:8000/health**

---

### Step 2: Frontend Setup

Open a second terminal (PowerShell) and run:

```powershell
cd c:\Users\Yashmitha\Downloads\SignBridge\frontend

# 1. Install frontend packages
npm install

# 2. Configure environment variables
Copy-Item .env.example .env

# 3. Start Vite development server
npm run dev
```

* Open your browser at: **http://localhost:5173**

---

## 🧪 Running the Automated Test Suites

### Backend Unit & Integration Tests (13 Tests)
```powershell
cd c:\Users\Yashmitha\Downloads\SignBridge\backend
python -m pytest tests
```
*Tests cover: registration, login, JWT verification, password reset, curriculum seeding, quiz submission, feature extraction, landmark classification, bimanual handling, database persistence, model serialization across server restarts, and complete user journeys.*

### Frontend Tests (Vitest)
```powershell
cd c:\Users\Yashmitha\Downloads\SignBridge\frontend
npm test
```

### Frontend Production Build
```powershell
cd c:\Users\Yashmitha\Downloads\SignBridge\frontend
npm run build
```

---

## ⚠️ Known Limitations & Scope Disclaimer

1. **Static Gesture Recognition vs. Continuous Natural ISL**:
   - The current recognition pipeline classifies static hand configurations and manual fingerspelling.
   - Natural conversational Indian Sign Language incorporates continuous movement trajectories, non-manual markers (facial expressions, mouthings, head posture), and three-dimensional spatial reference. The current 21/42-landmark model does not provide full continuous sentence translation.
2. **Dataset Nature**:
   - The default baseline classifier is trained using canonical geometric reference configurations with angular and spatial jitter augmentation.
   - While effective for fingerspelling and distinct manual shapes, real-world deployment requires capturing diverse, native Deaf signer datasets across varied demographic backgrounds and lighting conditions.
3. **Video Media Hosting**:
   - For offline or air-gapped deployments, local MP4 video assets should be placed in `frontend/public/videos/isl/` to prevent external CDN hotlink blocking.
