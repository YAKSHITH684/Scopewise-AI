import pytest
from pydantic import ValidationError

from app.models.advanced_schemas import (
    BudgetRequest,
    BudgetTaskInput,
    ChangeTrackerRequest,
    CreepSeverity,
    DeliverableChecklistInput,
    NegotiationRequest,
    ProposalRequest,
    RequirementEvidenceInput,
    RequirementVersionInput,
    ScopeCreepRequest,
    TimelineRequest,
    TraceabilityRequest,
)
from app.models.chat_schemas import ChatAnalysisContext, ChatMessage, ChatRequest
from app.models.schemas import ProjectBrief, QuoteSource, RequirementCategory
from app.models.voice_schemas import (
    VoiceAgentPersona,
    VoiceAgentTurnRequest,
    VoiceTranscribeRequest,
)
from app.services.advanced_prompts import (
    normalize_change_tracker_dict,
    normalize_negotiation_dict,
    normalize_proposal_dict,
    normalize_scope_creep_dict,
    normalize_timeline_dict,
    normalize_traceability_dict,
)
from app.services.advanced_service import AdvancedScopeService
from app.services.budget_calculator import calculate_smart_budget
from app.services.chat_service import ScopeChatbotService
from app.services.pdf_generator import generate_proposal_pdf
from app.services.voice_service import ScopeVoiceAgentService


class FakeAdvancedAIProvider:
    async def detect_scope_creep(self, request: ScopeCreepRequest) -> dict:
        return normalize_scope_creep_dict(
            {
                "summary": "Client added Stripe billing while original scope only asked for PDF portal.",
                "added_work": [
                    {
                        "id": "add-1",
                        "title": "Stripe Recurring Billing",
                        "description": "Added subscription payments",
                        "category": "feature",
                        "impact": "HIGH",
                        "supporting_quote": "add Stripe recurring billing",
                        "effort_delta_estimate": "Est. +16 hrs",
                    },
                    {
                        "id": "add-fake",
                        "title": "Hallucinated Mobile App",
                        "description": "Not in updated request",
                        "category": "deliverable",
                        "impact": "HIGH",
                        "supporting_quote": "build a native Apple Watch app",
                        "effort_delta_estimate": "Est. +40 hrs",
                    },
                ],
                "expanded_requirements": [
                    {
                        "id": "exp-1",
                        "title": "Report Export Scope",
                        "description": "Expanded from monthly PDF reports to weekly CSV + PDF exports",
                        "original_quote": "monthly PDF reports",
                        "updated_quote": "weekly CSV and PDF reports",
                        "impact": "MEDIUM",
                        "effort_delta_estimate": "Est. +6 hrs",
                    }
                ],
                "removed_or_deferred": [],
                "recommended_actions": ["Issue a change order for Stripe billing before sprint 2."],
            }
        )

    async def estimate_timeline(self, request: TimelineRequest) -> dict:
        return normalize_timeline_dict(
            {
                "tasks": [
                    {
                        "task_id": "T-1",
                        "phase": "Core Backend & Data",
                        "title": "Implement client auth & PDF endpoint",
                        "description": "Build auth and report download API",
                        "linked_requirement_id": "req-1",
                        "estimated_hours": 12,
                        "dependencies": [],
                        "readiness_note": "READY",
                    },
                    {
                        "task_id": "T-2",
                        "phase": "Frontend & UI",
                        "title": "Clarify and style modern dashboard",
                        "description": "Build UI after visual criteria are agreed",
                        "linked_requirement_id": "req-2",
                        "estimated_hours": 6,
                        "dependencies": ["T-1"],
                        "readiness_note": "NEEDS_CLARIFICATION",
                    },
                ],
                "timeline_risks": ["Visual design criteria are still vague."],
            }
        )

    async def compare_versions(
        self, from_label: str, from_text: str, to_label: str, to_text: str
    ) -> dict:
        return normalize_change_tracker_dict(
            {
                "summary": "Added Stripe billing and dropped fax integration.",
                "unchanged_titles": ["Client PDF Portal"],
                "changes": [
                    {
                        "id": "c-1",
                        "change_type": "ADDED",
                        "title": "Stripe Billing",
                        "description": "New billing requirement",
                        "updated_quote": "add Stripe billing",
                        "impact": "HIGH",
                    },
                    {
                        "id": "c-2",
                        "change_type": "REMOVED",
                        "title": "Legacy Fax Export",
                        "description": "Removed from v2",
                        "previous_quote": "legacy fax export",
                        "impact": "LOW",
                    },
                    {
                        "id": "c-fake",
                        "change_type": "ADDED",
                        "title": "Fake Blockchain",
                        "description": "Should be rejected",
                        "updated_quote": "integrate Dogecoin mining",
                        "impact": "HIGH",
                    },
                ],
            }
        )

    async def generate_proposal(self, request: ProposalRequest) -> dict:
        return normalize_proposal_dict(
            {
                "executive_summary": "Proposal for delivering the verified client portal MVP.",
                "scope_overview": "Includes client login and PDF report downloads.",
                "confirmed_deliverables": ["Client Web Portal"],
                "in_scope_requirements": ["Client Login & PDF Downloads"],
                "exclusions": ["Unclear UI polish criteria pending client alignment"],
                "assumptions": ["Client supplies branding assets before UI build."],
                "timeline_section": request.timeline_summary or "To be confirmed pending clarification.",
                "budget_section": request.budget_summary or "To be confirmed pending clarification.",
                "acceptance_criteria": ["Should be overridden if client gave none"],
                "next_steps": ["Approve scope and confirm open questions."],
            }
        )

    async def map_traceability(self, request: TraceabilityRequest) -> dict:
        return normalize_traceability_dict(
            {
                "mappings": [
                    {
                        "source_requirement_id": "req-1",
                        "linked_deliverable": "Client Web Portal",
                        "testing_criteria": "Verify authenticated user downloads monthly PDF report.",
                        "priority": "HIGH",
                    }
                ]
            }
        )

    async def generate_negotiation(self, request: NegotiationRequest) -> dict:
        return normalize_negotiation_dict(
            {
                "drafts": [
                    {
                        "id": "d-1",
                        "category": "clarification_email",
                        "title": "Clarification Email",
                        "subject": "Quick scope questions before kickoff",
                        "body": "Hi Client, could you clarify what 'ASAP' means in calendar dates?",
                        "purpose": "Resolve ambiguous timeline",
                    }
                ],
                "referenced_quotes": ["launch ASAP", "nonexistent quote"],
                "negotiation_tips": ["Anchor timeline estimates to written kickoff dates."],
            }
        )


def _run_sync(coro):
    try:
        coro.send(None)
    except StopIteration as exc:
        return exc.value
    raise RuntimeError("Unexpected pending await in FakeAdvancedAIProvider test")


def _sample_evidence():
    confirmed = [
        RequirementEvidenceInput(
            id="req-1",
            title="Client Login & PDF Reports",
            description="Clients log in and download monthly PDF reports",
            category=RequirementCategory.FEATURE,
            supporting_quote="log in and download monthly PDF reports",
            source=QuoteSource.ORIGINAL_REQUEST,
            label="CONFIRMED",
        )
    ]
    unclear = [
        RequirementEvidenceInput(
            id="req-2",
            title="ASAP Modern UI",
            description="Vague UI & timeline phrasing",
            category=RequirementCategory.DEADLINE,
            supporting_quote="launch ASAP",
            source=QuoteSource.ORIGINAL_REQUEST,
            label="UNCLEAR",
        )
    ]
    return confirmed, unclear


def test_scope_creep_detector_verifies_quotes_and_rejects_hallucinations():
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    req = ScopeCreepRequest(
        project_name="Portal MVP",
        original_request="Build a web portal to download monthly PDF reports and launch ASAP.",
        updated_request="Build a web portal to download weekly CSV and PDF reports, and add Stripe recurring billing.",
    )
    res = _run_sync(service.detect_scope_creep(req))
    assert res.scope_creep_detected is True
    assert res.rejected_unverified_count == 1
    assert len(res.added_work) == 1
    assert res.added_work[0].supporting_quote == "add Stripe recurring billing"
    assert len(res.expanded_requirements) == 1
    assert res.severity in {CreepSeverity.MODERATE, CreepSeverity.HIGH}


def test_timeline_estimator_preserves_evidence_and_computes_critical_path():
    confirmed, unclear = _sample_evidence()
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    res = _run_sync(
        service.estimate_timeline(
            TimelineRequest(
                project_name="Portal MVP",
                project_request="Clients log in and download monthly PDF reports and launch ASAP.",
                confirmed_requirements=confirmed,
                unclear_requirements=unclear,
                explicit_deadlines=["To be confirmed"],
                team_size=2,
                hours_per_day=6.0,
            )
        )
    )
    assert res.total_estimated_hours == 18.0
    assert res.critical_path_task_ids == ["T-1", "T-2"]
    assert res.estimated_calendar_days == 3.0  # 18 / 6 = 3 days on critical path
    assert res.tasks[0].evidence_quote == "log in and download monthly PDF reports"
    assert res.tasks[1].readiness_note == "NEEDS_CLARIFICATION"
    assert res.client_stated_deadlines == ["To be confirmed"]


def test_smart_budget_calculator_computes_base_additional_and_contingency():
    confirmed, _ = _sample_evidence()
    res = calculate_smart_budget(
        BudgetRequest(
            project_name="Portal MVP",
            hourly_rate=100.0,
            currency="USD",
            contingency_percent=15.0,
            tasks=[
                BudgetTaskInput(
                    task_id="T-1",
                    title="Core Portal",
                    phase="Backend",
                    estimated_hours=20.0,
                    linked_requirement_id="req-1",
                    evidence_quote="log in and download monthly PDF reports",
                    is_additional_scope=False,
                ),
                BudgetTaskInput(
                    task_id="T-2",
                    title="Stripe Add-on",
                    phase="Change Order",
                    estimated_hours=10.0,
                    is_additional_scope=True,
                ),
            ],
            confirmed_requirements=confirmed,
            client_stated_budget_notes=["To be confirmed"],
        )
    )
    assert res.base_hours == 20.0
    assert res.additional_scope_hours == 10.0
    assert res.base_cost == 2000.0
    assert res.additional_scope_cost == 1000.0
    assert res.subtotal_cost == 3000.0
    assert res.contingency_cost == 450.0
    assert res.total_estimated_cost == 3450.0
    assert "To be confirmed" in res.client_approved_budget_status


def test_change_tracker_verifies_version_quotes():
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    res = _run_sync(
        service.track_changes(
            ChangeTrackerRequest(
                project_name="Portal MVP",
                versions=[
                    RequirementVersionInput(
                        version_label="v1.0",
                        content="Client portal with PDF reports and legacy fax export.",
                    ),
                    RequirementVersionInput(
                        version_label="v2.0",
                        content="Client portal with PDF reports and add Stripe billing.",
                    ),
                ],
            )
        )
    )
    assert res.total_added == 1
    assert res.total_removed == 1
    assert res.rejected_unverified_count == 1
    assert res.changes[0].updated_quote == "add Stripe billing"
    assert res.changes[1].previous_quote == "legacy fax export"


def test_proposal_generator_and_pdf_export():
    confirmed, unclear = _sample_evidence()
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    brief = ProjectBrief(
        project_name="Portal MVP",
        project_overview="Client portal for PDF report downloads.",
        objectives=["Enable self-service PDF downloads"],
        confirmed_deliverables=["Client Web Portal"],
        confirmed_features=["Client Login & PDF Reports"],
        constraints=["To be confirmed"],
        deadlines=["To be confirmed"],
        responsibilities=["To be confirmed"],
        acceptance_criteria=["To be confirmed"],
        unresolved_fields=["Constraints", "Deadlines", "Responsibilities", "Acceptance Criteria"],
    )
    res = _run_sync(
        service.generate_proposal(
            ProposalRequest(
                project_name="Portal MVP",
                project_request="Build a web portal to log in and download monthly PDF reports.",
                confirmed_requirements=confirmed,
                unclear_requirements=unclear,
                missing_information_titles=["Acceptance Criteria"],
                project_brief=brief,
                timeline_summary="Est. 18 hrs (~3 days)",
                budget_summary="Est. USD 3,450",
                prepared_by="Acme Studio",
                client_name="Beta Corp",
            )
        )
    )
    assert res.proposal.acceptance_criteria == ["To be confirmed with client prior to kickoff"]
    assert "Client Web Portal" in res.markdown

    pdf_bytes = generate_proposal_pdf(res.proposal)
    assert pdf_bytes.startswith(b"%PDF-1.4")
    assert b"%%EOF" in pdf_bytes
    assert b"Portal MVP" in pdf_bytes


def test_traceability_matrix_preserves_quotes_and_marks_unapproved_criteria():
    confirmed, unclear = _sample_evidence()
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    res = _run_sync(
        service.build_traceability_matrix(
            TraceabilityRequest(
                project_name="Portal MVP",
                confirmed_requirements=confirmed,
                unclear_requirements=unclear,
                deliverables_checklist=[
                    DeliverableChecklistInput(
                        id="d1", title="Client Web Portal", status="CONFIRMED", notes="Web portal"
                    )
                ],
                acceptance_criteria=["To be confirmed"],
            )
        )
    )
    assert len(res.rows) == 2
    assert res.rows[0].trace_id == "REQ-001"
    assert res.rows[0].approval_status == "CLIENT_CONFIRMED"
    assert res.rows[0].testing_criteria_source == "AI_SUGGESTED_UNAPPROVED"
    assert res.rows[1].implementation_status == "Blocked"
    assert res.evidence_coverage_percent == 100.0


def test_negotiation_assistant_verifies_referenced_quotes():
    _, unclear = _sample_evidence()
    service = AdvancedScopeService(ai_provider=FakeAdvancedAIProvider())
    res = _run_sync(
        service.generate_negotiation_drafts(
            NegotiationRequest(
                project_name="Portal MVP",
                project_request="We need a portal and launch ASAP.",
                unclear_requirements=unclear,
                missing_information=["Acceptance Criteria"],
                clarification_questions=["What is the exact launch date?"],
            )
        )
    )
    assert len(res.drafts) == 1
    assert res.referenced_quotes == ["launch ASAP"]


def test_advanced_input_validation_rejects_invalid_inputs():
    with pytest.raises(ValidationError):
        ScopeCreepRequest(original_request="short", updated_request="also short")

    with pytest.raises(ValidationError):
        BudgetRequest(project_name="P", hourly_rate=0, tasks=[])

    with pytest.raises(ValidationError):
        ChangeTrackerRequest(
            versions=[RequirementVersionInput(version_label="v1", content="Only one version with enough length.")]
        )


class FakeChatAIProvider:
    async def answer_chat(self, request: ChatRequest) -> dict:
        return {
            "reply": "Confirmed scope includes downloading monthly PDF reports; 'ASAP' needs an exact target date.",
            "cited_quotes": [
                "download monthly PDF reports",
                "fabricated quote not in text",
            ],
            "suggested_followups": ["Draft a reply asking for a target launch date"],
        }


def test_chatbot_service_verifies_cited_quotes_and_preserves_grounding():
    confirmed, unclear = _sample_evidence()
    service = ScopeChatbotService(ai_provider=FakeChatAIProvider())
    res = _run_sync(
        service.chat(
            ChatRequest(
                message="What is confirmed right now?",
                history=[ChatMessage(role="user", content="Hi")],
                context=ChatAnalysisContext(
                    project_name="Portal MVP",
                    original_request="Build a web portal to log in and download monthly PDF reports and launch ASAP.",
                    confirmed_requirements=confirmed,
                    unclear_requirements=unclear,
                    missing_information=["Acceptance Criteria"],
                ),
            )
        )
    )
    assert "monthly PDF reports" in res.reply
    assert res.cited_quotes == ["download monthly PDF reports"]
    assert "Portal MVP" in res.grounding_note


class FakeVoiceAIProvider:
    async def transcribe(
        self, audio_bytes: bytes, filename: str, mime_type: str, language: str
    ) -> str:
        assert len(audio_bytes) >= 16
        return "We need email login and target launch on July 10."

    async def respond_turn(self, request: VoiceAgentTurnRequest) -> dict:
        return {
            "spoken_reply": "Got it. You confirmed monthly PDF downloads, while ASAP still needs an exact date.",
            "display_summary": "Confirmed PDF downloads; ASAP timeline remains unclear.",
            "cited_quotes": ["download monthly PDF reports", "fake unverified quote"],
            "captured_scope_notes": ["Target launch July 10 via email login"],
            "next_voice_prompts": ["What are the acceptance criteria?"],
        }


def test_voice_agent_transcribe_and_turn_verification():
    import base64

    confirmed, unclear = _sample_evidence()
    service = ScopeVoiceAgentService(ai_provider=FakeVoiceAIProvider())

    audio_b64 = base64.b64encode(b"RIFF0000WAVEfmt_dummy_audio_bytes").decode("ascii")
    trans = _run_sync(
        service.transcribe_audio(
            VoiceTranscribeRequest(audio_base64=audio_b64, filename="test.webm", mime_type="audio/webm")
        )
    )
    assert "July 10" in trans.transcript

    turn = _run_sync(
        service.handle_turn(
            VoiceAgentTurnRequest(
                persona=VoiceAgentPersona.SCOPE_BRIEFER,
                transcript=trans.transcript,
                context=ChatAnalysisContext(
                    project_name="Portal MVP",
                    original_request="Build a web portal to log in and download monthly PDF reports and launch ASAP.",
                    confirmed_requirements=confirmed,
                    unclear_requirements=unclear,
                    missing_information=["Acceptance Criteria"],
                ),
            )
        )
    )
    assert turn.cited_quotes == ["download monthly PDF reports"]
    assert turn.captured_scope_notes == ["Target launch July 10 via email login"]

    with pytest.raises(ValidationError):
        VoiceTranscribeRequest(audio_base64="not-valid-base64!!!")


