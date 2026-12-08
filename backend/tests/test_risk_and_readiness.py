from app.models.schemas import (
    ImpactLevel,
    MissingInformationItem,
    QuoteSource,
    RawBriefData,
    ReadinessStatus,
    RequirementCategory,
    RiskLevel,
    VerifiedConflict,
    VerifiedRequirement,
)
from app.services.brief_builder import TBC_MARKER, build_project_brief
from app.services.readiness_engine import evaluate_development_readiness
from app.services.risk_analyzer import analyze_scope_risk


def _make_req(
    req_id: str,
    label: str,
    category: RequirementCategory,
    title: str = "Requirement",
) -> VerifiedRequirement:
    return VerifiedRequirement(
        id=req_id,
        title=title,
        description=f"{title} details",
        label=label,  # type: ignore[arg-type]
        category=category,
        supporting_quote="sample quote",
        source=QuoteSource.ORIGINAL_REQUEST,
        start_index=0,
        end_index=12,
        ambiguity_reason="Ambiguous" if label == "UNCLEAR" else None,
        vague_terms=["modern"] if label == "UNCLEAR" else [],
    )


def test_risk_analyzer_flags_vague_missing_and_conflicts_and_includes_disclaimer():
    unclear = [
        _make_req("u1", "UNCLEAR", RequirementCategory.FEATURE, "Modern UI"),
        _make_req("u2", "UNCLEAR", RequirementCategory.DEADLINE, "ASAP launch"),
    ]
    missing = [
        MissingInformationItem(
            id="m1",
            title="Deliverables list",
            description="No tangible deliverables defined",
            category=RequirementCategory.DELIVERABLE,
            impact=ImpactLevel.HIGH,
        ),
        MissingInformationItem(
            id="m2",
            title="Acceptance criteria",
            description="No sign-off rules",
            category=RequirementCategory.ACCEPTANCE_CRITERIA,
            impact=ImpactLevel.MEDIUM,
        ),
    ]
    conflicts = [
        VerifiedConflict(
            id="c1",
            title="Page count conflict",
            description="3 pages vs full portal",
            first_quote="just 3 pages",
            first_source=QuoteSource.ORIGINAL_REQUEST,
            first_start_index=0,
            first_end_index=12,
            second_quote="full portal",
            second_source=QuoteSource.ORIGINAL_REQUEST,
            second_start_index=15,
            second_end_index=26,
        )
    ]

    risk = analyze_scope_risk(
        confirmed=[],
        unclear=unclear,
        missing=missing,
        conflicts=conflicts,
        vague_expressions=["modern", "asap"],
    )

    assert risk.risk_score >= 60
    assert risk.risk_level in {RiskLevel.HIGH, RiskLevel.CRITICAL}
    assert any(f.category == "Conflicting Statements" for f in risk.factors)
    assert any(f.category == "Undefined Deadlines" for f in risk.factors)
    assert "not a scientifically validated prediction" in risk.methodology_note.lower()


def test_readiness_engine_ready_vs_not_ready_and_breakdown_sum():
    # Well-defined scope should achieve READY
    confirmed_complete = [
        _make_req("c1", "CONFIRMED", RequirementCategory.DELIVERABLE, "Web Dashboard"),
        _make_req("c2", "CONFIRMED", RequirementCategory.FEATURE, "User Login"),
        _make_req("c3", "CONFIRMED", RequirementCategory.FEATURE, "CSV Export"),
        _make_req("c4", "CONFIRMED", RequirementCategory.DEADLINE, "Aug 30, 2026"),
        _make_req("c5", "CONFIRMED", RequirementCategory.CONSTRAINT, "Deploy on Render"),
        _make_req("c6", "CONFIRMED", RequirementCategory.RESPONSIBILITY, "Client provides copy"),
        _make_req("c7", "CONFIRMED", RequirementCategory.ACCEPTANCE_CRITERIA, "Loads under 2s"),
    ]
    ready_eval = evaluate_development_readiness(
        confirmed=confirmed_complete,
        unclear=[],
        missing=[],
        conflicts=[],
    )
    assert ready_eval.readiness_score == 100
    assert ready_eval.readiness_status == ReadinessStatus.READY
    assert ready_eval.critical_blockers == []
    assert sum(b.earned_points for b in ready_eval.score_breakdown) == ready_eval.readiness_score

    # Empty/vague scope should be NOT_READY
    not_ready_eval = evaluate_development_readiness(
        confirmed=[],
        unclear=[_make_req("u1", "UNCLEAR", RequirementCategory.GENERAL, "Vague idea")],
        missing=[
            MissingInformationItem(
                id="m1",
                title="Core features",
                description="Missing",
                category=RequirementCategory.FEATURE,
                impact=ImpactLevel.HIGH,
            )
        ],
        conflicts=[],
    )
    assert not_ready_eval.readiness_status == ReadinessStatus.NOT_READY
    assert len(not_ready_eval.critical_blockers) >= 1
    assert (
        sum(b.earned_points for b in not_ready_eval.score_breakdown)
        == not_ready_eval.readiness_score
    )


def test_brief_builder_marks_unconfirmed_fields_to_be_confirmed():
    confirmed = [
        _make_req("c1", "CONFIRMED", RequirementCategory.FEATURE, "PDF Downloads"),
    ]
    raw_brief = RawBriefData(
        project_overview="Client requested a portal for downloading PDFs.",
        objectives=[],
        constraints=[],
        deadlines=[],
        responsibilities=[],
        acceptance_criteria=[],
    )

    brief = build_project_brief(
        project_name=None,
        raw_brief=raw_brief,
        confirmed=confirmed,
    )

    assert brief.project_name == "Untitled Project Scope"
    assert brief.deadlines == [TBC_MARKER]
    assert brief.responsibilities == [TBC_MARKER]
    assert brief.acceptance_criteria == [TBC_MARKER]
    assert "Deadlines" in brief.unresolved_fields
    assert "Acceptance Criteria" in brief.unresolved_fields
    assert any("PDF Downloads" in feat for feat in brief.confirmed_features)
