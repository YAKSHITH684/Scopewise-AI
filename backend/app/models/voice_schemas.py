from __future__ import annotations

import base64
from enum import Enum
from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.models.chat_schemas import ChatAnalysisContext, ChatMessage


class VoiceAgentPersona(str, Enum):
    DISCOVERY_INTERVIEWER = "discovery_interviewer"
    SCOPE_BRIEFER = "scope_briefer"
    NEGOTIATION_COACH = "negotiation_coach"


class VoiceTranscribeRequest(BaseModel):
    audio_base64: str = Field(..., min_length=16, max_length=14_000_000)
    filename: str = Field(default="recording.webm", min_length=3, max_length=120)
    mime_type: str = Field(default="audio/webm", min_length=3, max_length=80)
    language: str = Field(default="en", min_length=2, max_length=12)

    @field_validator("audio_base64")
    @classmethod
    def validate_base64(cls, value: str) -> str:
        cleaned = value.strip()
        if "," in cleaned and cleaned.startswith("data:"):
            cleaned = cleaned.split(",", 1)[1]
        try:
            decoded = base64.b64decode(cleaned, validate=True)
        except Exception as exc:
            raise ValueError("audio_base64 must be valid base64-encoded audio.") from exc
        if len(decoded) < 16:
            raise ValueError("Audio payload is too small or empty.")
        return cleaned


class VoiceTranscribeResponse(BaseModel):
    transcript: str
    language: str
    model: str


class VoiceAgentTurnRequest(BaseModel):
    persona: VoiceAgentPersona = VoiceAgentPersona.SCOPE_BRIEFER
    transcript: str = Field(..., min_length=2, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    context: ChatAnalysisContext | None = None
    speech_style: Literal["concise", "detailed"] = "concise"

    @field_validator("transcript")
    @classmethod
    def clean_transcript(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("transcript must be at least 2 characters long.")
        return cleaned


class VoiceAgentTurnResponse(BaseModel):
    persona: VoiceAgentPersona
    spoken_reply: str
    display_summary: str
    cited_quotes: list[str] = Field(default_factory=list)
    captured_scope_notes: list[str] = Field(default_factory=list)
    next_voice_prompts: list[str] = Field(default_factory=list)
    grounding_note: str
