import json
import re
from functools import lru_cache

from groq import Groq

from app.config import GROQ_API_KEY, GROQ_MODEL


@lru_cache(maxsize=1)
def get_client() -> Groq:
    """Create the Groq client lazily so the app can boot (and /model-health can
    report a missing key) even when GROQ_API_KEY isn't configured yet."""
    if not GROQ_API_KEY:
        raise RuntimeError(
            "GROQ_API_KEY is not set. Add it to backend/.env or your host's environment variables."
        )
    return Groq(api_key=GROQ_API_KEY)


def parse_llm_json(text: str):
    """Parse JSON from an LLM reply, tolerating code fences and stray prose around it."""
    cleaned = (text or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start, end = cleaned.find("{"), cleaned.rfind("}")
        if start != -1 and end > start:
            return json.loads(cleaned[start : end + 1])
        raise
