from fastapi import APIRouter, Depends

from app.core.rate_limit import enforce_rate_limit
from app.models.chat_schemas import ChatRequest, ChatResponse
from app.services.chat_service import ScopeChatbotService

router = APIRouter(tags=["AI Chatbot"])


def get_chatbot_service() -> ScopeChatbotService:
    return ScopeChatbotService()


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Chat with ScopeWise AI grounded in active project evidence",
    dependencies=[Depends(enforce_rate_limit)],
)
async def chat_with_scopewise(
    payload: ChatRequest,
    service: ScopeChatbotService = Depends(get_chatbot_service),
) -> ChatResponse:
    return await service.chat(payload)
