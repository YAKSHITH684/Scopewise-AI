from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.rate_limit import get_rate_limiter
from app.main import create_app
from app.models.schemas import (
    ClarificationQuestion,
    ImpactLevel,
    QuestionPriority,
    QuestionsRequest,
    QuoteSource,
    RawAIExtractionResponse,
    RawBriefData,
    RawExtractedRequirement,
    RawMissingItem,
    RawQuestionItem,
    RequirementCategory,
)
from app.routes.analysis import get_analyzer_service
from app.services.analyzer_service import ScopeAnalyzerService


class FakeAIProvider:
    async def extract_analysis(
        self,
        original_request: str,
        client_response: str | None = None,
        project_name: str | None = None,
    ) -> RawAIExtractionResponse:
        reqs = [
            RawExtractedRequirement(
                id="req-1",
                title="Client Login & Reports",
                description="Users can log in and download monthly PDF reports.",
                label="CONFIRMED",
                category=RequirementCategory.FEATURE,
                supporting_quote="log in and download monthly PDF reports",
                source=QuoteSource.ORIGINAL_REQUEST,
            ),
            RawExtractedRequirement(
                id="req-2",
                title="ASAP Timeline",
                description="Target launch expressed as ASAP.",
                label="UNCLEAR",
                category=RequirementCategory.DEADLINE,
                supporting_quote="launch ASAP",
                source=QuoteSource.ORIGINAL_REQUEST,
                ambiguity_reason="ASAP is not an actionable calendar date.",
                vague_terms=["ASAP"],
            ),
            # Include an unsupported quote to verify the endpoint strips hallucinations
            RawExtractedRequirement(
                id="req-fake",
                title="Hallucinated Blockchain Auth",
                description="Should be rejected by verifier",
                label="CONFIRMED",
                category=RequirementCategory.FEATURE,
                supporting_quote="use Ethereum wallet login",
                source=QuoteSource.ORIGINAL_REQUEST,
            ),
        ]

        missing = [
            RawMissingItem(
                id="miss-1",
                title="Acceptance Criteria",
                description="No explicit completion or QA sign-off criteria provided.",
                category=RequirementCategory.ACCEPTANCE_CRITERIA,
                impact=ImpactLevel.HIGH,
            )
        ]

        if client_response and "June 15" in client_response:
            reqs.append(
                RawExtractedRequirement(
                    id="req-3",
                    title="Confirmed Launch Date",
                    description="Launch on June 15.",
                    label="CONFIRMED",
                    category=RequirementCategory.DEADLINE,
                    supporting_quote="Target launch is June 15",
                    source=QuoteSource.CLIENT_RESPONSE,
                )
            )

        return RawAIExtractionResponse(
            requirements=reqs,
            missing_information=missing,
            conflicts=[],
            clarification_questions=[
                RawQuestionItem(
                    id="q-1",
                    priority=QuestionPriority.MUST_ASK,
                    question="What is your exact target launch date?",
                    rationale="Replaces ASAP with a schedulable milestone.",
                    related_gap="ASAP Timeline",
                ),
                RawQuestionItem(
                    id="q-2",
                    priority=QuestionPriority.SHOULD_ASK,
                    question="What file size limit should apply to PDF uploads?",
                    rationale="Affects storage and upload limits.",
                    related_gap="Client Login & Reports",
                ),
            ],
            brief=RawBriefData(
                project_overview="Client requested a web portal for authenticated PDF report downloads.",
                objectives=["Enable self-service monthly PDF report access for clients"],
                constraints=[],
                deadlines=["June 15"] if (client_response and "June 15" in client_response) else [],
                responsibilities=[],
                acceptance_criteria=[],
            ),
        )

    async def generate_questions(
        self,
        payload: QuestionsRequest,
    ) -> list[ClarificationQuestion]:
        return [
            ClarificationQuestion(
                id="q-10",
                priority=QuestionPriority.MUST_ASK,
                question="Who is responsible for hosting and domain setup?",
                rationale="Clarifies infrastructure ownership.",
                related_gap="Responsibilities",
            ),
            ClarificationQuestion(
                id="q-11",
                priority=QuestionPriority.NICE_TO_HAVE,
                question="Do you have existing brand guidelines?",
                rationale="Speeds up visual styling.",
                related_gap="Design",
            ),
        ]


def _create_test_client() -> TestClient:
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_analyzer_service] = lambda: ScopeAnalyzerService(
        ai_provider=FakeAIProvider()
    )
    return TestClient(app)


def test_health_endpoint():
    client = _create_test_client()
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["service"] == "scopewise-ai-backend"


def test_analyze_endpoint_verifies_quotes_and_rejects_hallucinations():
    client = _create_test_client()
    res = client.post(
        "/analyze",
        json={
            "project_name": "Portal MVP",
            "project_request": "We need a web portal where clients can log in and download monthly PDF reports and launch ASAP.",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["project_name"] == "Portal MVP"
    assert len(data["confirmed_requirements"]) == 1
    assert data["confirmed_requirements"][0]["supporting_quote"] == "log in and download monthly PDF reports"
    assert len(data["unclear_requirements"]) == 1
    assert data["verification_summary"]["rejected_count"] == 1
    assert data["project_brief"]["deadlines"] == ["To be confirmed"]
    assert data["project_brief"]["acceptance_criteria"] == ["To be confirmed"]
    assert "ASAP" in data["vague_expressions"]


def test_answer_endpoint_updates_analysis_with_source_attribution():
    client = _create_test_client()
    res = client.post(
        "/answer",
        json={
            "project_name": "Portal MVP",
            "original_request": "We need a web portal where clients can log in and download monthly PDF reports and launch ASAP.",
            "client_response": "Target launch is June 15 and we will provide brand assets.",
        },
    )
    assert res.status_code == 200
    data = res.json()
    sources = {r["title"]: r["source"] for r in data["confirmed_requirements"]}
    assert sources["Client Login & Reports"] == "original_request"
    assert sources["Confirmed Launch Date"] == "client_response"
    assert data["project_brief"]["deadlines"] != ["To be confirmed"]


def test_questions_endpoint_returns_prioritized_counts():
    client = _create_test_client()
    res = client.post(
        "/questions",
        json={
            "project_request": "We need a modern simple client dashboard built quickly.",
            "missing_information": ["Responsibilities"],
            "unclear_requirements": ["Timeline"],
            "conflicts": [],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["counts_by_priority"]["MUST_ASK"] == 1
    assert data["counts_by_priority"]["NICE_TO_HAVE"] == 1


def test_validation_rejects_short_request():
    client = _create_test_client()
    res = client.post("/analyze", json={"project_request": "Too short"})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


def test_rate_limiter_enforces_429_when_limit_exceeded(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_REQUESTS", "2")
    monkeypatch.setenv("RATE_LIMIT_WINDOW_SECONDS", "60")
    get_settings.cache_clear()
    get_rate_limiter().reset()

    try:
        client = _create_test_client()
        payload = {
            "project_request": "We need a web portal where clients can log in and download monthly PDF reports and launch ASAP."
        }
        assert client.post("/analyze", json=payload).status_code == 200
        assert client.post("/analyze", json=payload).status_code == 200
        third = client.post("/analyze", json=payload)
        assert third.status_code == 429
        assert "Retry-After" in third.headers
        assert third.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    finally:
        monkeypatch.delenv("RATE_LIMIT_REQUESTS", raising=False)
        monkeypatch.delenv("RATE_LIMIT_WINDOW_SECONDS", raising=False)
        get_settings.cache_clear()
        get_rate_limiter().reset()


def test_missing_groq_key_returns_503_when_using_real_provider(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "")
    get_settings.cache_clear()
    get_rate_limiter().reset()

    try:
        app = create_app()
        client = TestClient(app)
        res = client.post(
            "/analyze",
            json={
                "project_request": "We need a web portal where clients can log in and download monthly PDF reports."
            },
        )
        assert res.status_code == 503
        assert res.json()["error"]["code"] == "AI_NOT_CONFIGURED"
    finally:
        get_settings.cache_clear()
