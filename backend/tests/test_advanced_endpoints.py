import base64
from fastapi.testclient import TestClient

from app.core.rate_limit import get_rate_limiter
from app.main import create_app
from app.routes.advanced import get_advanced_service
from app.routes.chat import get_chatbot_service
from app.routes.voice import get_voice_service
from app.services.advanced_service import AdvancedScopeService
from app.services.chat_service import ScopeChatbotService
from app.services.voice_service import ScopeVoiceAgentService
from tests.test_advanced_modules import (
    FakeAdvancedAIProvider,
    FakeChatAIProvider,
    FakeVoiceAIProvider,
)


def _create_client() -> TestClient:
    get_rate_limiter().reset()
    app = create_app()
    app.dependency_overrides[get_advanced_service] = lambda: AdvancedScopeService(
        ai_provider=FakeAdvancedAIProvider()
    )
    app.dependency_overrides[get_chatbot_service] = lambda: ScopeChatbotService(
        ai_provider=FakeChatAIProvider()
    )
    app.dependency_overrides[get_voice_service] = lambda: ScopeVoiceAgentService(
        ai_provider=FakeVoiceAIProvider()
    )
    return TestClient(app)


def test_advanced_scope_creep_endpoint():
    client = _create_client()
    res = client.post(
        "/advanced/scope-creep",
        json={
            "project_name": "Portal MVP",
            "original_request": "Build a portal for monthly PDF reports and launch ASAP.",
            "updated_request": "Build a portal for weekly CSV and PDF reports and add Stripe recurring billing.",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["scope_creep_detected"] is True
    assert len(body["added_work"]) == 1


def test_advanced_budget_endpoint_and_validation():
    client = _create_client()
    bad = client.post("/advanced/budget", json={"project_name": "P", "hourly_rate": -5})
    assert bad.status_code == 422

    ok = client.post(
        "/advanced/budget",
        json={
            "project_name": "Portal MVP",
            "hourly_rate": 80,
            "currency": "USD",
            "contingency_percent": 10,
            "tasks": [
                {
                    "task_id": "T-1",
                    "title": "Core API",
                    "phase": "Backend",
                    "estimated_hours": 10,
                    "is_additional_scope": False,
                }
            ],
        },
    )
    assert ok.status_code == 200
    assert ok.json()["total_estimated_cost"] == 880.0


def test_advanced_proposal_pdf_endpoint():
    client = _create_client()
    res = client.post(
        "/advanced/proposal/pdf",
        json={
            "title": "Project Scope Proposal: Portal MVP",
            "prepared_by": "Acme Studio",
            "client_name": "Beta Corp",
            "validity_days": 14,
            "executive_summary": "Executive summary text.",
            "scope_overview": "Scope overview text.",
            "confirmed_deliverables": ["Client Portal"],
            "in_scope_requirements": ["PDF downloads"],
            "exclusions": ["Mobile app"],
            "assumptions": ["Client supplies branding"],
            "timeline_section": "Est. 3 weeks",
            "budget_section": "Est. USD 3,000",
            "acceptance_criteria": ["To be confirmed"],
            "next_steps": ["Confirm open items"],
            "estimate_disclaimer": "Estimate only.",
        },
    )
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert res.content.startswith(b"%PDF-1.4")


def test_chat_and_voice_endpoints():
    client = _create_client()
    chat_res = client.post(
        "/chat",
        json={
            "message": "What is confirmed?",
            "history": [],
            "context": {
                "project_name": "Portal MVP",
                "original_request": "Build a web portal to download monthly PDF reports and launch ASAP.",
            },
        },
    )
    assert chat_res.status_code == 200
    assert chat_res.json()["cited_quotes"] == ["download monthly PDF reports"]

    audio_b64 = base64.b64encode(b"RIFF0000WAVEfmt_dummy_audio_bytes").decode("ascii")
    trans_res = client.post(
        "/voice/transcribe",
        json={"audio_base64": audio_b64, "filename": "note.webm", "mime_type": "audio/webm"},
    )
    assert trans_res.status_code == 200
    assert "July 10" in trans_res.json()["transcript"]

    voice_res = client.post(
        "/voice/agent",
        json={
            "persona": "scope_briefer",
            "transcript": "Brief me on the project.",
            "history": [],
            "context": {
                "project_name": "Portal MVP",
                "original_request": "Build a web portal to download monthly PDF reports and launch ASAP.",
            },
        },
    )
    assert voice_res.status_code == 200
    assert voice_res.json()["cited_quotes"] == ["download monthly PDF reports"]

