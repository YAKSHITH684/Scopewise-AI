from __future__ import annotations

from app.models.schemas import (
    ImpactLevel,
    MissingInformationItem,
    RequirementCategory,
    RiskFactor,
    RiskLevel,
    ScopeRiskAnalysis,
    VerifiedConflict,
    VerifiedRequirement,
)


METHODOLOGY_NOTE = (
    "Heuristic indicator only: this score is calculated deterministically from detected "
    "ambiguities, missing scope fields, and conflicting statements in the provided text. "
    "It is an explainable triage aid and is NOT a scientifically validated prediction of project outcome."
)


def _has_category(
    confirmed: list[VerifiedRequirement],
    category: RequirementCategory,
) -> bool:
    return any(req.category == category for req in confirmed)


def _missing_in_category(
    missing: list[MissingInformationItem],
    category: RequirementCategory,
) -> list[MissingInformationItem]:
    return [item for item in missing if item.category == category]


def analyze_scope_risk(
    confirmed: list[VerifiedRequirement],
    unclear: list[VerifiedRequirement],
    missing: list[MissingInformationItem],
    conflicts: list[VerifiedConflict],
    vague_expressions: list[str],
) -> ScopeRiskAnalysis:
    """
    Compute an explainable, deterministic Scope Risk Analysis across 6 risk dimensions:
    1. Vague descriptions
    2. Missing deliverables
    3. Undefined deadlines
    4. Unclear responsibilities
    5. Conflicting statements
    6. Undefined acceptance criteria
    """
    factors: list[RiskFactor] = []

    # 1. Vague descriptions
    if unclear or vague_expressions:
        points = min(25, len(unclear) * 6 + min(len(vague_expressions), 5) * 2)
        severity = (
            ImpactLevel.HIGH
            if len(unclear) >= 3 or len(vague_expressions) >= 4
            else ImpactLevel.MEDIUM
        )
        evidence = [f'"{req.supporting_quote}" ({req.title})' for req in unclear[:4]]
        if not evidence and vague_expressions:
            evidence = [f'Vague term detected: "{term}"' for term in vague_expressions[:5]]
        factors.append(
            RiskFactor(
                category="Vague Descriptions",
                title=f"{len(unclear)} unclear requirement(s) and {len(vague_expressions)} vague expression(s)",
                severity=severity,
                points=points,
                explanation=(
                    "Subjective or unquantified phrases create differing expectations between "
                    "client and delivery team, increasing rework risk."
                ),
                evidence=evidence,
            )
        )

    # 2. Missing deliverables
    has_confirmed_deliverables = _has_category(confirmed, RequirementCategory.DELIVERABLE)
    missing_deliverables = _missing_in_category(missing, RequirementCategory.DELIVERABLE)
    if not has_confirmed_deliverables or missing_deliverables:
        points = 20 if not has_confirmed_deliverables else min(18, len(missing_deliverables) * 8)
        severity = ImpactLevel.HIGH if not has_confirmed_deliverables else ImpactLevel.MEDIUM
        evidence = [item.title for item in missing_deliverables[:4]]
        if not has_confirmed_deliverables and not evidence:
            evidence = ["No concrete deliverable was explicitly confirmed in the request."]
        factors.append(
            RiskFactor(
                category="Missing Deliverables",
                title="Incomplete or unconfirmed deliverable boundaries",
                severity=severity,
                points=points,
                explanation=(
                    "Without explicit tangible deliverables (e.g., pages, APIs, admin panel, "
                    "deployment artifacts), scope boundaries remain open to interpretation."
                ),
                evidence=evidence,
            )
        )

    # 3. Undefined deadlines
    has_confirmed_deadline = _has_category(confirmed, RequirementCategory.DEADLINE)
    missing_deadlines = _missing_in_category(missing, RequirementCategory.DEADLINE)
    unclear_deadlines = [req for req in unclear if req.category == RequirementCategory.DEADLINE]
    if not has_confirmed_deadline or missing_deadlines or unclear_deadlines:
        points = 15 if not has_confirmed_deadline else 10
        severity = ImpactLevel.HIGH if unclear_deadlines or not has_confirmed_deadline else ImpactLevel.MEDIUM
        evidence = [f'"{req.supporting_quote}"' for req in unclear_deadlines[:3]]
        evidence.extend(item.title for item in missing_deadlines[:3])
        if not evidence:
            evidence = ["No concrete target date or milestone schedule was stated."]
        factors.append(
            RiskFactor(
                category="Undefined Deadlines",
                title="Target timeline or milestone schedule is missing or vague",
                severity=severity,
                points=points,
                explanation=(
                    "Missing or non-specific delivery dates (such as 'ASAP' or 'soon') prevent "
                    "accurate capacity planning and prioritization."
                ),
                evidence=evidence,
            )
        )

    # 4. Unclear responsibilities
    has_confirmed_resp = _has_category(confirmed, RequirementCategory.RESPONSIBILITY)
    missing_resp = _missing_in_category(missing, RequirementCategory.RESPONSIBILITY)
    unclear_resp = [req for req in unclear if req.category == RequirementCategory.RESPONSIBILITY]
    if not has_confirmed_resp or missing_resp or unclear_resp:
        points = 14 if not has_confirmed_resp else 8
        severity = ImpactLevel.MEDIUM if not has_confirmed_resp else ImpactLevel.LOW
        evidence = [f'"{req.supporting_quote}"' for req in unclear_resp[:3]]
        evidence.extend(item.title for item in missing_resp[:3])
        if not evidence:
            evidence = ["Client vs. developer responsibilities (content, assets, hosting, QA) are unstated."]
        factors.append(
            RiskFactor(
                category="Unclear Responsibilities",
                title="Ownership of content, assets, hosting, or approvals is undefined",
                severity=severity,
                points=points,
                explanation=(
                    "Undefined ownership frequently delays handoffs when teams assume the other "
                    "party will provide copywriting, design assets, API keys, or infrastructure."
                ),
                evidence=evidence,
            )
        )

    # 5. Conflicting statements
    if conflicts:
        points = min(25, len(conflicts) * 15)
        evidence = [
            f'{c.title}: "{c.first_quote}" vs. "{c.second_quote}"'
            for c in conflicts[:3]
        ]
        factors.append(
            RiskFactor(
                category="Conflicting Statements",
                title=f"{len(conflicts)} contradictory requirement(s) detected",
                severity=ImpactLevel.HIGH,
                points=points,
                explanation=(
                    "Direct contradictions inside the request cannot be implemented simultaneously "
                    "and require explicit client resolution before architecture or build begins."
                ),
                evidence=evidence,
            )
        )

    # 6. Undefined acceptance criteria
    has_confirmed_ac = _has_category(confirmed, RequirementCategory.ACCEPTANCE_CRITERIA)
    missing_ac = _missing_in_category(missing, RequirementCategory.ACCEPTANCE_CRITERIA)
    if not has_confirmed_ac or missing_ac:
        points = 12 if not has_confirmed_ac else 7
        evidence = [item.title for item in missing_ac[:3]]
        if not evidence:
            evidence = ["No explicit acceptance or sign-off criteria were stated."]
        factors.append(
            RiskFactor(
                category="Undefined Acceptance Criteria",
                title="Definition of done and sign-off criteria are not specified",
                severity=ImpactLevel.MEDIUM,
                points=points,
                explanation=(
                    "Without explicit acceptance criteria, it is harder to verify completion and "
                    "avoid open-ended revision cycles."
                ),
                evidence=evidence,
            )
        )

    # Additional high-impact missing information penalty (capped)
    other_high_missing = [
        item
        for item in missing
        if item.impact == ImpactLevel.HIGH
        and item.category
        not in {
            RequirementCategory.DELIVERABLE,
            RequirementCategory.DEADLINE,
            RequirementCategory.RESPONSIBILITY,
            RequirementCategory.ACCEPTANCE_CRITERIA,
        }
    ]
    if other_high_missing:
        points = min(14, len(other_high_missing) * 5)
        factors.append(
            RiskFactor(
                category="Critical Missing Context",
                title=f"{len(other_high_missing)} high-impact scope gap(s) identified",
                severity=ImpactLevel.HIGH,
                points=points,
                explanation=(
                    "Core technical or functional parameters needed for estimation are absent."
                ),
                evidence=[item.title for item in other_high_missing[:4]],
            )
        )

    raw_score = sum(factor.points for factor in factors)
    risk_score = max(0, min(100, raw_score))

    if risk_score >= 80:
        risk_level = RiskLevel.CRITICAL
    elif risk_score >= 60:
        risk_level = RiskLevel.HIGH
    elif risk_score >= 30:
        risk_level = RiskLevel.MEDIUM
    else:
        risk_level = RiskLevel.LOW

    return ScopeRiskAnalysis(
        risk_score=risk_score,
        risk_level=risk_level,
        factors=factors,
        methodology_note=METHODOLOGY_NOTE,
    )
