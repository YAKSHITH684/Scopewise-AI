from __future__ import annotations

from app.models.schemas import (
    DeliverableChecklistItem,
    MissingInformationItem,
    ProjectBrief,
    RawBriefData,
    RequirementCategory,
    RequirementLabel,
    VerifiedRequirement,
)

TBC_MARKER = "To be confirmed"


def _dedupe_preserve_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        cleaned = item.strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def build_deliverables_checklist(
    confirmed: list[VerifiedRequirement],
    unclear: list[VerifiedRequirement],
    missing: list[MissingInformationItem],
) -> list[DeliverableChecklistItem]:
    """Build deliverables checklist strictly grounded in verified items and detected gaps."""
    checklist: list[DeliverableChecklistItem] = []

    for req in confirmed:
        if req.category in {RequirementCategory.DELIVERABLE, RequirementCategory.FEATURE}:
            checklist.append(
                DeliverableChecklistItem(
                    id=f"del-{req.id}",
                    title=req.title,
                    status=RequirementLabel.CONFIRMED,
                    source=req.source,
                    supporting_quote=req.supporting_quote,
                    notes=req.description,
                )
            )

    for req in unclear:
        if req.category in {RequirementCategory.DELIVERABLE, RequirementCategory.FEATURE}:
            checklist.append(
                DeliverableChecklistItem(
                    id=f"del-{req.id}",
                    title=req.title,
                    status=RequirementLabel.UNCLEAR,
                    source=req.source,
                    supporting_quote=req.supporting_quote,
                    notes=req.ambiguity_reason or req.description,
                )
            )

    for miss in missing:
        if miss.category == RequirementCategory.DELIVERABLE:
            checklist.append(
                DeliverableChecklistItem(
                    id=f"del-{miss.id}",
                    title=miss.title,
                    status=RequirementLabel.MISSING,
                    source=None,
                    supporting_quote=None,
                    notes=miss.description,
                )
            )

    return checklist


def build_project_brief(
    project_name: str | None,
    raw_brief: RawBriefData,
    confirmed: list[VerifiedRequirement],
) -> ProjectBrief:
    """
    Construct an evidence-based editable project brief.
    Any section without explicitly confirmed facts is marked 'To be confirmed'.
    """
    unresolved_fields: list[str] = []

    confirmed_deliverables = _dedupe_preserve_order(
        [
            f"{r.title} — {r.description}"
            for r in confirmed
            if r.category == RequirementCategory.DELIVERABLE
        ]
    )
    confirmed_features = _dedupe_preserve_order(
        [
            f"{r.title} — {r.description}"
            for r in confirmed
            if r.category == RequirementCategory.FEATURE
        ]
    )
    objectives = _dedupe_preserve_order(
        raw_brief.objectives
        + [r.description for r in confirmed if r.category == RequirementCategory.OBJECTIVE]
    )
    constraints = _dedupe_preserve_order(
        raw_brief.constraints
        + [r.description for r in confirmed if r.category == RequirementCategory.CONSTRAINT]
    )
    deadlines = _dedupe_preserve_order(
        raw_brief.deadlines
        + [r.description for r in confirmed if r.category == RequirementCategory.DEADLINE]
    )
    responsibilities = _dedupe_preserve_order(
        raw_brief.responsibilities
        + [r.description for r in confirmed if r.category == RequirementCategory.RESPONSIBILITY]
    )
    acceptance_criteria = _dedupe_preserve_order(
        raw_brief.acceptance_criteria
        + [r.description for r in confirmed if r.category == RequirementCategory.ACCEPTANCE_CRITERIA]
    )

    if not objectives:
        objectives = [TBC_MARKER]
        unresolved_fields.append("Objectives")
    if not confirmed_deliverables:
        confirmed_deliverables = [TBC_MARKER]
        unresolved_fields.append("Confirmed Deliverables")
    if not confirmed_features:
        confirmed_features = [TBC_MARKER]
        unresolved_fields.append("Confirmed Features")
    if not constraints:
        constraints = [TBC_MARKER]
        unresolved_fields.append("Constraints")
    if not deadlines:
        deadlines = [TBC_MARKER]
        unresolved_fields.append("Deadlines")
    if not responsibilities:
        responsibilities = [TBC_MARKER]
        unresolved_fields.append("Responsibilities")
    if not acceptance_criteria:
        acceptance_criteria = [TBC_MARKER]
        unresolved_fields.append("Acceptance Criteria")

    return ProjectBrief(
        project_name=project_name or "Untitled Project Scope",
        project_overview=raw_brief.project_overview.strip(),
        objectives=objectives,
        confirmed_deliverables=confirmed_deliverables,
        confirmed_features=confirmed_features,
        constraints=constraints,
        deadlines=deadlines,
        responsibilities=responsibilities,
        acceptance_criteria=acceptance_criteria,
        unresolved_fields=unresolved_fields,
    )
