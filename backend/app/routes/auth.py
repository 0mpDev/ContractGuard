import logging
import re
import threading
import time

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    MAX_PASSWORD_BYTES,
    create_access_token,
    get_current_user,
    hash_password,
    user_to_dict,
    verify_password,
)
from app.config import (
    ALLOW_SIGNUP,
    INSECURE_MANAGER_PASSWORDS,
    MANAGER_EMAIL,
    MANAGER_NAME,
    MANAGER_PASSWORD,
)
from app.database import get_db
from app.models.user import User

logger = logging.getLogger("contractguard")
router = APIRouter()

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# --- very small in-memory brute-force protection (per email) ---
MAX_FAILED_LOGINS = 5
LOCKOUT_SECONDS = 15 * 60
_failed_logins: dict[str, list[float]] = {}
_failed_lock = threading.Lock()


def _recent_failures(email: str) -> list[float]:
    cutoff = time.time() - LOCKOUT_SECONDS
    with _failed_lock:
        attempts = [t for t in _failed_logins.get(email, []) if t > cutoff]
        if attempts:
            _failed_logins[email] = attempts
        else:
            _failed_logins.pop(email, None)
        return attempts


def _record_failure(email: str) -> None:
    with _failed_lock:
        _failed_logins.setdefault(email, []).append(time.time())


def _clear_failures(email: str) -> None:
    with _failed_lock:
        _failed_logins.pop(email, None)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(max_length=254)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


def _token_response(user: User) -> dict:
    return {
        "access_token": create_access_token(user),
        "token_type": "bearer",
        "user": user_to_dict(user),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Public sign-up. Always creates an *analyst*; managers are provisioned by the admin."""
    if not ALLOW_SIGNUP:
        raise HTTPException(status_code=403, detail="Sign-up is disabled. Ask an administrator for an account.")

    email = payload.email.strip().lower()
    name = payload.name.strip()

    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if not name:
        raise HTTPException(status_code=400, detail="Name is required.")
    if len(payload.password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise HTTPException(status_code=400, detail="Password is too long (max 72 characters).")

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    user = User(email=email, name=name, password_hash=hash_password(payload.password), role="analyst")
    db.add(user)
    db.commit()
    db.refresh(user)

    return _token_response(user)


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()

    if len(_recent_failures(email)) >= MAX_FAILED_LOGINS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed attempts. Try again in 15 minutes.",
        )

    user = db.query(User).filter(User.email == email).first()
    password_ok = verify_password(payload.password, user.password_hash if user else None)

    if not user or not password_ok or not user.is_active:
        _record_failure(email)
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    _clear_failures(email)
    return _token_response(user)


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_to_dict(user)


def seed_manager(db: Session) -> None:
    """Create/refresh the manager account defined by MANAGER_EMAIL / MANAGER_PASSWORD.

    The environment variables are the source of truth for this one account, so a
    forgotten password can be reset by changing MANAGER_PASSWORD and restarting.
    """
    if not MANAGER_EMAIL or not MANAGER_PASSWORD:
        logger.warning("MANAGER_EMAIL / MANAGER_PASSWORD not set - no manager account is available.")
        return

    if len(MANAGER_PASSWORD) < 8 or MANAGER_PASSWORD.lower() in INSECURE_MANAGER_PASSWORDS:
        logger.error("MANAGER_PASSWORD is too short or still a placeholder - manager account NOT created. Set a strong password.")
        return

    user = db.query(User).filter(User.email == MANAGER_EMAIL).first()

    if user is None:
        db.add(
            User(
                email=MANAGER_EMAIL,
                name=MANAGER_NAME,
                password_hash=hash_password(MANAGER_PASSWORD),
                role="manager",
            )
        )
        logger.info("Created manager account %s", MANAGER_EMAIL)
    else:
        user.role = "manager"
        user.is_active = True
        if not verify_password(MANAGER_PASSWORD, user.password_hash):
            user.password_hash = hash_password(MANAGER_PASSWORD)

    db.commit()
