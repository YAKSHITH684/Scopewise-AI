from __future__ import annotations

from enum import Enum
from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.models.schemas import (
    ImpactLevel,
    ProjectBrief,
    QuoteSource,
    RequirementCategory,
    _validate_request_text,
)


class CreepSeverity(str, Enum):
    NONE = "NONE"
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class NegotiationTone(str, Enum):
    COLLABORATIVE = "collaborative"
    FIRM_PROFESSIONAL = "firm_professional"
    EXECUTIVE_CONCISE = "executive_concise"


class NegotiationFocus(str, Enum):
    FULL_PACKAGE = "full_package"
    CLARIFICATION_EMAIL = "clarification_email"
    SCOPE_PUSHBACK = "scope_pushback"
    DEADLINE_NEGOTIATION = "deadline_negotiation"
    BUDGET_ALIGNMENT = "budget_alignment"


class RequirementEvidenceInput(BaseModel):
    """Confirmed or unclear requirement passed from the core analysis."""

    id: str = Field(..., min_length=1, max_length=80)
    title: str = Field(..., min_length=1, max_length=240)
    description: str = Field(default="", max_length=1200)
    category: RequirementCategory = RequirementCategory.GENERAL
    supporting_quote: str = Field(..., min_length=1, max_length=1000)
    source: QuoteSource = QuoteSource.ORIGINAL_REQUEST
    label: Literal["CONFIRMED", "UNCLEAR"] = "CONFIRMED"


class DeliverableChecklistInput(BaseModel):
    id: str = Field(..., min_length=1, max_length=80)
    title: str = Field(..., min_length=1, max_length=240)
    status: Literal["CONFIRMED", "UNCLEAR", "MISSING"] = "CONFIRMED"
    notes: str = Field(default="", max_length=1000)


# ---------------------------------------------------------------------------
# 1. AI Scope Creep Detector
# ---------------------------------------------------------------------------


class ScopeCreepRequest(BaseModel):
    project_name: str | None = Field(default=None, max_length=120)
    original_request: str = Field(..., description="Original baseline client request")
    updated_request: str = Field(..., description="Updated or revised client request")
    baseline_confirmed: list[str] = Field(default_factory=list, max_length=100)

    @field_validator("original_request")
    @classmethod
    def validate_original(cls, value: str) -> str:
        return _validate_request_text(value, "original_request")

    @field_validator("updated_request")
    @classmethod
    def validate_updated(cls, value: str) -> str:
        return _validate_request_text(value, "updated_request")

    @field_validator("project_name")
    @classmethod
    def clean_project_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class ScopeAdditionItem(BaseModel):
    id: str
    title: str
    description: str
    category: RequirementCategory
    impact: ImpactLevel
    supporting_quote: str
    effort_delta_estimate: str
    is_ai_estimate: bool = True


class ScopeExpansionItem(BaseModel):
    id: str
    title: str
    description: str
    original_quote: str
    updated_quote: str
    impact: ImpactLevel
    effort_delta_estimate: str
    is_ai_estimate: bool = True


class ScopeRemovalItem(BaseModel):
    id: str
    title: str
    description: str
    original_quote: str | None = None


class ScopeCreepResponse(BaseModel):
    project_name: str
    scope_creep_detected: bool
    scope_creep_score: int = Field(..., ge=0, le=100)
    severity: CreepSeverity
    summary: str
    added_work: list[ScopeAdditionItem] = Field(default_factory=list)
    expanded_requirements: list[ScopeExpansionItem] = Field(default_factory=list)
    removed_or_deferred: list[ScopeRemovalItem] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    rejected_unverified_count: int = Field(default=0, ge=0)
    change_report_markdown: str
    estimate_disclaimer: str


# ---------------------------------------------------------------------------
# 2. AI Project Timeline Estimator
# ---------------------------------------------------------------------------


class TimelineRequest(BaseModel):
    project_name: str = Field(default="Untitled Project Scope", min_length=1, max_length=120)
    project_request: str = Field(..., description="Original client request text")
    client_response: str | None = Field(default=None, max_length=15000)
    confirmed_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    unclear_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    explicit_deadlines: list[str] = Field(default_factory=list)
    team_size: int = Field(default=1, ge=1, le=20)
    hours_per_day: float = Field(default=6.0, ge=1.0, le=12.0)

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value: str) -> str:
        return _validate_request_text(value, "project_request")


class TimelineTask(BaseModel):
    task_id: str
    phase: str
    title: str
    description: str
    linked_requirement_id: str | None = None
    linked_requirement_title: str | None = None
    evidence_quote: str | None = None
    estimated_hours: float = Field(..., gt=0)
    estimated_days: float = Field(..., gt=0)
    dependencies: list[str] = Field(default_factory=list)
    readiness_note: Literal["READY", "NEEDS_CLARIFICATION"] = "READY"
    is_ai_estimate: bool = True


class TimelinePhaseSummary(BaseModel):
    phase: str
    task_count: int
    total_hours: float
    estimated_days: float


class TimelineResponse(BaseModel):
    project_name: str
    tasks: list[TimelineTask] = Field(default_factory=list)
    phases: list[TimelinePhaseSummary] = Field(default_factory=list)
    total_estimated_hours: float = Field(..., ge=0)
    estimated_calendar_days: float = Field(..., ge=0)
    estimated_weeks: float = Field(..., ge=0)
    critical_path_task_ids: list[str] = Field(default_factory=list)
    client_stated_deadlines: list[str] = Field(default_factory=list)
    timeline_risks: list[str] = Field(default_factory=list)
    estimate_disclaimer: str


# ---------------------------------------------------------------------------
# 3. Smart Budget & Cost Estimator
# ---------------------------------------------------------------------------


class BudgetTaskInput(BaseModel):
    task_id: str = Field(..., min_length=1, max_length=60)
    title: str = Field(..., min_length=1, max_length=240)
    phase: str = Field(default="Implementation", min_length=1, max_length=100)
    estimated_hours: float = Field(..., gt=0, le=5000)
    linked_requirement_id: str | None = Field(default=None, max_length=80)
    evidence_quote: str | None = Field(default=None, max_length=1000)
    is_additional_scope: bool = False


class BudgetRequest(BaseModel):
    project_name: str = Field(default="Untitled Project Scope", min_length=1, max_length=120)
    hourly_rate: float = Field(..., gt=0, le=2000)
    currency: Literal["USD", "EUR", "GBP", "INR", "CAD", "AUD"] = "USD"
    contingency_percent: float = Field(default=15.0, ge=0.0, le=50.0)
    tasks: list[BudgetTaskInput] = Field(default_factory=list)
    confirmed_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    client_stated_budget_notes: list[str] = Field(default_factory=list)


class BudgetLineItem(BaseModel):
    task_id: str
    title: str
    phase: str
    estimated_hours: float
    hourly_rate: float
    estimated_cost: float
    is_additional_scope: bool
    linked_requirement_id: str | None = None
    evidence_quote: str | None = None
    is_ai_estimate: bool = True


class BudgetResponse(BaseModel):
    project_name: str
    currency: str
    hourly_rate: float
    contingency_percent: float
    base_hours: float
    additional_scope_hours: float
    total_hours: float
    base_cost: float
    additional_scope_cost: float
    subtotal_cost: float
    contingency_cost: float
    total_estimated_cost: float
    estimated_range_low: float
    estimated_range_high: float
    client_approved_budget_status: str
    line_items: list[BudgetLineItem] = Field(default_factory=list)
    estimate_disclaimer: str


# ---------------------------------------------------------------------------
# 4. AI Requirement Change Tracker
# ---------------------------------------------------------------------------


class RequirementVersionInput(BaseModel):
    version_label: str = Field(..., min_length=1, max_length=80)
    content: str = Field(..., description="Full requirement text for this version")

    @field_validator("version_label")
    @classmethod
    def clean_label(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("version_label cannot be empty.")
        return cleaned

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        return _validate_request_text(value, "version content")


class ChangeTrackerRequest(BaseModel):
    project_name: str | None = Field(default=None, max_length=120)
    versions: list[RequirementVersionInput] = Field(..., min_length=2, max_length=6)


class TrackedChangeItem(BaseModel):
    id: str
    change_type: Literal["ADDED", "REMOVED", "MODIFIED"]
    from_version: str
    to_version: str
    title: str
    description: str
    previous_quote: str | None = None
    updated_quote: str | None = None
    impact: ImpactLevel = ImpactLevel.MEDIUM


class VersionTransitionSummary(BaseModel):
    from_version: str
    to_version: str
    added_count: int
    removed_count: int
    modified_count: int
    unchanged_titles: list[str] = Field(default_factory=list)
    summary: str


class ChangeTrackerResponse(BaseModel):
    project_name: str
    version_count: int
    transitions: list[VersionTransitionSummary] = Field(default_factory=list)
    changes: list[TrackedChangeItem] = Field(default_factory=list)
    total_added: int
    total_removed: int
    total_modified: int
    rejected_unverified_count: int = 0
    changelog_markdown: str


# ---------------------------------------------------------------------------
# 5. Professional Proposal Generator + PDF Export
# ---------------------------------------------------------------------------


class ProposalRequest(BaseModel):
    project_name: str = Field(default="Untitled Project Scope", min_length=1, max_length=120)
    project_request: str = Field(..., description="Original client request text")
    client_response: str | None = Field(default=None, max_length=15000)
    confirmed_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    unclear_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    missing_information_titles: list[str] = Field(default_factory=list)
    project_brief: ProjectBrief
    timeline_summary: str | None = Field(default=None, max_length=3000)
    budget_summary: str | None = Field(default=None, max_length=3000)
    prepared_by: str = Field(default="Delivery Team", min_length=1, max_length=120)
    client_name: str = Field(default="Client", min_length=1, max_length=120)
    validity_days: int = Field(default=14, ge=1, le=180)

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value: str) -> str:
        return _validate_request_text(value, "project_request")


class ProposalDocument(BaseModel):
    title: str
    prepared_by: str
    client_name: str
    validity_days: int
    executive_summary: str
    scope_overview: str
    confirmed_deliverables: list[str] = Field(default_factory=list)
    in_scope_requirements: list[str] = Field(default_factory=list)
    exclusions: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    timeline_section: str
    budget_section: str
    acceptance_criteria: list[str] = Field(default_factory=list)
    next_steps: list[str] = Field(default_factory=list)
    estimate_disclaimer: str


class ProposalResponse(BaseModel):
    proposal: ProposalDocument
    markdown: str


# ---------------------------------------------------------------------------
# 6. Requirement Traceability Matrix (RTM)
# ---------------------------------------------------------------------------


class TraceabilityRequest(BaseModel):
    project_name: str = Field(default="Untitled Project Scope", min_length=1, max_length=120)
    confirmed_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    unclear_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    deliverables_checklist: list[DeliverableChecklistInput] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    timeline_task_titles: list[str] = Field(default_factory=list)


class TraceabilityRow(BaseModel):
    trace_id: str
    source_requirement_id: str
    title: str
    category: RequirementCategory
    approval_status: Literal["CLIENT_CONFIRMED", "NEEDS_CLARIFICATION"]
    original_quotation: str
    quote_source: QuoteSource
    linked_deliverable: str
    implementation_status: Literal["Not Started", "In Progress", "Ready for QA", "Blocked"]
    testing_criteria: str
    testing_criteria_source: Literal["CLIENT_STATED", "AI_SUGGESTED_UNAPPROVED"]
    priority: ImpactLevel


class TraceabilityResponse(BaseModel):
    project_name: str
    rows: list[TraceabilityRow] = Field(default_factory=list)
    confirmed_count: int
    needs_clarification_count: int
    evidence_coverage_percent: float


# ---------------------------------------------------------------------------
# 7. AI Project Negotiation Assistant
# ---------------------------------------------------------------------------


class NegotiationRequest(BaseModel):
    project_name: str = Field(default="Untitled Project Scope", min_length=1, max_length=120)
    project_request: str = Field(..., description="Original client request text")
    client_response: str | None = Field(default=None, max_length=15000)
    tone: NegotiationTone = NegotiationTone.COLLABORATIVE
    focus_scenario: NegotiationFocus = NegotiationFocus.FULL_PACKAGE
    unclear_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)
    clarification_questions: list[str] = Field(default_factory=list)
    scope_creep_summary: str | None = Field(default=None, max_length=2500)
    estimated_timeline_note: str | None = Field(default=None, max_length=1500)
    estimated_budget_note: str | None = Field(default=None, max_length=1500)
    sender_name: str = Field(default="Project Lead", min_length=1, max_length=120)
    client_name: str = Field(default="Client", min_length=1, max_length=120)

    @field_validator("project_request")
    @classmethod
    def validate_project_request(cls, value: str) -> str:
        return _validate_request_text(value, "project_request")


class NegotiationDraft(BaseModel):
    id: str
    category: Literal[
        "clarification_email",
        "scope_negotiation",
        "deadline_negotiation",
        "client_message",
    ]
    title: str
    subject: str | None = None
    body: str
    purpose: str


class NegotiationResponse(BaseModel):
    project_name: str
    tone: NegotiationTone
    drafts: list[NegotiationDraft] = Field(default_factory=list)
    referenced_quotes: list[str] = Field(default_factory=list)
    negotiation_tips: list[str] = Field(default_factory=list)
    policy_note: str
