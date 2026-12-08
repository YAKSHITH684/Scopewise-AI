from fastapi import APIRouter, Depends

from app.core.rate_limit import enforce_rate_limit
from app.models.voice_schemas import (
    VoiceAgentTurnRequest,
    VoiceAgentTurnResponse,
    VoiceTranscribeRequest,
    VoiceTranscribeResponse,
)
from app.services.voice_service import ScopeVoiceAgentService

router = APIRouter(prefix="/voice", tags=["Voice Agents"])


def get_voice_service() -> ScopeVoiceAgentService:
    return ScopeVoiceAgentService()


@router.post(
    "/transcribe",
    response_model=VoiceTranscribeResponse,
    summary="Transcribe recorded browser audio using Groq Whisper",
    dependencies=[Depends(enforce_rate_limit)],
)
async def transcribe_voice(
    payload: VoiceTranscribeRequest,
    service: ScopeVoiceAgentService = Depends(get_voice_service),
) -> VoiceTranscribeResponse:
    return await service.transcribe_audio(payload)


@router.post(
    "/agent",
    response_model=VoiceAgentTurnResponse,
    summary="Run an evidence-grounded ScopeWise voice agent conversation turn",
    dependencies=[Depends(enforce_rate_limit)],
)
async def run_voice_agent_turn(
    payload: VoiceAgentTurnRequest,
    service: ScopeVoiceAgentService = Depends(get_voice_service),
) -> VoiceAgentTurnResponse:
    return await service.handle_turn(payload)
