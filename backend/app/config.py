import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)


class Config:
    APP_ENV = os.getenv("APP_ENV", "development").lower()

    SECRET_KEY = os.getenv("SECRET_KEY", "life-admin-development-key")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", SECRET_KEY)

    if APP_ENV == "production":
        if SECRET_KEY == "life-admin-development-key":
            raise RuntimeError("SECRET_KEY must be configured in production")
        if JWT_SECRET_KEY == "life-admin-development-key":
            raise RuntimeError("JWT_SECRET_KEY must be configured in production")

    JWT_ACCESS_TOKEN_EXPIRES = 3600

    SQLALCHEMY_DATABASE_URI = (
        DATABASE_URL or f"sqlite:///{BASE_DIR / 'life_admin.db'}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    JSON_SORT_KEYS = False
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

    FRONTEND_URL = os.getenv("FRONTEND_URL", "")
    CORS_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in FRONTEND_URL.split(",")
        if origin.strip()
    ]

    if APP_ENV != "production":
        CORS_ORIGINS.extend([
            "http://localhost:5173",
            "http://localhost:5174",
        ])

    SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
    SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    SUPABASE_BUCKET = os.getenv(
        "SUPABASE_BUCKET",
        "life-admin-documents"
    )
