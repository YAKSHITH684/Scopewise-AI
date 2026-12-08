from __future__ import annotations

from app.models.schemas import (
    DevelopmentReadiness,
    ImpactLevel,
    MissingInformationItem,
    ReadinessBreakdownItem,
    ReadinessStatus,
    RequirementCategory,
    VerifiedConflict,
    VerifiedRequirement,
)


def evaluate_development_readiness(
    confirmed: list[VerifiedRequirement],
    unclear: list[VerifiedRequirement],
    missing: list[MissingInformationItem],
    conflicts: list[VerifiedConflict],
) -> DevelopmentReadiness:
    """
    Evaluate whether the project has sufficient verified information to start development.
    Uses a transparent 100-point weighted breakdown across 5 dimensions.
    """
    breakdown: list[ReadinessBreakdownItem] = []
    critical_blockers: list[str] = []
    recommended_actions: list[str] = []

    # 1. Core Deliverables & Features (30 pts)
    confirmed_deliv_feat = [
        r
        for r in confirmed
        if r.category in {RequirementCategory.DELIVERABLE, RequirementCategory.FEATURE, RequirementCategory.OBJECTIVE}
    ]
    missing_deliv = [m for m in missing if m.category == RequirementCategory.DELIVERABLE]
    if len(confirmed_deliv_feat) >= 3 and not missing_deliv:
        pts_1 = 30
        status_1 = "PASS"
        detail_1 = f"{len(confirmed_deliv_feat)} confirmed deliverables/features with no deliverable gaps."
    elif len(confirmed_deliv_feat) >= 1:
        pts_1 = 18 if not missing_deliv else 12
        status_1 = "PARTIAL"
        detail_1 = (
            f"{len(confirmed_deliv_feat)} confirmed deliverable/feature item(s), "
            f"with {len(missing_deliv)} missing deliverable gap(s)."
        )
    else:
        pts_1 = 0
        status_1 = "MISSING"
        detail_1 = "No confirmed deliverables or concrete features were identified."
        critical_blockers.append("No confirmed core deliverables or features exist to scope the build.")

    breakdown.append(
        ReadinessBreakdownItem(
            criterion="Core Deliverables & Features",
            max_points=30,
            earned_points=pts_1,
            status=status_1,
            detail=detail_1,
        )
    )

    # 2. Scope Precision & Low Ambiguity (25 pts)
    total_reqs = len(confirmed) + len(unclear)
    if total_reqs == 0:
        pts_2 = 0
        status_2 = "MISSING"
        detail_2 = "No verifiable requirements extracted from the request."
        critical_blockers.append("Request lacks verifiable requirements.")
    elif not unclear:
        pts_2 = 25
        status_2 = "PASS"
        detail_2 = "All extracted requirements are explicit and verifiable."
    else:
        confirmed_ratio = len(confirmed) / total_reqs
        pts_2 = max(4, round(25 * confirmed_ratio) - min(8, len(unclear) * 2))
        pts_2 = max(0, min(25, pts_2))
        status_2 = "PARTIAL" if pts_2 >= 10 else "MISSING"
        detail_2 = f"{len(confirmed)} confirmed vs. {len(unclear)} unclear requirement(s)."
        if len(unclear) >= 3:
            critical_blockers.append(
                f"{len(unclear)} requirements contain ambiguous or unmeasurable language."
            )

    breakdown.append(
        ReadinessBreakdownItem(
            criterion="Scope Precision & Low Ambiguity",
            max_points=25,
            earned_points=pts_2,
            status=status_2,
            detail=detail_2,
        )
    )

    # 3. Timeline & Constraints Clarity (15 pts)
    has_deadline = any(r.category == RequirementCategory.DEADLINE for r in confirmed)
    has_constraints = any(r.category == RequirementCategory.CONSTRAINT for r in confirmed)
    unclear_deadline = any(r.category == RequirementCategory.DEADLINE for r in unclear)
    if has_deadline and has_constraints and not unclear_deadline:
        pts_3 = 15
        status_3 = "PASS"
        detail_3 = "Explicit timeline and technical/budget constraints are stated."
    elif has_deadline or has_constraints:
        pts_3 = 8
        status_3 = "PARTIAL"
        detail_3 = "Partial timeline or constraint info provided; missing one or more specifics."
    else:
        pts_3 = 0
        status_3 = "MISSING"
        detail_3 = "Neither explicit deadlines nor concrete constraints were stated."

    breakdown.append(
        ReadinessBreakdownItem(
            criterion="Timeline & Constraints",
            max_points=15,
            earned_points=pts_3,
            status=status_3,
            detail=detail_3,
        )
    )

    # 4. Responsibilities & Ownership (15 pts)
    has_resp = any(r.category == RequirementCategory.RESPONSIBILITY for r in confirmed)
    missing_resp = [m for m in missing if m.category == RequirementCategory.RESPONSIBILITY]
    if has_resp and not missing_resp:
        pts_4 = 15
        status_4 = "PASS"
        detail_4 = "Client and delivery responsibilities are explicitly defined."
    elif has_resp:
        pts_4 = 8
        status_4 = "PARTIAL"
        detail_4 = "Some responsibilities stated, though ownership gaps remain."
    else:
        pts_4 = 0
        status_4 = "MISSING"
        detail_4 = "Responsibilities (assets, content, hosting, approvals) are undefined."

    breakdown.append(
        ReadinessBreakdownItem(
            criterion="Responsibilities & Ownership",
            max_points=15,
            earned_points=pts_4,
            status=status_4,
            detail=detail_4,
        )
    )

    # 5. Acceptance Criteria & Conflict-Free Scope (15 pts)
    has_ac = any(r.category == RequirementCategory.ACCEPTANCE_CRITERIA for r in confirmed)
    if conflicts:
        pts_5 = 0
        status_5 = "MISSING"
        detail_5 = f"{len(conflicts)} conflicting requirement(s) block sign-off readiness."
        critical_blockers.append(
            f"{len(conflicts)} conflicting statement(s) must be resolved before implementation."
        )
    elif has_ac:
        pts_5 = 15
        status_5 = "PASS"
        detail_5 = "Acceptance criteria explicitly stated with zero detected conflicts."
    else:
        pts_5 = 5
        status_5 = "PARTIAL"
        detail_5 = "No conflicting statements detected, but acceptance criteria are missing."

    breakdown.append(
        ReadinessBreakdownItem(
            criterion="Acceptance Criteria & Consistency",
            max_points=15,
            earned_points=pts_5,
            status=status_5,
            detail=detail_5,
        )
    )

    high_missing = [m for m in missing if m.impact == ImpactLevel.HIGH]
    for item in high_missing[:3]:
        blocker_msg = f"Missing high-impact info: {item.title}"
        if blocker_msg not in critical_blockers:
            critical_blockers.append(blocker_msg)

    readiness_score = max(0, min(100, sum(item.earned_points for item in breakdown)))

    if readiness_score >= 80 and not critical_blockers:
        readiness_status = ReadinessStatus.READY
    elif readiness_score >= 50 and not conflicts:
        readiness_status = ReadinessStatus.NEEDS_CLARIFICATION
    else:
        readiness_status = ReadinessStatus.NOT_READY

    unresolved_requirements = [
        f"[UNCLEAR] {r.title}" for r in unclear
    ] + [
        f"[MISSING - {m.impact.value}] {m.title}" for m in missing
    ]

    if conflicts:
        recommended_actions.append("Resolve all conflicting client statements before architecture or estimation.")
    if unclear:
        recommended_actions.append(
            f"Send the {len(unclear)} ambiguous requirement(s) back to the client with concrete options."
        )
    if high_missing:
        recommended_actions.append(
            "Collect answers for MUST ASK clarification questions covering high-impact missing gaps."
        )
    if not has_deadline:
        recommended_actions.append("Confirm target launch date or milestone schedule before committing capacity.")
    if not has_ac:
        recommended_actions.append("Agree on explicit acceptance criteria and revision limits in the project brief.")
    if not recommended_actions:
        recommended_actions.append("Review the generated project brief with the client for final sign-off.")

    explanation = (
        f"Score ({readiness_score}/100) equals the sum of 5 weighted criteria: "
        + ", ".join(
            f"{b.criterion} ({b.earned_points}/{b.max_points})"
            for b in breakdown
        )
        + ". Thresholds: READY >= 80 with zero critical blockers; NEEDS_CLARIFICATION 50-79; NOT_READY < 50 or active conflicts."
    )

    return DevelopmentReadiness(
        readiness_score=readiness_score,
        readiness_status=readiness_status,
        unresolved_requirements=unresolved_requirements,
        critical_blockers=critical_blockers,
        recommended_next_actions=recommended_actions,
        score_breakdown=breakdown,
        calculation_explanation=explanation,
    )
