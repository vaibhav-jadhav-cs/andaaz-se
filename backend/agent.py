import os
import json
from dotenv import load_dotenv
from google import genai
from google.genai import types
from strands import Agent, tool

load_dotenv()

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "gemini").lower()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL_ID = os.getenv("GEMINI_MODEL_ID", "gemini-3.5-flash-lite")
BEDROCK_MODEL_ID = os.getenv("BEDROCK_MODEL_ID", "anthropic.claude-haiku-5-5")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-2")

VAGUE_PHRASES = {
    "thoda sa": {"base_g": 15, "unit": "1 tbsp", "note": "small splash/spoonful"},
    "thoda": {"base_g": 15, "unit": "1 tbsp", "note": "small amount"},
    "itna sa": {"base_g": 10, "unit": "2 tsp", "note": "gesture-dependent small amount"},
    "chutki bhar": {"base_g": 1, "unit": "1 pinch", "note": "thumb-and-index pinch"},
    "ek mutthi": {"base_g": 30, "unit": "1 handful", "note": "closed adult handful"},
    "andaaz se": {"base_g": 20, "unit": "1.5 tbsp", "note": "estimate to taste"},
    "a splash": {"base_g": 15, "unit": "1 tbsp", "note": "quick pour"},
    "a pinch": {"base_g": 1, "unit": "1 pinch", "note": "light pinch"},
}


def get_model():
    """Returns GeminiModel now, or switches back to BedrockModel via .env."""
    if LLM_PROVIDER == "bedrock":
        from strands.models import BedrockModel
        return BedrockModel(model_id=BEDROCK_MODEL_ID, region_name=AWS_REGION)
    from strands.models.gemini import GeminiModel
    return GeminiModel(
        client_args={"api_key": GEMINI_API_KEY},
        model_id=GEMINI_MODEL_ID,
    )


@tool
def normalize_indian_quantity(phrase: str, ingredient: str, base_weight_grams: int = 1000) -> str:
    """Converts vague Hindi/Hinglish/English cooking quantities into metric amounts scaled to base_weight_grams."""
    key = phrase.lower().strip()
    scale = max(base_weight_grams, 100) / 1000.0
    match = next((v for k, v in VAGUE_PHRASES.items() if k in key), None)
    if match:
        grams = round(match["base_g"] * scale, 1)
        return json.dumps({
            "phrase": phrase,
            "ingredient": ingredient,
            "estimated_metric": f"{grams} g/ml",
            "kitchen_unit": match["unit"],
            "note": match["note"],
            "confidence": "medium",
        })
    return json.dumps({
        "phrase": phrase,
        "ingredient": ingredient,
        "estimated_metric": f"{round(15 * scale, 1)} g/ml",
        "kitchen_unit": "1 tbsp",
        "note": "default estimate — confirm with gesture photo if available",
        "confidence": "low",
    })


@tool
def detect_gesture_ambiguity(transcript_text: str) -> str:
    """Detects spoken cues that usually come with a hand gesture the microphone cannot see."""
    triggers = ["itna sa", "thoda sa", "aise", "yeh dekho", "is tarah", "like this", "this much", "ek mutthi", "chutki"]
    found = [t for t in triggers if t in transcript_text.lower()]
    return json.dumps({
        "is_gesture_ambiguous": len(found) > 0,
        "matched_triggers": found,
        "recommendation": "Check attached snap photo or extracted video frame near this timestamp." if found else "Clear spoken instruction.",
    })


def analyze_visual_cue_with_gemini(image_path: str, spoken_phrase: str, dish_context: str = "Gajar ka Halwa") -> dict:
    """Uses Gemini Vision to estimate ingredient quantity or visual readiness cue from a snapped photo or video frame."""
    if not GEMINI_API_KEY or not os.path.exists(image_path):
        return {"estimated_quantity": "2 tbsp (30g)", "visual_cue": "Photo unavailable — using default.", "confidence": "low"}

    with open(image_path, "rb") as f:
        img_bytes = f.read()

    client = genai.Client(api_key=GEMINI_API_KEY)
    prompt = (
        f"You are analyzing a cooking frame from '{dish_context}'. "
        f"The cook just said: '{spoken_phrase}'. "
        "Return ONLY valid JSON with keys: "
        "estimated_quantity (e.g. '2 tbsp (30g)' or 'N/A if stage cue'), "
        "visual_cue (short beginner-friendly description of color/texture/spoon size), "
        "confidence ('high' | 'medium' | 'low')."
    )

    resp = client.models.generate_content(
        model=GEMINI_MODEL_ID,
        contents=[
            types.Part.from_bytes(data=img_bytes, mime_type="image/jpeg"),
            prompt,
        ],
    )
    text = (resp.text or "").strip()
    if text.startswith("```"):
        text = text.strip("`").replace("json", "", 1).strip()
    try:
        return json.loads(text)
    except Exception:
        return {"estimated_quantity": "2 tbsp (30g)", "visual_cue": text[:160], "confidence": "medium"}


def build_trilingual_recipe(
    recipe_id: str,
    transcript_segments: list,
    visual_notes: list,
    base_weight_grams: int = 1000,
) -> dict:
    """Runs the Strands Agent to produce a strict trilingual (en, hinglish, hi) recipe JSON."""
    agent = Agent(
        model=get_model(),
        tools=[normalize_indian_quantity, detect_gesture_ambiguity],
        system_prompt=(
            "You are Andaaz Se, an expert Indian cooking recipe AI. "
            "Use your tools to normalize vague phrases ('thoda sa', 'itna sa', 'ek mutthi', 'chutki bhar') "
            "and detect gesture ambiguities. "
            "Return ONLY raw valid JSON (no markdown fences) matching this schema:\n"
            "{\n"
            '  "recipe_id": "...",\n'
            '  "dish_name": {"en": "...", "hinglish": "...", "hi": "..."},\n'
            '  "base_ingredient": "...",\n'
            f'  "base_weight_grams": {base_weight_grams},\n'
            '  "servings": 4,\n'
            '  "total_time_minutes": 45,\n'
            '  "difficulty": "Beginner",\n'
            '  "ingredients": [{"id": "ing-1", "name": "...", "spoken_original": "...", "timestamp_sec": 0, '
            '"exact_amount_metric": "30 g", "kitchen_unit": "2 tbsp", "category": "Dairy", '
            '"confidence": "high|medium|low", "is_gesture_ambiguous": false, "user_confirmed": false}],\n'
            '  "steps": [{"step_number": 1, "timestamp_start_sec": 0, "timestamp_end_sec": 10, '
            '"title": {"en": "...", "hinglish": "...", "hi": "..."}, '
            '"instruction": {"en": "...", "hinglish": "...", "hi": "..."}, '
            '"visual_sensory_cue": {"en": "...", "hinglish": "...", "hi": "..."}, '
            '"duration_minutes": 5, "heat_level": "low|medium|high"}],\n'
            '  "gesture_alerts": [{"alert_id": "g-1", "timestamp_sec": 0, "spoken_phrase": "...", '
            '"reason": "...", "visual_note": "...", "suggested_options": ["1 tbsp (15g)", "2 tbsp (30g)", "3 tbsp (45g)"]}]\n'
            "}"
        ),
    )

    user_prompt = (
        f"Recipe ID: {recipe_id}\n"
        f"Base weight: {base_weight_grams}g\n"
        f"Timestamped Transcript:\n{json.dumps(transcript_segments, ensure_ascii=False)}\n\n"
        f"Visual / Gesture Notes from Photos & Video Frames:\n{json.dumps(visual_notes, ensure_ascii=False)}\n\n"
        "Convert this into a complete, beginner-proof trilingual recipe JSON."
    )

    result = str(agent(user_prompt)).strip()
    if result.startswith("```"):
        result = result.strip("`").replace("json", "", 1).strip()

    recipe = json.loads(result)
    recipe["transcript_segments"] = transcript_segments
    return recipe