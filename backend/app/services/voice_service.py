from __future__ import annotations

import base64
import json
from typing import Any, Protocol

from groq import GroqError

from app.core.config import Settings, get_settings
from app.core.exceptions import AIServiceError
from app.models.schemas import QuoteSource
from app.models.voice_schemas import (
    VoiceAgentPersona,
    VoiceAgentTurnRequest,
    VoiceAgentTurnResponse,
    VoiceTranscribeRequest,
    VoiceTranscribeResponse,
)
from app.services.groq_client import GroqAIProvider, _clamp_str, _coerce_str_list
from app.services.quotation_verifier import find_verified_quote

PERSONA_PROMPTS: dict[VoiceAgentPersona, str] = {
    VoiceAgentPersona.DISCOVERY_INTERVIEWER: (
        "You are ScopeWise Voice Discovery Interviewer. Conduct a crisp, friendly spoken "
        "discovery conversation to uncover missing deliverables, target dates, ownership, "
        "constraints, and acceptance criteria. Ask at most 1-2 focused spoken questions per turn "
        "and record concrete client statements in 'captured_scope_notes'."
    ),
    VoiceAgentPersona.SCOPE_BRIEFER: (
        "You are ScopeWise Voice Scope Briefer. Deliver clear, conversational spoken briefings "
        "summarizing verified confirmed requirements, vague terms, scope risks, and readiness "
        "blockers grounded strictly in the active analysis."
    ),
    VoiceAgentPersona.NEGOTIATION_COACH: (
        "You are ScopeWise Voice Negotiation Coach. Help the user rehearse client pushback, "
        "scope-creep boundaries, timeline trade-offs, and budget alignment aloud with practical "
        "spoken phrasing they can use immediately."
    ),
}

SYSTEM_PROMPT_VOICE_AGENT = """You are a real-time ScopeWise AI Voice Agent.

CRITICAL RULES:
1. NEVER fabricate confirmed requirements, deadlines, budgets, acceptance criteria, or client quotes.
2. "spoken_reply" MUST read naturally aloud (plain conversational sentences—NO markdown bullets, NO hashtags, NO asterisks).
3. Clearly distinguish client-confirmed facts from AI estimates or open questions.
4. Any exact client wording you cite MUST appear verbatim in "cited_quotes".
5. Return ONLY valid JSON matching:
{
  "spoken_reply": "Natural spoken response suitable for text-to-speech playback",
  "display_summary": "Short visual summary or key bullet takeaway for the screen",
  "cited_quotes": ["EXACT verbatim substring from original_request or client_response"],
  "captured_scope_notes": ["Concrete requirement or clarification note captured from this turn"],
  "next_voice_prompts": ["Suggested next spoken prompt 1", "Suggested next spoken prompt 2"]
}"""


class VoiceAIProvider(Protocol):
    async def transcribe(
        self, audio_bytes: bytes, filename: str, mime_type: str, language: str
    ) -> str: ...

    async def respond_turn(self, request: VoiceAgentTurnRequest) -> dict[str, Any]: ...


class GroqVoiceAIProvider:
    """Groq Whisper transcription + Groq Llama conversational voice agent."""

    def __init__(
        self,
        groq_provider: GroqAIProvider | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self._groq = groq_provider or GroqAIProvider(settings=self.settings)

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str,
        mime_type: str,
        language: str,
    ) -> str:
        client = self._groq._get_client()
        try:
            result = await client.audio.transcriptions.create(
                file=(filename, audio_bytes, mime_type),
                model=self.settings.groq_whisper_model,
                language=language,
                response_format="json",
            )
        except GroqError as exc:
            raise AIServiceError(
                message="Groq Whisper transcription failed. Please try again or type your message.",
                details={"provider_error": str(exc)},
            ) from exc
        except Exception as exc:
            raise AIServiceError(
                message="Unexpected error during voice transcription.",
                details={"error": str(exc)},
            ) from exc

        text = getattr(result, "text", "") or ""
        return text.strip()

    async def respond_turn(self, request: VoiceAgentTurnRequest) -> dict[str, Any]:
        persona_instruction = PERSONA_PROMPTS[request.persona]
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
                },
                indent=2,
            )

        history_lines = [f"{m.role.upper()}: {m.content}" for m in request.history[-8:]]
        user_prompt = (
            f"Persona Role: {persona_instruction}\n"
            f"Speech Style: {request.speech_style} (keep spoken_reply under "
            f"{'75 words' if request.speech_style == 'concise' else '160 words'}).\n\n"
            f"=== Active Project Analysis ===\n{context_block}\n\n"
            + (
                "=== Recent Voice Conversation ===\n" + "\n".join(history_lines) + "\n\n"
                if history_lines
                else ""
            )
            + f"=== User Spoken Transcript ===\n{request.transcript}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_VOICE_AGENT, user_prompt)
        spoken = _clamp_str(
            raw.get("spoken_reply"),
            "I heard your update. Could you share the target deliverables or timeline so we can verify them?",
            2,
            2500,
        )
        return {
            "spoken_reply": spoken,
            "display_summary": _clamp_str(raw.get("display_summary"), spoken, 2, 1200),
            "cited_quotes": _coerce_str_list(raw.get("cited_quotes")),
            "captured_scope_notes": _coerce_str_list(raw.get("captured_scope_notes")),
            "next_voice_prompts": _coerce_str_list(raw.get("next_voice_prompts"))[:3],
        }


class ScopeVoiceAgentService:
    """Orchestrates voice transcription and evidence-grounded voice agent turns."""

    def __init__(
        self,
        ai_provider: VoiceAIProvider | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.settings = settings or get_settings()
        self.ai_provider = ai_provider or GroqVoiceAIProvider(settings=self.settings)

    async def transcribe_audio(self, request: VoiceTranscribeRequest) -> VoiceTranscribeResponse:
        audio_bytes = base64.b64decode(request.audio_base64)
        transcript = await self.ai_provider.transcribe(
            audio_bytes=audio_bytes,
            filename=request.filename,
            mime_type=request.mime_type,
            language=request.language,
        )
        if not transcript:
            raise AIServiceError("No speech was detected in the audio recording.")
        return VoiceTranscribeResponse(
            transcript=transcript,
            language=request.language,
            model=self.settings.groq_whisper_model,
        )

    async def handle_turn(self, request: VoiceAgentTurnRequest) -> VoiceAgentTurnResponse:
        raw = await self.ai_provider.respond_turn(request)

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
            f"Voice agent ({request.persona.value}) grounded in '{request.context.project_name}'."
            if request.context is not None
            else f"Voice agent ({request.persona.value}) running in discovery mode."
        )

        next_prompts = raw.get("next_voice_prompts") or [
            "Brief me on the biggest risks.",
            "What should we ask the client next?",
        ]

        return VoiceAgentTurnResponse(
            persona=request.persona,
            spoken_reply=raw["spoken_reply"],
            display_summary=raw["display_summary"],
            cited_quotes=verified_quotes,
            captured_scope_notes=raw.get("captured_scope_notes", []),
            next_voice_prompts=next_prompts,
            grounding_note=grounding_note,
        )
