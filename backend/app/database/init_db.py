import json
import logging
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from app.database.database import engine, Base, SessionLocal
from app.models import user, progress, phrasebook, history, auth, isl  # noqa: F401
from app.models.isl import ISLSign, ISLLesson

logger = logging.getLogger("signbridge.db")

LEGACY_NAMASTE_VIDEO_URL = "https://assets.mixkit.co/videos/preview/mixkit-hands-gesturing-namaste-sign-43572-large.mp4"
ISLRTC_GREETINGS_VIDEO_URL = "https://www.youtube.com/watch?v=5vHmvYA8Z6Q"


def seed_initial_data(db: Session) -> None:
    """Seed comprehensive initial Indian Sign Language (ISL) curriculum and signs."""
    existing_signs_count = db.scalar(select(ISLSign.id).limit(1))
    if existing_signs_count:
        return

    logger.info("Seeding initial ISL signs and curriculum...")

    # Canonical ISL Signs
    initial_signs = [
        # Greetings & Polite Expressions
        ISLSign(
            sign_name="Namaste",
            english_translation="Namaste / Respectful Greeting",
            category="Greetings",
            description="Both palms joined together in front of the chest, fingers pointing upward with a slight bow of the head.",
            video_url=ISLRTC_GREETINGS_VIDEO_URL,
            animation_key="namaste",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Hello",
            english_translation="Hello",
            category="Greetings",
            description="Open dominant hand near temple moving outward toward the viewer in a cheerful arc.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-woman-saying-hello-in-sign-language-43570-large.mp4",
            animation_key="hello",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Thank You",
            english_translation="Thank You",
            category="Greetings",
            description="Flat dominant hand tips touching chin and then extending smoothly toward the other person with open palm.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-person-signing-thank-you-43574-large.mp4",
            animation_key="thank_you",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Welcome",
            english_translation="Welcome",
            category="Greetings",
            description="Both open palms held facing up at waist level, gesturing smoothly toward yourself.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hands-signing-welcome-43575-large.mp4",
            animation_key="welcome",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Yes",
            english_translation="Yes",
            category="Communication",
            description="Closed fist with thumb upright, nodding downward from the wrist like a nodding head.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-gesturing-yes-nod-43576-large.mp4",
            animation_key="yes",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="No",
            english_translation="No",
            category="Communication",
            description="Index and middle fingers extended, snapping together firmly against the thumb.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-snapping-no-43577-large.mp4",
            animation_key="no",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Please",
            english_translation="Please",
            category="Communication",
            description="Flat palm rubbed in gentle circular motions over the center of the chest.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-signing-please-43578-large.mp4",
            animation_key="please",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Help",
            english_translation="Help / Need Assistance",
            category="Emergency",
            description="Closed fist with thumb up (A-hand) placed on top of flat non-dominant palm, both hands lifting upward together.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-signing-help-43579-large.mp4",
            animation_key="help",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Emergency",
            english_translation="Emergency / Danger",
            category="Emergency",
            description="Open hand with fingers spread shaking with urgency from side to side.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-shaking-alert-43580-large.mp4",
            animation_key="emergency",
            difficulty="Intermediate",
        ),
        ISLSign(
            sign_name="Doctor",
            english_translation="Doctor / Medical Help",
            category="Emergency",
            description="Two fingers (index and middle) tapped lightly onto the wrist of the other arm (taking pulse).",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-signing-doctor-pulse-43581-large.mp4",
            animation_key="doctor",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Water",
            english_translation="Water / Thirsty",
            category="Everyday",
            description="'W' handshape (index, middle, ring extended) tapped twice against the lower lip.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-hand-tapping-water-sign-43582-large.mp4",
            animation_key="water",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Food",
            english_translation="Food / Hungry / Eat",
            category="Everyday",
            description="All fingertips brought together to touch the thumb, tapped twice toward the open mouth.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-fingertips-eating-gesture-43583-large.mp4",
            animation_key="food",
            difficulty="Beginner",
        ),
        # Alphabets & Numbers
        ISLSign(
            sign_name="Letter A",
            english_translation="Alphabet A",
            category="Alphabet",
            description="Closed fist with thumb resting alongside the index finger.",
            video_url=None,
            animation_key="letter_a",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Letter B",
            english_translation="Alphabet B",
            category="Alphabet",
            description="Four fingers held upright and tight together, thumb folded across the palm.",
            video_url=None,
            animation_key="letter_b",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Letter C",
            english_translation="Alphabet C",
            category="Alphabet",
            description="Fingers and thumb curved to form the shape of the letter 'C'.",
            video_url=None,
            animation_key="letter_c",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Letter L",
            english_translation="Alphabet L",
            category="Alphabet",
            description="Thumb and index finger held at 90 degrees forming an 'L', other fingers tucked in.",
            video_url=None,
            animation_key="letter_l",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Number 1",
            english_translation="Numeral 1",
            category="Numbers",
            description="Index finger pointed straight up with back of hand facing viewer.",
            video_url=None,
            animation_key="number_1",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Number 2",
            english_translation="Numeral 2",
            category="Numbers",
            description="Index and middle finger held upward in a V-shape.",
            video_url=None,
            animation_key="number_2",
            difficulty="Beginner",
        ),
        ISLSign(
            sign_name="Number 5",
            english_translation="Numeral 5",
            category="Numbers",
            description="All five fingers spread open and held forward.",
            video_url=None,
            animation_key="number_5",
            difficulty="Beginner",
        ),
    ]

    for s in initial_signs:
        db.add(s)

    # Initial Lessons
    initial_lessons = [
        ISLLesson(
            title="Lesson 1: Essential ISL Greetings",
            category="Basics",
            order_index=1,
            description="Learn how to introduce yourself and greet Deaf individuals respectfully in Indian Sign Language.",
            sign_names=json.dumps(["Namaste", "Hello", "Thank You", "Welcome"]),
            quiz_data=json.dumps([
                {
                    "id": "q1",
                    "question": "Which sign involves joining both palms together near the chest?",
                    "options": ["Hello", "Namaste", "Thank You", "Please"],
                    "correct_index": 1,
                    "explanation": "Namaste is the traditional respectful greeting in India, performed by holding both palms together."
                },
                {
                    "id": "q2",
                    "question": "When signing 'Thank You', where does your hand start?",
                    "options": ["At your chest", "Touching your chin", "Over your forehead", "At your side"],
                    "correct_index": 1,
                    "explanation": "The fingertips start at the chin and smoothly move forward toward the recipient."
                },
                {
                    "id": "q3",
                    "question": "How is 'Yes' signed in Indian Sign Language?",
                    "options": ["Waving two fingers", "Closed fist nodding from wrist", "Thumbs down", "Crossed arms"],
                    "correct_index": 1,
                    "explanation": "A closed fist nods downward like a nodding head."
                }
            ]),
        ),
        ISLLesson(
            title="Lesson 2: Emergency & Health Phrases",
            category="Emergency",
            order_index=2,
            description="Critical signs for requesting medical assistance, alerting others, and emergency communication.",
            sign_names=json.dumps(["Help", "Emergency", "Doctor", "Water"]),
            quiz_data=json.dumps([
                {
                    "id": "q4",
                    "question": "Which gesture indicates 'Doctor' in ISL?",
                    "options": ["Tapping wrist like feeling pulse", "Touching stethoscope to heart", "Saluting", "Pointing to forehead"],
                    "correct_index": 0,
                    "explanation": "Tapping the wrist mimics checking a patient's pulse."
                },
                {
                    "id": "q5",
                    "question": "What hand configuration is used for signing 'Help'?",
                    "options": ["Fist on flat open palm, lifting up", "Two fingers pointing down", "Waving both hands", "Touching chin"],
                    "correct_index": 0,
                    "explanation": "The dominant fist rests on the open palm of the non-dominant hand and lifts together."
                }
            ]),
        ),
        ISLLesson(
            title="Lesson 3: ISL Fingerspelling & Numbers",
            category="Alphabet",
            order_index=3,
            description="Master fundamental manual alphabet handshapes and numbers 1 to 5.",
            sign_names=json.dumps(["Letter A", "Letter B", "Letter C", "Number 1", "Number 2", "Number 5"]),
            quiz_data=json.dumps([
                {
                    "id": "q6",
                    "question": "What handshape represents 'Letter L' in manual alphabet?",
                    "options": ["Index and thumb at right angles", "Closed fist", "Three fingers extended", "Curved hand like a bowl"],
                    "correct_index": 0,
                    "explanation": "The index finger and thumb form a 90-degree angle like the letter L."
                },
                {
                    "id": "q7",
                    "question": "How do you fingerspell 'Letter C'?",
                    "options": ["Point index finger", "Curve all fingers and thumb into a C-shape", "Flat palm", "Make a fist"],
                    "correct_index": 1,
                    "explanation": "Fingers and thumb curve to form the visible shape of the letter C."
                }
            ]),
        ),
    ]

    for l in initial_lessons:
        db.add(l)

    db.commit()
    logger.info("Successfully seeded ISL signs and lessons.")


def migrate_legacy_namaste_video(db: Session) -> None:
    result = db.execute(
        update(ISLSign)
        .where(
            ISLSign.sign_name == "Namaste",
            ISLSign.video_url == LEGACY_NAMASTE_VIDEO_URL,
        )
        .values(video_url=ISLRTC_GREETINGS_VIDEO_URL)
    )
    if result.rowcount:
        db.commit()
        logger.info("Updated the unavailable Namaste video to the official ISLRTC greetings lesson.")


def init_db() -> None:
    """Create all database tables and seed initial curriculum."""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed_initial_data(session)
        migrate_legacy_namaste_video(session)
