from __future__ import annotations

import json
from typing import Any, Protocol

from app.models.chat_schemas import ChatRequest, ChatResponse
from app.models.schemas import QuoteSource
from app.services.groq_client import GroqAIProvider, _clamp_str, _coerce_str_list
from app.services.quotation_verifier import find_verified_quote

SYSTEM_PROMPT_CHATBOT = """You are the ScopeWise AI Scope Assistant — an evidence-based software project scoping advisor.

CRITICAL RULES:
1. NEVER fabricate confirmed requirements, deadlines, budgets, acceptance criteria, or client quotes.
2. Clearly distinguish:
   - Client-Confirmed Facts (supported by exact quotes in the provided request/response)
   - Unclear / Ambiguous Statements
   - Missing Information (gaps)
   - AI Suggestions / Estimates (explicitly framed as recommendations, not client commitments)
3. Whenever you cite client wording, include the exact verbatim substring in "cited_quotes".
4. If no project context has been analyzed yet, help the user write a structured client request, spot missing details, or explain ScopeWise AI workflows.
5. Keep replies concise, structured, practical, and directly helpful to freelancers/product teams.

Return ONLY valid JSON matching:
{
  "reply": "Clear, structured assistant response",
  "cited_quotes": ["EXACT verbatim substring from original_request or client_response"],
  "suggested_followups": ["Follow-up question 1", "Follow-up question 2"]
}"""


class ChatAIProvider(Protocol):
    async def answer_chat(self, request: ChatRequest) -> dict[str, Any]: ...


class GroqChatAIProvider:
    """Groq-backed stateless chatbot provider."""

    def __init__(self, groq_provider: GroqAIProvider | None = None) -> None:
        self._groq = groq_provider or GroqAIProvider()

    async def answer_chat(self, request: ChatRequest) -> dict[str, Any]:
        context_block = "No active project analysis loaded yet."
        if request.context is not None:
            ctx = request.context
            context_block = json.dumps(
                {
                    "project_name": ctx.project_name,
                    "original_request": ctx.original_request,
                    "client_response": ctx.client_response,
                    "confirmed_requirements": [r.model_dump() for r in ctx.confirmed_requirements],
                    "unclear_requirements": [r.model_dump() for r in ctx.unclear_requirements],
                    "missing_information": ctx.missing_information,
                    "conflicts": ctx.conflicts,
                    "scope_risk_summary": ctx.scope_risk_summary,
                    "readiness_summary": ctx.readiness_summary,
                    "clarification_questions": ctx.clarification_questions,
                    "project_brief": ctx.project_brief.model_dump() if ctx.project_brief else None,
                },
                indent=2,
            )

        history_lines = [
            f"{msg.role.upper()}: {msg.content}"
            for msg in request.history[-10:]
        ]
        user_prompt = (
            f"=== Active Project Analysis Context ===\n{context_block}\n\n"
            + (
                f"=== Recent Conversation ===\n" + "\n".join(history_lines) + "\n\n"
                if history_lines
                else ""
            )
            + f"=== User Question ===\n{request.message}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_CHATBOT, user_prompt)
        return {
            "reply": _clamp_str(
                raw.get("reply"),
                "I could not generate a response for that question. Please try rephrasing.",
                2,
                6000,
            ),
            "cited_quotes": _coerce_str_list(raw.get("cited_quotes")),
            "suggested_followups": _coerce_str_list(raw.get("suggested_followups"))[:3],
        }


class ScopeChatbotService:
    """Evidence-grounded ScopeWise AI Chatbot service."""

    def __init__(self, ai_provider: ChatAIProvider | None = None) -> None:
        self.ai_provider = ai_provider or GroqChatAIProvider()

    async def chat(self, request: ChatRequest) -> ChatResponse:
        raw = await self.ai_provider.answer_chat(request)

        verified_quotes: list[str] = []
        if request.context is not None:
            for quote in raw.get("cited_quotes", []):
                match = find_verified_quote(
                    quote=quote,
                    preferred_source=QuoteSource.ORIGINAL_REQUEST,
                    original_request=request.context.original_request,
                    client_response=request.context.client_response,
                )
                if match is not None and match.exact_slice not in verified_quotes:
                    verified_quotes.append(match.exact_slice)

        grounding_note = (
            f"Grounded in active analysis for '{request.context.project_name}' "
            f"({len(request.context.confirmed_requirements)} confirmed, "
            f"{len(request.context.unclear_requirements)} unclear, "
            f"{len(request.context.missing_information)} missing)."
            if request.context is not None
            else "General scoping mode (no analyzed project attached yet)."
        )

        followups = raw.get("suggested_followups") or (
            [
                "Which requirements are safe to start building now?",
                "Draft a short email to clarify the missing items",
                "What are the biggest scope creep risks here?",
            ]
            if request.context is not None
            else [
                "What should I ask a client before giving a fixed quote?",
                "How do I spot scope creep early?",
            ]
        )

        return ChatResponse(
            reply=raw["reply"],
            cited_quotes=verified_quotes,
            suggested_followups=followups,
            grounding_note=grounding_note,
        )
