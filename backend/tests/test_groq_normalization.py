from app.models.schemas import (
    ImpactLevel,
    QuestionPriority,
    QuoteSource,
    RawAIExtractionResponse,
    RawQuestionsOnlyResponse,
    RequirementCategory,
)
from app.services.groq_client import (
    _normalize_analysis_payload,
    _normalize_questions_payload,
)


def test_normalize_analysis_payload_handles_llm_quirks():
    quirky = {
        "analysis": {
            "requirements": [
                {
                    "id": None,
                    "title": "Client Portal",
                    "description": "Web portal for PDF downloads",
                    "label": "confirmed",
                    "category": "Features",
                    "supporting_quote": "download monthly PDF reports",
                    "source": "ORIGINAL_REQUEST",
                    "ambiguity_reason": "",
                    "vague_terms": None,
                },
                {
                    "id": 2,
                    "title": "ASAP launch",
                    "description": "Client requested ASAP delivery",
                    "label": "vague",
                    "category": "timeline",
                    "supporting_quote": "launch ASAP",
                    "source": "original request",
                    "ambiguity_reason": "ASAP has no date",
                    "vague_terms": "ASAP, quickly",
                },
                {
                    "title": "Missing auth",
                    "description": "Should be skipped from requirements",
                    "label": "MISSING",
                    "category": "security",
                    "supporting_quote": "",
                },
            ],
            "missing_information": [
                {
                    "id": None,
                    "title": "Hosting & Security",
                    "description": "No hosting or auth spec given.",
                    "category": "security",
                    "impact": "critical",
                }
            ],
            "conflicts": None,
            "questions": [
                {
                    "id": None,
                    "priority": "MUST ASK",
                    "question": "What is the exact target launch date?",
                    "rationale": None,
                    "related_gap": None,
                }
            ],
            "brief": {
                "overview": "Web portal request.",
                "objectives": None,
                "constraints": "Not specified",
                "deadlines": ["To be confirmed"],
                "responsibilities": "Client provides assets",
                "acceptance_criteria": None,
            },
        }
    }

    normalized = _normalize_analysis_payload(quirky)
    parsed = RawAIExtractionResponse.model_validate(normalized)

    assert len(parsed.requirements) == 2
    assert parsed.requirements[0].id == "req-1"
    assert parsed.requirements[0].label == "CONFIRMED"
    assert parsed.requirements[0].category == RequirementCategory.FEATURE
    assert parsed.requirements[0].source == QuoteSource.ORIGINAL_REQUEST
    assert parsed.requirements[0].vague_terms == []
    assert parsed.requirements[0].ambiguity_reason is None

    assert parsed.requirements[1].id == "2"
    assert parsed.requirements[1].label == "UNCLEAR"
    assert parsed.requirements[1].category == RequirementCategory.DEADLINE
    assert parsed.requirements[1].vague_terms == ["ASAP", "quickly"]

    assert len(parsed.missing_information) == 1
    assert parsed.missing_information[0].category == RequirementCategory.CONSTRAINT
    assert parsed.missing_information[0].impact == ImpactLevel.HIGH

    assert parsed.conflicts == []
    assert len(parsed.clarification_questions) == 1
    assert parsed.clarification_questions[0].priority == QuestionPriority.MUST_ASK

    assert parsed.brief.project_overview == "Web portal request."
    assert parsed.brief.constraints == []
    assert parsed.brief.deadlines == []
    assert parsed.brief.responsibilities == ["Client provides assets"]


def test_normalize_questions_payload_handles_aliases_and_nulls():
    quirky = {
        "questions": [
            {
                "id": 1,
                "priority": "high",
                "question": "Who owns production deployment and DNS?",
                "rationale": "",
                "related_gap": "",
            },
            {
                "priority": "optional",
                "question": "Do you have brand colors?",
                "rationale": "Helps visual polish.",
                "related_gap": "Design",
            },
        ]
    }

    normalized = _normalize_questions_payload(quirky)
    parsed = RawQuestionsOnlyResponse.model_validate(normalized)

    assert len(parsed.clarification_questions) == 2
    assert parsed.clarification_questions[0].id == "1"
    assert parsed.clarification_questions[0].priority == QuestionPriority.MUST_ASK
    assert parsed.clarification_questions[1].priority == QuestionPriority.NICE_TO_HAVE
