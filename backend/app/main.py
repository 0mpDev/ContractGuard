import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import SessionLocal, init_db
from app.routes import auth, contracts, dashboard


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    db = SessionLocal()
    try:
        auth.seed_manager(db)
    finally:
        db.close()

    yield


app = FastAPI(
    title="ContractGuard",
    version="1.1.0",
    lifespan=lifespan,
)

# Comma-separated list of allowed frontend origins, e.g.
# ALLOWED_ORIGINS=https://contractguard.vercel.app,http://localhost:3000
# Defaults to "*" (open) if unset - set it in production.
_origins_env = os.getenv("ALLOWED_ORIGINS", "").strip()
origins = [o.strip().rstrip("/") for o in _origins_env.split(",") if o.strip()] or ["*"]

# Auth uses an Authorization header (not cookies), so credentials mode is not needed.
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(contracts.router, prefix="/contracts", tags=["Contracts"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])


@app.get("/")
def root():
    return {"message": "ContractGuard backend running"}


@app.get("/health")
def health():
    """Unauthenticated liveness probe for hosting platforms."""
    return {"status": "ok"}
