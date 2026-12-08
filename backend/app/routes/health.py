from fastapi import APIRouter

from app.core.config import get_settings
from app.models.schemas import HealthResponse

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check backend health and AI readiness",
)
async def health_check() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok",
        service="scopewise-ai-backend",
        version=settings.app_version,
        ai_configured=bool(settings.groq_api_key.strip()),
        model=settings.groq_model,
    )
