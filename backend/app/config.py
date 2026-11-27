import logging
import os
import secrets

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger("contractguard")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
DATABASE_URL = os.getenv("DATABASE_URL")

# ---- Authentication ----
# Secret used to sign login tokens. MUST be set in production (any long random string).
# If it's missing we generate a temporary one so the app still boots, but everyone
# is logged out each time the server restarts.
JWT_SECRET = os.getenv("JWT_SECRET") or ""
# Reject empty, too-short and copy-pasted placeholder secrets (the example value is public!)
if len(JWT_SECRET) < 32 or JWT_SECRET.lower().startswith("change-me"):
    JWT_SECRET = secrets.token_urlsafe(48)
    logger.warning(
        "JWT_SECRET is missing, shorter than 32 characters, or still the placeholder - "
        "using a temporary secret. Users will be logged out on every restart. "
        "Set JWT_SECRET to a long random string in production."
    )
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "480"))

# A manager account is created/updated from these on every startup.
# Public sign-up can only ever create analysts.
MANAGER_EMAIL = (os.getenv("MANAGER_EMAIL") or "").strip().lower()
MANAGER_PASSWORD = os.getenv("MANAGER_PASSWORD") or ""
# The placeholder from .env.example is public, so it is never accepted
INSECURE_MANAGER_PASSWORDS = {"choose-a-strong-password", "password", "12345678"}
MANAGER_NAME = os.getenv("MANAGER_NAME", "Procurement Manager")

# Set ALLOW_SIGNUP=false to disable public analyst registration.
ALLOW_SIGNUP = os.getenv("ALLOW_SIGNUP", "true").lower() != "false"

# ---- Uploads ----
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "15"))

# ---- Email ----
SMTP_HOST = os.getenv("SMTP_HOST")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", SMTP_USERNAME or "procurement@contractguard.ai")
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() != "false"
