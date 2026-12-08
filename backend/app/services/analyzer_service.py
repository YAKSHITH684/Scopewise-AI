from __future__ import annotations

import re

from app.models.schemas import (
    AnalysisResponse,
    ClarificationQuestion,
    MissingInformationItem,
    QuestionPriority,
    QuestionsRequest,
    QuestionsResponse,
    VerifiedRequirement,
)
from app.services.brief_builder import build_deliverables_checklist, build_project_brief
from app.services.groq_client import AIExtractionProvider, GroqAIProvider
from app.services.quotation_verifier import verify_extractions
from app.services.readiness_engine import evaluate_development_readiness
from app.services.risk_analyzer import analyze_scope_risk


VAGUE_LEXICON = (
    "modern",
    "simple",
    "quickly",
    "asap",
    "soon",
    "clean",
    "user-friendly",
    "intuitive",
    "nice",
    "sleek",
    "fast",
    "seamless",
    "affordable",
    "reasonable",
    "scalable",
    "robust",
    "etc",
)


def collect_vague_expressions(
    original_request: str,
    client_response: str | None,
    unclear: list[VerifiedRequirement],
) -> list[str]:
    """Combine AI-detected vague terms on verified unclear quotes with deterministic lexicon hits."""
    found: list[str] = []
    seen: set[str] = set()

    for req in unclear:
        for term in req.vague_terms:
            lower = term.lower().strip()
            if lower and lower not in seen:
                seen.add(lower)
                found.append(term.strip())

    combined_text = original_request + ("\n" + client_response if client_response else "")
    for term in VAGUE_LEXICON:
        pattern = rf"\b{re.escape(term)}\b"
        if re.search(pattern, combined_text, flags=re.IGNORECASE) and term not in seen:
            seen.add(term)
            found.append(term)

    return found


def normalize_questions(raw_questions: list) -> list[ClarificationQuestion]:
    priority_rank = {
        QuestionPriority.MUST_ASK: 0,
        QuestionPriority.SHOULD_ASK: 1,
        QuestionPriority.NICE_TO_HAVE: 2,
    }
    normalized: list[ClarificationQuestion] = []
    seen_questions: set[str] = set()

    for idx, q in enumerate(raw_questions, start=1):
        text = q.question.strip()
        if not text or text.lower() in seen_questions:
            continue
        seen_questions.add(text.lower())
        normalized.append(
            ClarificationQuestion(
                id=q.id.strip() if getattr(q, "id", "").strip() else f"q-{idx}",
                priority=q.priority,
                question=text,
                rationale=q.rationale.strip(),
                related_gap=q.related_gap.strip(),
            )
        )

    normalized.sort(key=lambda item: priority_rank[item.priority])
    return normalized


class ScopeAnalyzerService:
    """High-level orchestrator for scope analysis, answer loop, and question generation."""

    def __init__(self, ai_provider: AIExtractionProvider | None = None) -> None:
        self.ai_provider = ai_provider or GroqAIProvider()

    async def analyze(
        self,
        original_request: str,
        client_response: str | None = None,
        project_name: str | None = None,
    ) -> AnalysisResponse:
        raw_ai = await self.ai_provider.extract_analysis(
            original_request=original_request,
            client_response=client_response,
            project_name=project_name,
        )

        confirmed, unclear, conflicts, highlights, verification_summary = verify_extractions(
            raw_requirements=raw_ai.requirements,
            raw_conflicts=raw_ai.conflicts,
            original_request=original_request,
            client_response=client_response,
        )

        missing_items = [
            MissingInformationItem(
                id=item.id.strip() or f"miss-{idx}",
                title=item.title.strip(),
                description=item.description.strip(),
                category=item.category,
                impact=item.impact,
            )
            for idx, item in enumerate(raw_ai.missing_information, start=1)
        ]

        vague_expressions = collect_vague_expressions(
            original_request=original_request,
            client_response=client_response,
            unclear=unclear,
        )

        scope_risk = analyze_scope_risk(
            confirmed=confirmed,
            unclear=unclear,
            missing=missing_items,
            conflicts=conflicts,
            vague_expressions=vague_expressions,
        )

        development_readiness = evaluate_development_readiness(
            confirmed=confirmed,
            unclear=unclear,
            missing=missing_items,
            conflicts=conflicts,
        )

        deliverables_checklist = build_deliverables_checklist(
            confirmed=confirmed,
            unclear=unclear,
            missing=missing_items,
        )

        project_brief = build_project_brief(
            project_name=project_name,
            raw_brief=raw_ai.brief,
            confirmed=confirmed,
        )

        questions = normalize_questions(raw_ai.clarification_questions)

        return AnalysisResponse(
            project_name=project_brief.project_name,
            original_request=original_request,
            client_response=client_response,
            confirmed_requirements=confirmed,
            unclear_requirements=unclear,
            missing_information=missing_items,
            conflicts=conflicts,
            vague_expressions=vague_expressions,
            scope_risk=scope_risk,
            development_readiness=development_readiness,
            deliverables_checklist=deliverables_checklist,
            clarification_questions=questions,
            project_brief=project_brief,
            highlights=highlights,
            verification_summary=verification_summary,
        )

    async def generate_questions(self, payload: QuestionsRequest) -> QuestionsResponse:
        raw_questions = await self.ai_provider.generate_questions(payload)
        questions = normalize_questions(raw_questions)
        counts = {
            QuestionPriority.MUST_ASK.value: sum(
                1 for q in questions if q.priority == QuestionPriority.MUST_ASK
            ),
            QuestionPriority.SHOULD_ASK.value: sum(
                1 for q in questions if q.priority == QuestionPriority.SHOULD_ASK
            ),
            QuestionPriority.NICE_TO_HAVE.value: sum(
                1 for q in questions if q.priority == QuestionPriority.NICE_TO_HAVE
            ),
        }
        return QuestionsResponse(questions=questions, counts_by_priority=counts)
