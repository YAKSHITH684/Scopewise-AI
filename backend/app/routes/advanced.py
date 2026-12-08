from __future__ import annotations

import re

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from app.core.rate_limit import enforce_rate_limit
from app.models.advanced_schemas import (
    BudgetRequest,
    BudgetResponse,
    ChangeTrackerRequest,
    ChangeTrackerResponse,
    NegotiationRequest,
    NegotiationResponse,
    ProposalDocument,
    ProposalRequest,
    ProposalResponse,
    ScopeCreepRequest,
    ScopeCreepResponse,
    TimelineRequest,
    TimelineResponse,
    TraceabilityRequest,
    TraceabilityResponse,
)
from app.services.advanced_service import AdvancedScopeService
from app.services.budget_calculator import calculate_smart_budget
from app.services.pdf_generator import generate_proposal_pdf

router = APIRouter(prefix="/advanced", tags=["Advanced ScopeWise AI"])


def get_advanced_service() -> AdvancedScopeService:
    return AdvancedScopeService()


@router.post(
    "/scope-creep",
    response_model=ScopeCreepResponse,
    summary="Detect scope creep between original and updated client requests",
    dependencies=[Depends(enforce_rate_limit)],
)
async def detect_scope_creep(
    payload: ScopeCreepRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> ScopeCreepResponse:
    return await service.detect_scope_creep(payload)


@router.post(
    "/timeline",
    response_model=TimelineResponse,
    summary="Break verified requirements into an estimated project timeline",
    dependencies=[Depends(enforce_rate_limit)],
)
async def estimate_project_timeline(
    payload: TimelineRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> TimelineResponse:
    return await service.estimate_timeline(payload)


@router.post(
    "/budget",
    response_model=BudgetResponse,
    summary="Calculate smart budget and cost estimate from tasks and rates",
    dependencies=[Depends(enforce_rate_limit)],
)
async def estimate_smart_budget(payload: BudgetRequest) -> BudgetResponse:
    return calculate_smart_budget(payload)


@router.post(
    "/change-tracker",
    response_model=ChangeTrackerResponse,
    summary="Compare multiple requirement versions for additions, removals, and edits",
    dependencies=[Depends(enforce_rate_limit)],
)
async def track_requirement_changes(
    payload: ChangeTrackerRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> ChangeTrackerResponse:
    return await service.track_changes(payload)


@router.post(
    "/proposal",
    response_model=ProposalResponse,
    summary="Generate a client-ready editable project proposal",
    dependencies=[Depends(enforce_rate_limit)],
)
async def generate_project_proposal(
    payload: ProposalRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> ProposalResponse:
    return await service.generate_proposal(payload)


@router.post(
    "/proposal/pdf",
    summary="Export an edited project proposal as a downloadable PDF",
    dependencies=[Depends(enforce_rate_limit)],
)
async def export_proposal_pdf(proposal: ProposalDocument) -> Response:
    pdf_bytes = generate_proposal_pdf(proposal)
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", proposal.title).strip("-").lower() or "scopewise-proposal"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{slug[:64]}.pdf"',
        },
    )


@router.post(
    "/traceability",
    response_model=TraceabilityResponse,
    summary="Build a Requirement Traceability Matrix (RTM) linked to quotes and deliverables",
    dependencies=[Depends(enforce_rate_limit)],
)
async def build_traceability_matrix(
    payload: TraceabilityRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> TraceabilityResponse:
    return await service.build_traceability_matrix(payload)


@router.post(
    "/negotiation",
    response_model=NegotiationResponse,
    summary="Generate client-ready negotiation, clarification, and alignment drafts",
    dependencies=[Depends(enforce_rate_limit)],
)
async def generate_negotiation_drafts(
    payload: NegotiationRequest,
    service: AdvancedScopeService = Depends(get_advanced_service),
) -> NegotiationResponse:
    return await service.generate_negotiation_drafts(payload)
