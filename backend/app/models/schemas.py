from __future__ import annotations

from enum import Enum
from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.core.config import get_settings


class RequirementLabel(str, Enum):
    CONFIRMED = "CONFIRMED"
    UNCLEAR = "UNCLEAR"
    MISSING = "MISSING"


class QuoteSource(str, Enum):
    ORIGINAL_REQUEST = "original_request"
    CLIENT_RESPONSE = "client_response"


class RequirementCategory(str, Enum):
    DELIVERABLE = "deliverable"
    FEATURE = "feature"
    CONSTRAINT = "constraint"
    DEADLINE = "deadline"
    RESPONSIBILITY = "responsibility"
    ACCEPTANCE_CRITERIA = "acceptance_criteria"
    OBJECTIVE = "objective"
    GENERAL = "general"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class ReadinessStatus(str, Enum):
    READY = "READY"
    NEEDS_CLARIFICATION = "NEEDS_CLARIFICATION"
    NOT_READY = "NOT_READY"


class QuestionPriority(str, Enum):
    MUST_ASK = "MUST_ASK"
    SHOULD_ASK = "SHOULD_ASK"
    NICE_TO_HAVE = "NICE_TO_HAVE"


class ImpactLevel(str, Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


# ---------------------------------------------------------------------------
# Raw AI Extraction Schemas (validated directly from Groq Llama JSON output)
# ---------------------------------------------------------------------------


class RawExtractedRequirement(BaseModel):
    id: str = Field(default="")
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=3, max_length=1000)
    label: Literal["CONFIRMED", "UNCLEAR"]
    category: RequirementCategory = RequirementCategory.GENERAL
    supporting_quote: str = Field(..., min_length=1, max_length=1000)
    source: QuoteSource = QuoteSource.ORIGINAL_REQUEST
    ambiguity_reason: str | None = Field(default=None, max_length=600)
    vague_terms: list[str] = Field(default_factory=list)


class RawMissingItem(BaseModel):
    id: str = Field(default="")
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=3, max_length=1000)
    category: RequirementCategory = RequirementCategory.GENERAL
    impact: ImpactLevel = ImpactLevel.MEDIUM


class RawConflictItem(BaseModel):
    id: str = Field(default="")
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(..., min_length=3, max_length=1000)
    first_quote: str = Field(..., min_length=1, max_length=1000)
    first_source: QuoteSource = QuoteSource.ORIGINAL_REQUEST
    second_quote: str = Field(..., min_length=1, max_length=1000)
    second_source: QuoteSource = QuoteSource.ORIGINAL_REQUEST


class RawQuestionItem(BaseModel):
    id: str = Field(default="")
    priority: QuestionPriority
    question: str = Field(..., min_length=5, max_length=600)
    rationale: str = Field(..., min_length=3, max_length=600)
    related_gap: str = Field(..., min_length=2, max_length=240)


class RawBriefData(BaseModel):
    project_overview: str = Field(..., min_length=3, max_length=2000)
    objectives: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    deadlines: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)


class RawAIExtractionResponse(BaseModel):
    requirements: list[RawExtractedRequirement] = Field(default_factory=list)
    missing_information: list[RawMissingItem] = Field(default_factory=list)
    conflicts: list[RawConflictItem] = Field(default_factory=list)
    clarification_questions: list[RawQuestionItem] = Field(default_factory=list)
    brief: RawBriefData


class RawQuestionsOnlyResponse(BaseModel):
    clarification_questions: list[RawQuestionItem] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Verified Domain & API Response Schemas
# ---------------------------------------------------------------------------


class VerifiedRequirement(BaseModel):
    id: str
    title: str
    description: str
    label: Literal["CONFIRMED", "UNCLEAR"]
    category: RequirementCategory
    supporting_quote: str
    source: QuoteSource
    start_index: int = Field(..., ge=0)
    end_index: int = Field(..., gt=0)
    ambiguity_reason: str | None = None
    vague_terms: list[str] = Field(default_factory=list)


class MissingInformationItem(BaseModel):
    """Missing items explicitly do not contain fabricated quotations."""

    id: str
    title: str
    description: str
    label: Literal["MISSING"] = "MISSING"
    category: RequirementCategory
    impact: ImpactLevel


class VerifiedConflict(BaseModel):
    id: str
    title: str
    description: str
    first_quote: str
    first_source: QuoteSource
    first_start_index: int = Field(..., ge=0)
    first_end_index: int = Field(..., gt=0)
    second_quote: str
    second_source: QuoteSource
    second_start_index: int = Field(..., ge=0)
    second_end_index: int = Field(..., gt=0)


class RejectedClaim(BaseModel):
    title: str
    attempted_quote: str
    source: QuoteSource
    reason: str


class VerificationSummary(BaseModel):
    total_extracted: int = Field(..., ge=0)
    verified_count: int = Field(..., ge=0)
    rejected_count: int = Field(..., ge=0)
    rejected_claims: list[RejectedClaim] = Field(default_factory=list)


class RiskFactor(BaseModel):
    category: str
    title: str
    severity: ImpactLevel
    points: int = Field(..., ge=0, le=100)
    explanation: str
    evidence: list[str] = Field(default_factory=list)


class ScopeRiskAnalysis(BaseModel):
    risk_score: int = Field(..., ge=0, le=100)
    risk_level: RiskLevel
    factors: list[RiskFactor] = Field(default_factory=list)
    methodology_note: str


class ReadinessBreakdownItem(BaseModel):
    criterion: str
    max_points: int = Field(..., ge=0)
    earned_points: int = Field(..., ge=0)
    status: Literal["PASS", "PARTIAL", "MISSING"]
    detail: str


class DevelopmentReadiness(BaseModel):
    readiness_score: int = Field(..., ge=0, le=100)
    readiness_status: ReadinessStatus
    unresolved_requirements: list[str] = Field(default_factory=list)
    critical_blockers: list[str] = Field(default_factory=list)
    recommended_next_actions: list[str] = Field(default_factory=list)
    score_breakdown: list[ReadinessBreakdownItem] = Field(default_factory=list)
    calculation_explanation: str


class DeliverableChecklistItem(BaseModel):
    id: str
    title: str
    status: RequirementLabel
    source: QuoteSource | None = None
    supporting_quote: str | None = None
    notes: str


class ClarificationQuestion(BaseModel):
    id: str
    priority: QuestionPriority
    question: str
    rationale: str
    related_gap: str


class ProjectBrief(BaseModel):
    project_name: str
    project_overview: str
    objectives: list[str] = Field(default_factory=list)
    confirmed_deliverables: list[str] = Field(default_factory=list)
    confirmed_features: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    deadlines: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    unresolved_fields: list[str] = Field(default_factory=list)


class HighlightSpan(BaseModel):
    id: str
    source: QuoteSource
    start_index: int
    end_index: int
    label: Literal["CONFIRMED", "UNCLEAR", "CONFLICT"]
    requirement_id: str
    title: str
    quote: str


class AnalysisResponse(BaseModel):
    project_name: str
    original_request: str
    client_response: str | None = None
    confirmed_requirements: list[VerifiedRequirement]
    unclear_requirements: list[VerifiedRequirement]
    missing_information: list[MissingInformationItem]
    conflicts: list[VerifiedConflict]
    vague_expressions: list[str]
    scope_risk: ScopeRiskAnalysis
    development_readiness: DevelopmentReadiness
    deliverables_checklist: list[DeliverableChecklistItem]
    clarification_questions: list[ClarificationQuestion]
    project_brief: ProjectBrief
    highlights: list[HighlightSpan]
    verification_summary: VerificationSummary


class QuestionsResponse(BaseModel):
    questions: list[ClarificationQuestion]
    counts_by_priority: dict[str, int]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    ai_configured: bool
    model: str


# ---------------------------------------------------------------------------
# API Request Schemas
# ---------------------------------------------------------------------------


def _validate_request_text(value: str, field_name: str) -> str:
    settings = get_settings()
    cleaned = value.strip()
    if len(cleaned) < settings.min_request_chars:
        raise ValueError(
            f"{field_name} must be at least {settings.min_request_chars} characters long."
        )
    if len(cleaned) > settings.max_request_chars:
        raise ValueError(
            f"{field_name} must not exceed {settings.max_request_chars} characters."
        )
    return cleaned


class AnalyzeRequest(BaseModel):
    project_request: str = Field(..., description="Raw client project request text")
    project_name: str | None = Field(default=None, max_length=120)

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value: str) -> str:
        return _validate_request_text(value, "project_request")

    @field_validator("project_name")
    @classmethod
    def clean_project_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class AnswerRequest(BaseModel):
    original_request: str = Field(..., description="Original client request text")
    client_response: str = Field(..., description="Additional client response text")
    project_name: str | None = Field(default=None, max_length=120)

    @field_validator("original_request")
    @classmethod
    def validate_original_request(cls, value: str) -> str:
        return _validate_request_text(value, "original_request")

    @field_validator("client_response")
    @classmethod
    def validate_client_response(cls, value: str) -> str:
        return _validate_request_text(value, "client_response")

    @field_validator("project_name")
    @classmethod
    def clean_project_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class QuestionsRequest(BaseModel):
    project_request: str = Field(..., description="Original client request text")
    client_response: str | None = Field(default=None, max_length=15000)
    missing_information: list[str] = Field(default_factory=list)
    unclear_requirements: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value: str) -> str:
        return _validate_request_text(value, "project_request")
