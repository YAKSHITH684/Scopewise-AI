from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any, Protocol

from groq import AsyncGroq, GroqError, RateLimitError
from pydantic import ValidationError

from app.core.config import Settings, get_settings
from app.core.exceptions import AIConfigurationError, AIServiceError
from app.models.schemas import (
    ClarificationQuestion,
    QuestionsRequest,
    RawAIExtractionResponse,
    RawQuestionsOnlyResponse,
)

logger = logging.getLogger(__name__)


SYSTEM_PROMPT_ANALYSIS = """You are ScopeWise AI, an evidence-based software project scope and requirement analyst.

Your job is to convert raw client project requests (and optional follow-up client responses) into strictly verified, structured JSON.

CRITICAL RULES (MUST FOLLOW):
1. NEVER fabricate requirements, deadlines, responsibilities, acceptance criteria, or quotes.
2. Every item in "requirements" MUST be labeled either "CONFIRMED" or "UNCLEAR":
   - "CONFIRMED": Explicitly and unambiguously stated in the provided text.
   - "UNCLEAR": Mentioned in the text, but vague, subjective, or underspecified (for example: "modern", "simple", "quickly", "ASAP", "clean UI", "user-friendly", "affordable", "fast", "soon", "nice dashboard").
3. Every item in "requirements" MUST include "supporting_quote": an EXACT verbatim substring copied character-for-character from either original_request or client_response, and "source" set to "original_request" or "client_response". Do NOT paraphrase or alter punctuation inside "supporting_quote".
4. "missing_information" MUST list important project details that are NOT provided at all (such as missing deliverables, target platform, deadlines, ownership/responsibilities, acceptance criteria, integrations, auth/security, budget/constraints). Missing items MUST NOT contain any quotations.
5. "conflicts" MUST only list genuine contradictions between two statements in the text, each with exact verbatim "first_quote" and "second_quote" and their sources. If no conflict exists, return an empty list [].
6. "clarification_questions" MUST address actual ambiguities, missing information, or conflicts found in the text, prioritized as "MUST_ASK", "SHOULD_ASK", or "NICE_TO_HAVE".
7. For "brief":
   - "project_overview": concise factual summary strictly grounded in what the client wrote (mentioning unknowns honestly without inventing details).
   - "objectives", "constraints", "deadlines", "responsibilities", "acceptance_criteria": include ONLY items explicitly stated in the text. If none are explicitly stated for a field, return an empty list [] for that field! Do NOT invent acceptance criteria, deadlines, or responsibilities.
8. Categorize each requirement and missing item using one of:
   "deliverable", "feature", "constraint", "deadline", "responsibility", "acceptance_criteria", "objective", "general".

Return ONLY a valid JSON object matching this exact structure:
{
  "requirements": [
    {
      "id": "req-1",
      "title": "Short requirement title",
      "description": "What was requested or why it matters",
      "label": "CONFIRMED" | "UNCLEAR",
      "category": "deliverable" | "feature" | "constraint" | "deadline" | "responsibility" | "acceptance_criteria" | "objective" | "general",
      "supporting_quote": "EXACT verbatim substring from the text",
      "source": "original_request" | "client_response",
      "ambiguity_reason": "Required if UNCLEAR, null if CONFIRMED",
      "vague_terms": ["list", "of", "vague", "words", "if", "any"]
    }
  ],
  "missing_information": [
    {
      "id": "miss-1",
      "title": "Short missing topic title",
      "description": "Why this information is needed before development",
      "category": "deliverable" | "feature" | "constraint" | "deadline" | "responsibility" | "acceptance_criteria" | "objective" | "general",
      "impact": "HIGH" | "MEDIUM" | "LOW"
    }
  ],
  "conflicts": [
    {
      "id": "conf-1",
      "title": "Short conflict summary",
      "description": "Explanation of the contradiction",
      "first_quote": "EXACT verbatim quote 1",
      "first_source": "original_request" | "client_response",
      "second_quote": "EXACT verbatim quote 2",
      "second_source": "original_request" | "client_response"
    }
  ],
  "clarification_questions": [
    {
      "id": "q-1",
      "priority": "MUST_ASK" | "SHOULD_ASK" | "NICE_TO_HAVE",
      "question": "Clear, client-friendly question",
      "rationale": "Why this matters for scope/delivery",
      "related_gap": "Title of related unclear/missing/conflict item"
    }
  ],
  "brief": {
    "project_overview": "Factual overview grounded only in provided text",
    "objectives": ["Explicitly stated objectives only, else []"],
    "constraints": ["Explicitly stated constraints only, else []"],
    "deadlines": ["Explicitly stated deadlines only, else []"],
    "responsibilities": ["Explicitly stated responsibilities only, else []"],
    "acceptance_criteria": ["Explicitly stated acceptance criteria only, else []"]
  }
}"""


SYSTEM_PROMPT_QUESTIONS = """You are ScopeWise AI, an expert technical project scoping assistant.
Generate prioritized, client-friendly clarification questions based ONLY on the identified gaps, ambiguities, and conflicts in the provided project request.

Priorities:
- "MUST_ASK": Critical blockers needed before estimating or starting development (core scope, conflicting statements, missing deadlines/ownership/acceptance criteria).
- "SHOULD_ASK": Important details affecting architecture, integrations, UX, or edge cases.
- "NICE_TO_HAVE": Helpful refinements that improve polish or future planning.

Return ONLY valid JSON matching:
{
  "clarification_questions": [
    {
      "id": "q-1",
      "priority": "MUST_ASK" | "SHOULD_ASK" | "NICE_TO_HAVE",
      "question": "Clear, specific question for the client",
      "rationale": "Why this answer matters",
      "related_gap": "The gap or ambiguity being addressed"
    }
  ]
}"""


class AIExtractionProvider(Protocol):
    async def extract_analysis(
        self,
        original_request: str,
        client_response: str | None = None,
        project_name: str | None = None,
    ) -> RawAIExtractionResponse: ...

    async def generate_questions(
        self,
        payload: QuestionsRequest,
    ) -> list[ClarificationQuestion]: ...


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    raise AIServiceError("AI model returned malformed JSON that could not be parsed.")


_VALID_CATEGORIES = {
    "deliverable",
    "feature",
    "constraint",
    "deadline",
    "responsibility",
    "acceptance_criteria",
    "objective",
    "general",
}

_CATEGORY_ALIASES = {
    "deliverables": "deliverable",
    "output": "deliverable",
    "outputs": "deliverable",
    "features": "feature",
    "functionality": "feature",
    "functional": "feature",
    "capability": "feature",
    "capabilities": "feature",
    "constraints": "constraint",
    "budget": "constraint",
    "pricing": "constraint",
    "cost": "constraint",
    "technical": "constraint",
    "tech_stack": "constraint",
    "technology": "constraint",
    "security": "constraint",
    "compliance": "constraint",
    "performance": "constraint",
    "integration": "constraint",
    "integrations": "constraint",
    "platform": "constraint",
    "non_functional": "constraint",
    "nonfunctional": "constraint",
    "deadlines": "deadline",
    "timeline": "deadline",
    "schedule": "deadline",
    "launch": "deadline",
    "milestone": "deadline",
    "milestones": "deadline",
    "responsibilities": "responsibility",
    "ownership": "responsibility",
    "roles": "responsibility",
    "role": "responsibility",
    "acceptance": "acceptance_criteria",
    "acceptance_criterion": "acceptance_criteria",
    "qa": "acceptance_criteria",
    "testing": "acceptance_criteria",
    "signoff": "acceptance_criteria",
    "sign_off": "acceptance_criteria",
    "objectives": "objective",
    "goal": "objective",
    "goals": "objective",
    "business_goal": "objective",
}

_SOURCE_ALIASES = {
    "original_request": "original_request",
    "original": "original_request",
    "initial_request": "original_request",
    "client_request": "original_request",
    "request": "original_request",
    "client_response": "client_response",
    "response": "client_response",
    "reply": "client_response",
    "follow_up": "client_response",
    "followup": "client_response",
}

_IMPACT_ALIASES = {
    "HIGH": "HIGH",
    "CRITICAL": "HIGH",
    "BLOCKER": "HIGH",
    "SEVERE": "HIGH",
    "MEDIUM": "MEDIUM",
    "MODERATE": "MEDIUM",
    "NORMAL": "MEDIUM",
    "LOW": "LOW",
    "MINOR": "LOW",
}

_PRIORITY_ALIASES = {
    "MUST_ASK": "MUST_ASK",
    "MUST": "MUST_ASK",
    "CRITICAL": "MUST_ASK",
    "HIGH": "MUST_ASK",
    "BLOCKER": "MUST_ASK",
    "REQUIRED": "MUST_ASK",
    "SHOULD_ASK": "SHOULD_ASK",
    "SHOULD": "SHOULD_ASK",
    "MEDIUM": "SHOULD_ASK",
    "IMPORTANT": "SHOULD_ASK",
    "NICE_TO_HAVE": "NICE_TO_HAVE",
    "NICE": "NICE_TO_HAVE",
    "LOW": "NICE_TO_HAVE",
    "OPTIONAL": "NICE_TO_HAVE",
}

_LABEL_ALIASES = {
    "CONFIRMED": "CONFIRMED",
    "EXPLICIT": "CONFIRMED",
    "VERIFIED": "CONFIRMED",
    "CLEAR": "CONFIRMED",
    "UNCLEAR": "UNCLEAR",
    "VAGUE": "UNCLEAR",
    "AMBIGUOUS": "UNCLEAR",
    "PARTIAL": "UNCLEAR",
    "NEEDS_CLARIFICATION": "UNCLEAR",
}

_EMPTY_BRIEF_MARKERS = {
    "none",
    "none specified",
    "none mentioned",
    "none provided",
    "not specified",
    "not provided",
    "not mentioned",
    "n/a",
    "na",
    "tbc",
    "tbd",
    "to be confirmed",
    "to be determined",
}


def _coerce_str(value: Any, max_len: int | None = None) -> str:
    if value is None:
        return ""
    text = value if isinstance(value, str) else str(value)
    text = text.strip()
    if max_len is not None and len(text) > max_len:
        return text[:max_len].rstrip()
    return text


def _clamp_str(value: Any, fallback: str, min_len: int, max_len: int) -> str:
    text = _coerce_str(value, max_len=max_len)
    if len(text) < min_len:
        return fallback[:max_len]
    return text


def _coerce_str_list(
    value: Any,
    *,
    split_comma: bool = False,
    ignore_empty_markers: bool = False,
) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        raw_items = value.split(",") if split_comma else [value]
    elif isinstance(value, list):
        raw_items = value
    else:
        return []

    result: list[str] = []
    for item in raw_items:
        if isinstance(item, dict):
            text = _coerce_str(
                item.get("text")
                or item.get("description")
                or item.get("title")
                or item.get("value")
            )
        else:
            text = _coerce_str(item)
        if not text:
            continue
        if ignore_empty_markers and text.lower() in _EMPTY_BRIEF_MARKERS:
            continue
        result.append(text)
    return result


def _normalize_token(value: Any) -> str:
    return re.sub(r"[\s\-]+", "_", _coerce_str(value)).strip("_")


def _normalize_category(value: Any) -> str:
    token = _normalize_token(value).lower()
    if token in _VALID_CATEGORIES:
        return token
    return _CATEGORY_ALIASES.get(token, "general")


def _normalize_source(value: Any) -> str:
    token = _normalize_token(value).lower()
    return _SOURCE_ALIASES.get(token, "original_request")


def _normalize_impact(value: Any) -> str:
    token = _normalize_token(value).upper()
    return _IMPACT_ALIASES.get(token, "MEDIUM")


def _normalize_priority(value: Any) -> str:
    token = _normalize_token(value).upper()
    return _PRIORITY_ALIASES.get(token, "SHOULD_ASK")


def _normalize_requirement_label(value: Any) -> str | None:
    token = _normalize_token(value).upper()
    if token == "MISSING":
        return None
    return _LABEL_ALIASES.get(token, "UNCLEAR")


def _unwrap_payload(raw_dict: dict[str, Any]) -> dict[str, Any]:
    if any(
        key in raw_dict
        for key in ("requirements", "brief", "project_brief", "clarification_questions", "questions")
    ):
        return raw_dict
    for wrapper_key in ("analysis", "data", "result", "output", "response"):
        nested = raw_dict.get(wrapper_key)
        if isinstance(nested, dict):
            return nested
    return raw_dict


def _normalize_questions_list(raw_items: Any) -> list[dict[str, Any]]:
    if not isinstance(raw_items, list):
        return []
    normalized: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_items, start=1):
        if not isinstance(item, dict):
            continue
        question = _coerce_str(item.get("question") or item.get("text"), max_len=600)
        if len(question) < 5:
            continue
        normalized.append(
            {
                "id": _coerce_str(item.get("id")) or f"q-{idx}",
                "priority": _normalize_priority(item.get("priority")),
                "question": question,
                "rationale": _clamp_str(
                    item.get("rationale") or item.get("reason"),
                    fallback="Clarifies project scope and delivery expectations.",
                    min_len=3,
                    max_len=600,
                ),
                "related_gap": _clamp_str(
                    item.get("related_gap") or item.get("topic") or item.get("category"),
                    fallback="Project scope",
                    min_len=2,
                    max_len=240,
                ),
            }
        )
    return normalized


def _normalize_analysis_payload(raw_dict: dict[str, Any]) -> dict[str, Any]:
    """Normalize common LLM JSON formatting variations before strict Pydantic validation."""
    payload = _unwrap_payload(raw_dict)

    raw_reqs = payload.get("requirements")
    if not isinstance(raw_reqs, list):
        raw_reqs = []
        for split_key, default_label in (
            ("confirmed_requirements", "CONFIRMED"),
            ("unclear_requirements", "UNCLEAR"),
        ):
            split_items = payload.get(split_key)
            if isinstance(split_items, list):
                for entry in split_items:
                    if isinstance(entry, dict):
                        raw_reqs.append({"label": default_label, **entry})

    requirements: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_reqs, start=1):
        if not isinstance(item, dict):
            continue
        label = _normalize_requirement_label(item.get("label") or item.get("status"))
        if label is None:
            continue
        quote = _coerce_str(
            item.get("supporting_quote") or item.get("quote") or item.get("evidence"),
            max_len=1000,
        )
        if not quote:
            continue
        title = _clamp_str(
            item.get("title") or item.get("name"),
            fallback=_coerce_str(item.get("description"), max_len=200) or f"Requirement {idx}",
            min_len=2,
            max_len=200,
        )
        description = _clamp_str(
            item.get("description") or item.get("details"),
            fallback=title if len(title) >= 3 else f"Requirement: {title}",
            min_len=3,
            max_len=1000,
        )
        ambiguity_reason = _coerce_str(item.get("ambiguity_reason"), max_len=600) or None
        requirements.append(
            {
                "id": _coerce_str(item.get("id")) or f"req-{idx}",
                "title": title,
                "description": description,
                "label": label,
                "category": _normalize_category(item.get("category")),
                "supporting_quote": quote,
                "source": _normalize_source(item.get("source")),
                "ambiguity_reason": ambiguity_reason,
                "vague_terms": _coerce_str_list(item.get("vague_terms"), split_comma=True),
            }
        )

    raw_missing = payload.get("missing_information")
    missing_information: list[dict[str, Any]] = []
    if isinstance(raw_missing, list):
        for idx, item in enumerate(raw_missing, start=1):
            if not isinstance(item, dict):
                continue
            title = _clamp_str(
                item.get("title") or item.get("topic"),
                fallback=f"Missing Detail {idx}",
                min_len=2,
                max_len=200,
            )
            missing_information.append(
                {
                    "id": _coerce_str(item.get("id")) or f"miss-{idx}",
                    "title": title,
                    "description": _clamp_str(
                        item.get("description") or item.get("details"),
                        fallback=f"Details for {title} were not provided.",
                        min_len=3,
                        max_len=1000,
                    ),
                    "category": _normalize_category(item.get("category")),
                    "impact": _normalize_impact(item.get("impact") or item.get("severity")),
                }
            )

    raw_conflicts = payload.get("conflicts")
    conflicts: list[dict[str, Any]] = []
    if isinstance(raw_conflicts, list):
        for idx, item in enumerate(raw_conflicts, start=1):
            if not isinstance(item, dict):
                continue
            first_quote = _coerce_str(item.get("first_quote"), max_len=1000)
            second_quote = _coerce_str(item.get("second_quote"), max_len=1000)
            if not first_quote or not second_quote:
                continue
            title = _clamp_str(
                item.get("title"),
                fallback=f"Scope Conflict {idx}",
                min_len=2,
                max_len=200,
            )
            conflicts.append(
                {
                    "id": _coerce_str(item.get("id")) or f"conf-{idx}",
                    "title": title,
                    "description": _clamp_str(
                        item.get("description"),
                        fallback=f"Conflicting statements detected for {title}.",
                        min_len=3,
                        max_len=1000,
                    ),
                    "first_quote": first_quote,
                    "first_source": _normalize_source(item.get("first_source")),
                    "second_quote": second_quote,
                    "second_source": _normalize_source(item.get("second_source")),
                }
            )

    raw_questions = payload.get("clarification_questions")
    if raw_questions is None:
        raw_questions = payload.get("questions")
    clarification_questions = _normalize_questions_list(raw_questions)

    raw_brief = payload.get("brief")
    if not isinstance(raw_brief, dict):
        raw_brief = payload.get("project_brief")
    if not isinstance(raw_brief, dict):
        raw_brief = {}

    brief = {
        "project_overview": _clamp_str(
            raw_brief.get("project_overview") or raw_brief.get("overview") or raw_brief.get("summary"),
            fallback="Project scope overview extracted from the provided client request.",
            min_len=3,
            max_len=2000,
        ),
        "objectives": _coerce_str_list(raw_brief.get("objectives"), ignore_empty_markers=True),
        "constraints": _coerce_str_list(raw_brief.get("constraints"), ignore_empty_markers=True),
        "deadlines": _coerce_str_list(raw_brief.get("deadlines"), ignore_empty_markers=True),
        "responsibilities": _coerce_str_list(
            raw_brief.get("responsibilities"), ignore_empty_markers=True
        ),
        "acceptance_criteria": _coerce_str_list(
            raw_brief.get("acceptance_criteria"), ignore_empty_markers=True
        ),
    }

    return {
        "requirements": requirements,
        "missing_information": missing_information,
        "conflicts": conflicts,
        "clarification_questions": clarification_questions,
        "brief": brief,
    }


def _normalize_questions_payload(raw_dict: dict[str, Any]) -> dict[str, Any]:
    payload = _unwrap_payload(raw_dict)
    raw_questions = payload.get("clarification_questions")
    if raw_questions is None:
        raw_questions = payload.get("questions")
    return {"clarification_questions": _normalize_questions_list(raw_questions)}


class GroqAIProvider:
    """Real Groq Llama API client returning strict Pydantic-validated structured JSON."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()

    def _get_client(self) -> AsyncGroq:
        if not self.settings.groq_api_key.strip():
            raise AIConfigurationError()
        return AsyncGroq(api_key=self.settings.groq_api_key.strip())

    async def _complete_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        client = self._get_client()
        max_attempts = 3

        for attempt in range(max_attempts):
            try:
                completion = await client.chat.completions.create(
                    model=self.settings.groq_model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.1,
                    max_tokens=2560,
                    response_format={"type": "json_object"},
                )
                break
            except RateLimitError as exc:
                if attempt < max_attempts - 1:
                    delay_match = re.search(r"try again in\s+([0-9]+(?:\.[0-9]+)?)s", str(exc), flags=re.IGNORECASE)
                    wait_seconds = min(15.0, (float(delay_match.group(1)) + 0.5) if delay_match else 3.0 * (attempt + 1))
                    logger.warning("Groq rate limit hit; retrying in %.2fs", wait_seconds)
                    await asyncio.sleep(wait_seconds)
                    continue
                raise AIServiceError(
                    message="Groq AI rate limit reached. Please try again in a few seconds.",
                    details={"provider_error": str(exc)},
                ) from exc
            except GroqError as exc:
                raise AIServiceError(
                    message="Groq AI request failed. Please try again shortly.",
                    details={"provider_error": str(exc)},
                ) from exc
            except Exception as exc:
                raise AIServiceError(
                    message="Unexpected error communicating with Groq AI.",
                    details={"error": str(exc)},
                ) from exc

        content = ""
        if completion.choices and completion.choices[0].message:
            content = completion.choices[0].message.content or ""

        if not content.strip():
            raise AIServiceError("Groq AI returned an empty response.")

        return _extract_json_object(content)


    async def extract_analysis(
        self,
        original_request: str,
        client_response: str | None = None,
        project_name: str | None = None,
    ) -> RawAIExtractionResponse:
        parts = []
        if project_name:
            parts.append(f"Project Name (user-provided label): {project_name}")
        parts.append(f"=== original_request ===\n{original_request}")
        if client_response:
            parts.append(
                f"=== client_response ===\n{client_response}\n\n"
                "Note: Re-analyze both original_request and client_response together. "
                "Update classifications where the client_response resolves earlier ambiguity or missing info, "
                "and preserve the exact source ('original_request' or 'client_response') of every supporting_quote."
            )
        user_prompt = "\n\n".join(parts)

        raw_dict = await self._complete_json(SYSTEM_PROMPT_ANALYSIS, user_prompt)
        normalized = _normalize_analysis_payload(raw_dict)
        try:
            return RawAIExtractionResponse.model_validate(normalized)
        except ValidationError as exc:
            logger.warning("RawAIExtractionResponse validation failed: %s", exc.errors()[:5])
            raise AIServiceError(
                message="AI output failed structured schema validation.",
                details={"validation_errors": exc.errors()[:5]},
            ) from exc

    async def generate_questions(
        self,
        payload: QuestionsRequest,
    ) -> list[ClarificationQuestion]:
        user_prompt = (
            f"=== original_request ===\n{payload.project_request}\n\n"
            + (
                f"=== client_response ===\n{payload.client_response}\n\n"
                if payload.client_response
                else ""
            )
            + f"Known unclear requirements: {json.dumps(payload.unclear_requirements)}\n"
            + f"Known missing information: {json.dumps(payload.missing_information)}\n"
            + f"Known conflicts: {json.dumps(payload.conflicts)}"
        )
        raw_dict = await self._complete_json(SYSTEM_PROMPT_QUESTIONS, user_prompt)
        normalized = _normalize_questions_payload(raw_dict)
        try:
            parsed = RawQuestionsOnlyResponse.model_validate(normalized)
        except ValidationError as exc:
            logger.warning("RawQuestionsOnlyResponse validation failed: %s", exc.errors()[:5])
            raise AIServiceError(
                message="AI question generation failed schema validation.",
                details={"validation_errors": exc.errors()[:5]},
            ) from exc

        return [
            ClarificationQuestion(
                id=item.id or f"q-{idx + 1}",
                priority=item.priority,
                question=item.question.strip(),
                rationale=item.rationale.strip(),
                related_gap=item.related_gap.strip(),
            )
            for idx, item in enumerate(parsed.clarification_questions)
        ]
