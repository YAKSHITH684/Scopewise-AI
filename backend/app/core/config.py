from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "ScopeWise AI API"
    app_version: str = "1.0.0"
    environment: str = "development"

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    groq_whisper_model: str = "whisper-large-v3-turbo"

    frontend_url: str = "http://localhost:3000"

    min_request_chars: int = 20
    max_request_chars: int = 15000

    rate_limit_requests: int = 20
    rate_limit_window_seconds: int = 60

    auth_secret_key: str = "scopewise-dev-secret-change-in-production"
    auth_token_ttl_minutes: int = 1440
    auth_reset_ttl_minutes: int = 30
    auth_db_path: str = "scopewise_auth.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in self.frontend_url.split(",")
            if origin.strip()
        ]
        if self.environment.lower() == "development":
            for dev_origin in ("http://localhost:3000", "http://localhost:3001"):
                if dev_origin not in origins:
                    origins.append(dev_origin)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
