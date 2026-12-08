from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator

from app.models.advanced_schemas import RequirementEvidenceInput
from app.models.schemas import ProjectBrief


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=6000)


class ChatAnalysisContext(BaseModel):
    """Ephemeral active-project context passed statelessly from the frontend."""

    project_name: str = Field(default="Untitled Project Scope", max_length=120)
    original_request: str = Field(..., min_length=1, max_length=15000)
    client_response: str | None = Field(default=None, max_length=15000)
    confirmed_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    unclear_requirements: list[RequirementEvidenceInput] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)
    scope_risk_summary: str | None = Field(default=None, max_length=600)
    readiness_summary: str | None = Field(default=None, max_length=600)
    clarification_questions: list[str] = Field(default_factory=list)
    project_brief: ProjectBrief | None = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=2, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    context: ChatAnalysisContext | None = None

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("message must be at least 2 characters long.")
        return cleaned


class ChatResponse(BaseModel):
    reply: str
    cited_quotes: list[str] = Field(default_factory=list)
    suggested_followups: list[str] = Field(default_factory=list)
    grounding_note: str
