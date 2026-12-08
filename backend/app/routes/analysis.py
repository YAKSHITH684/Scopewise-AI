from fastapi import APIRouter, Depends

from app.core.rate_limit import enforce_rate_limit
from app.models.schemas import (
    AnalysisResponse,
    AnalyzeRequest,
    AnswerRequest,
    QuestionsRequest,
    QuestionsResponse,
)
from app.services.analyzer_service import ScopeAnalyzerService

router = APIRouter(tags=["Scope Analysis"])


def get_analyzer_service() -> ScopeAnalyzerService:
    return ScopeAnalyzerService()


@router.post(
    "/analyze",
    response_model=AnalysisResponse,
    summary="Analyze a client project request",
    description=(
        "Extracts confirmed and unclear requirements with verbatim supporting quotes, "
        "identifies missing information and conflicts, evaluates scope risk and development "
        "readiness, generates prioritized client questions, and builds an editable brief."
    ),
    dependencies=[Depends(enforce_rate_limit)],
)
async def analyze_project_request(
    payload: AnalyzeRequest,
    service: ScopeAnalyzerService = Depends(get_analyzer_service),
) -> AnalysisResponse:
    return await service.analyze(
        original_request=payload.project_request,
        project_name=payload.project_name,
    )


@router.post(
    "/answer",
    response_model=AnalysisResponse,
    summary="Re-analyze request with additional client response",
    description=(
        "Re-evaluates the original project request together with a follow-up client response, "
        "updating classifications, risk, readiness, questions, and brief while preserving the "
        "exact source ('original_request' or 'client_response') of every verified quotation."
    ),
    dependencies=[Depends(enforce_rate_limit)],
)
async def reanalyze_with_client_answer(
    payload: AnswerRequest,
    service: ScopeAnalyzerService = Depends(get_analyzer_service),
) -> AnalysisResponse:
    return await service.analyze(
        original_request=payload.original_request,
        client_response=payload.client_response,
        project_name=payload.project_name,
    )


@router.post(
    "/questions",
    response_model=QuestionsResponse,
    summary="Generate prioritized client clarification questions",
    description=(
        "Generates MUST_ASK, SHOULD_ASK, and NICE_TO_HAVE clarification questions targeting "
        "identified ambiguities, missing fields, and conflicts."
    ),
    dependencies=[Depends(enforce_rate_limit)],
)
async def generate_clarification_questions(
    payload: QuestionsRequest,
    service: ScopeAnalyzerService = Depends(get_analyzer_service),
) -> QuestionsResponse:
    return await service.generate_questions(payload)
