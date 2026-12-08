from __future__ import annotations

import json
from typing import Any, Protocol

from app.models.advanced_schemas import (
    ChangeTrackerRequest,
    ChangeTrackerResponse,
    CreepSeverity,
    NegotiationDraft,
    NegotiationRequest,
    NegotiationResponse,
    ProposalDocument,
    ProposalRequest,
    ProposalResponse,
    RequirementEvidenceInput,
    ScopeAdditionItem,
    ScopeCreepRequest,
    ScopeCreepResponse,
    ScopeExpansionItem,
    ScopeRemovalItem,
    TimelinePhaseSummary,
    TimelineRequest,
    TimelineResponse,
    TimelineTask,
    TraceabilityRequest,
    TraceabilityResponse,
    TraceabilityRow,
    TrackedChangeItem,
    VersionTransitionSummary,
)
from app.models.schemas import ImpactLevel, QuoteSource, RequirementCategory
from app.services.advanced_prompts import (
    SYSTEM_PROMPT_CHANGE_TRACKER,
    SYSTEM_PROMPT_NEGOTIATION,
    SYSTEM_PROMPT_PROPOSAL,
    SYSTEM_PROMPT_SCOPE_CREEP,
    SYSTEM_PROMPT_TIMELINE,
    SYSTEM_PROMPT_TRACEABILITY,
    normalize_change_tracker_dict,
    normalize_negotiation_dict,
    normalize_proposal_dict,
    normalize_scope_creep_dict,
    normalize_timeline_dict,
    normalize_traceability_dict,
)
from app.services.groq_client import GroqAIProvider
from app.services.quotation_verifier import find_verified_quote

ESTIMATE_DISCLAIMER = (
    "AI-Estimated Projection: Task breakdowns, durations, and proposed acceptance checks are "
    "AI-assisted planning estimates and are NOT client-approved commitments."
)


class AdvancedAIProvider(Protocol):
    async def detect_scope_creep(
        self, request: ScopeCreepRequest
    ) -> dict[str, Any]: ...

    async def estimate_timeline(
        self, request: TimelineRequest
    ) -> dict[str, Any]: ...

    async def compare_versions(
        self,
        from_label: str,
        from_text: str,
        to_label: str,
        to_text: str,
    ) -> dict[str, Any]: ...

    async def generate_proposal(
        self, request: ProposalRequest
    ) -> dict[str, Any]: ...

    async def map_traceability(
        self, request: TraceabilityRequest
    ) -> dict[str, Any]: ...

    async def generate_negotiation(
        self, request: NegotiationRequest
    ) -> dict[str, Any]: ...


class GroqAdvancedAIProvider:
    """Groq-backed AI provider for the seven advanced ScopeWise AI modules."""

    def __init__(self, groq_provider: GroqAIProvider | None = None) -> None:
        self._groq = groq_provider or GroqAIProvider()

    async def detect_scope_creep(self, request: ScopeCreepRequest) -> dict[str, Any]:
        user_prompt = (
            f"Project: {request.project_name or 'Untitled Project'}\n"
            f"Baseline Confirmed Items: {json.dumps(request.baseline_confirmed)}\n\n"
            f"=== original_request ===\n{request.original_request}\n\n"
            f"=== updated_request ===\n{request.updated_request}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_SCOPE_CREEP, user_prompt)
        return normalize_scope_creep_dict(raw)

    async def estimate_timeline(self, request: TimelineRequest) -> dict[str, Any]:
        req_payload = [
            {
                "id": r.id,
                "label": r.label,
                "category": r.category.value,
                "title": r.title,
                "description": r.description,
                "supporting_quote": r.supporting_quote,
            }
            for r in [*request.confirmed_requirements, *request.unclear_requirements]
        ]
        user_prompt = (
            f"Project: {request.project_name}\n"
            f"Team Size: {request.team_size}, Hours/Day: {request.hours_per_day}\n"
            f"Explicit Client Deadlines: {json.dumps(request.explicit_deadlines)}\n"
            f"Verified Requirements:\n{json.dumps(req_payload, indent=2)}\n\n"
            f"=== original_request ===\n{request.project_request}"
            + (
                f"\n\n=== client_response ===\n{request.client_response}"
                if request.client_response
                else ""
            )
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_TIMELINE, user_prompt)
        return normalize_timeline_dict(raw)

    async def compare_versions(
        self,
        from_label: str,
        from_text: str,
        to_label: str,
        to_text: str,
    ) -> dict[str, Any]:
        user_prompt = (
            f"=== Version A ({from_label}) ===\n{from_text}\n\n"
            f"=== Version B ({to_label}) ===\n{to_text}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_CHANGE_TRACKER, user_prompt)
        return normalize_change_tracker_dict(raw)

    async def generate_proposal(self, request: ProposalRequest) -> dict[str, Any]:
        user_prompt = (
            f"Project: {request.project_name}\n"
            f"Prepared By: {request.prepared_by}\n"
            f"Client Name: {request.client_name}\n"
            f"Validity Days: {request.validity_days}\n\n"
            f"Verified Brief:\n{request.project_brief.model_dump_json(indent=2)}\n\n"
            f"Confirmed Requirements ({len(request.confirmed_requirements)}):\n"
            f"{json.dumps([r.model_dump() for r in request.confirmed_requirements], indent=2)}\n\n"
            f"Unclear Requirements (must be excluded or flagged as assumptions):\n"
            f"{json.dumps([r.model_dump() for r in request.unclear_requirements], indent=2)}\n\n"
            f"Missing Information Topics: {json.dumps(request.missing_information_titles)}\n"
            f"Provided Timeline Estimate Summary: {request.timeline_summary or 'Not provided'}\n"
            f"Provided Budget Estimate Summary: {request.budget_summary or 'Not provided'}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_PROPOSAL, user_prompt)
        return normalize_proposal_dict(raw)

    async def map_traceability(self, request: TraceabilityRequest) -> dict[str, Any]:
        reqs = [
            {
                "source_requirement_id": r.id,
                "label": r.label,
                "category": r.category.value,
                "title": r.title,
                "description": r.description,
                "original_quotation": r.supporting_quote,
            }
            for r in [*request.confirmed_requirements, *request.unclear_requirements]
        ]
        user_prompt = (
            f"Project: {request.project_name}\n"
            f"Deliverables Checklist: {json.dumps([d.model_dump() for d in request.deliverables_checklist])}\n"
            f"Client-Stated Acceptance Criteria: {json.dumps(request.acceptance_criteria)}\n"
            f"Timeline Tasks: {json.dumps(request.timeline_task_titles)}\n\n"
            f"Requirements to Trace:\n{json.dumps(reqs, indent=2)}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_TRACEABILITY, user_prompt)
        return normalize_traceability_dict(raw)

    async def generate_negotiation(self, request: NegotiationRequest) -> dict[str, Any]:
        user_prompt = (
            f"Project: {request.project_name}\n"
            f"Sender Name: {request.sender_name}\n"
            f"Client Name: {request.client_name}\n"
            f"Tone: {request.tone.value}\n"
            f"Focus Scenario: {request.focus_scenario.value}\n\n"
            f"=== original_request ===\n{request.project_request}\n\n"
            + (
                f"=== client_response ===\n{request.client_response}\n\n"
                if request.client_response
                else ""
            )
            + f"Unclear Requirements: {json.dumps([r.model_dump() for r in request.unclear_requirements])}\n"
            + f"Missing Information: {json.dumps(request.missing_information)}\n"
            + f"Conflicts: {json.dumps(request.conflicts)}\n"
            + f"Prioritized Questions: {json.dumps(request.clarification_questions)}\n"
            + f"Scope Creep Summary: {request.scope_creep_summary or 'None provided'}\n"
            + f"Estimated Timeline Note: {request.estimated_timeline_note or 'Not provided'}\n"
            + f"Estimated Budget Note: {request.estimated_budget_note or 'Not provided'}"
        )
        raw = await self._groq._complete_json(SYSTEM_PROMPT_NEGOTIATION, user_prompt)
        return normalize_negotiation_dict(raw)


def _impact_points(impact: str) -> int:
    return {"HIGH": 22, "MEDIUM": 12, "LOW": 6}.get(impact, 10)


def _compute_critical_path_hours(tasks: list[TimelineTask]) -> tuple[float, list[str]]:
    if not tasks:
        return 0.0, []
    by_id = {t.task_id: t for t in tasks}
    memo: dict[str, tuple[float, list[str]]] = {}

    def dfs(tid: str, visiting: set[str]) -> tuple[float, list[str]]:
        if tid in memo:
            return memo[tid]
        if tid in visiting or tid not in by_id:
            return 0.0, []
        visiting.add(tid)
        task = by_id[tid]
        best_pred_hours = 0.0
        best_pred_path: list[str] = []
        for dep in task.dependencies:
            if dep in by_id and dep != tid:
                dh, dp = dfs(dep, visiting)
                if dh > best_pred_hours:
                    best_pred_hours = dh
                    best_pred_path = dp
        visiting.remove(tid)
        result = (best_pred_hours + task.estimated_hours, [*best_pred_path, tid])
        memo[tid] = result
        return result

    best_total = 0.0
    best_path: list[str] = []
    for task in tasks:
        total, path = dfs(task.task_id, set())
        if total > best_total:
            best_total = total
            best_path = path
    return round(best_total, 2), best_path


def _format_proposal_markdown(proposal: ProposalDocument) -> str:
    def bullets(items: list[str]) -> str:
        vals = items if items else ["To be confirmed"]
        return "\n".join(f"- {item}" for item in vals)

    return "\n\n".join(
        [
            f"# {proposal.title}",
            f"**Prepared by:** {proposal.prepared_by} | **Prepared for:** {proposal.client_name} | **Validity:** {proposal.validity_days} days",
            f"## Executive Summary\n{proposal.executive_summary}",
            f"## Scope Overview\n{proposal.scope_overview}",
            f"## Confirmed Deliverables\n{bullets(proposal.confirmed_deliverables)}",
            f"## In-Scope Requirements\n{bullets(proposal.in_scope_requirements)}",
            f"## Exclusions & Out-of-Scope Boundaries\n{bullets(proposal.exclusions)}",
            f"## Assumptions Requiring Confirmation\n{bullets(proposal.assumptions)}",
            f"## Estimated Timeline\n{proposal.timeline_section}",
            f"## Estimated Budget\n{proposal.budget_section}",
            f"## Acceptance Criteria\n{bullets(proposal.acceptance_criteria)}",
            f"## Next Steps\n{bullets(proposal.next_steps)}",
            f"> **Note:** {proposal.estimate_disclaimer}",
        ]
    )


class AdvancedScopeService:
    """Orchestrates all AI-powered and evidence-grounded advanced ScopeWise modules."""

    def __init__(self, ai_provider: AdvancedAIProvider | None = None) -> None:
        self.ai_provider = ai_provider or GroqAdvancedAIProvider()

    # 1. AI Scope Creep Detector
    async def detect_scope_creep(self, request: ScopeCreepRequest) -> ScopeCreepResponse:
        raw = await self.ai_provider.detect_scope_creep(request)
        rejected_count = 0

        verified_additions: list[ScopeAdditionItem] = []
        for item in raw.get("added_work", []):
            match = find_verified_quote(
                quote=item["supporting_quote"],
                preferred_source=QuoteSource.ORIGINAL_REQUEST,
                original_request=request.updated_request,
            )
            if match is None:
                rejected_count += 1
                continue
            verified_additions.append(
                ScopeAdditionItem(
                    id=item["id"],
                    title=item["title"],
                    description=item["description"],
                    category=RequirementCategory(item["category"]),
                    impact=ImpactLevel(item["impact"]),
                    supporting_quote=match.exact_slice,
                    effort_delta_estimate=item["effort_delta_estimate"],
                )
            )

        verified_expansions: list[ScopeExpansionItem] = []
        for item in raw.get("expanded_requirements", []):
            orig_match = find_verified_quote(
                quote=item["original_quote"],
                preferred_source=QuoteSource.ORIGINAL_REQUEST,
                original_request=request.original_request,
            )
            upd_match = find_verified_quote(
                quote=item["updated_quote"],
                preferred_source=QuoteSource.ORIGINAL_REQUEST,
                original_request=request.updated_request,
            )
            if orig_match is None or upd_match is None:
                rejected_count += 1
                continue
            verified_expansions.append(
                ScopeExpansionItem(
                    id=item["id"],
                    title=item["title"],
                    description=item["description"],
                    original_quote=orig_match.exact_slice,
                    updated_quote=upd_match.exact_slice,
                    impact=ImpactLevel(item["impact"]),
                    effort_delta_estimate=item["effort_delta_estimate"],
                )
            )

        removed_items: list[ScopeRemovalItem] = []
        for item in raw.get("removed_or_deferred", []):
            orig_quote: str | None = None
            if item.get("original_quote"):
                m = find_verified_quote(
                    quote=item["original_quote"],
                    preferred_source=QuoteSource.ORIGINAL_REQUEST,
                    original_request=request.original_request,
                )
                if m is not None:
                    orig_quote = m.exact_slice
            removed_items.append(
                ScopeRemovalItem(
                    id=item["id"],
                    title=item["title"],
                    description=item["description"],
                    original_quote=orig_quote,
                )
            )

        score = min(
            100,
            sum(_impact_points(a.impact.value) for a in verified_additions)
            + sum(_impact_points(e.impact.value) for e in verified_expansions),
        )
        if score == 0:
            severity = CreepSeverity.NONE
        elif score < 25:
            severity = CreepSeverity.LOW
        elif score < 50:
            severity = CreepSeverity.MODERATE
        elif score < 75:
            severity = CreepSeverity.HIGH
        else:
            severity = CreepSeverity.CRITICAL

        project_name = request.project_name or "Untitled Project Scope"
        detected = bool(verified_additions or verified_expansions)
        actions = raw.get("recommended_actions") or [
            "Review newly introduced items with the client and issue a change-order estimate before starting work."
        ]

        report_lines = [
            f"# Scope-Change Report: {project_name}",
            f"**Scope Creep Score:** {score}/100 ({severity.value})",
            "",
            f"## Summary\n{raw['summary']}",
            "",
            "## Added Work (Verified in Updated Request)",
        ]
        if verified_additions:
            for item in verified_additions:
                report_lines.append(
                    f"- **{item.title}** [{item.impact.value}] ({item.effort_delta_estimate}): {item.description} — Quote: \"{item.supporting_quote}\""
                )
        else:
            report_lines.append("- No verified scope additions detected.")

        report_lines.append("")
        report_lines.append("## Expanded Requirements")
        if verified_expansions:
            for item in verified_expansions:
                report_lines.append(
                    f"- **{item.title}** [{item.impact.value}] ({item.effort_delta_estimate}): {item.description} (Before: \"{item.original_quote}\" -> After: \"{item.updated_quote}\")"
                )
        else:
            report_lines.append("- No verified requirement expansions detected.")

        if removed_items:
            report_lines.append("")
            report_lines.append("## Removed or Deferred Items")
            for item in removed_items:
                report_lines.append(f"- **{item.title}**: {item.description}")

        report_lines.append("")
        report_lines.append("## Recommended Actions")
        for act in actions:
            report_lines.append(f"- {act}")

        return ScopeCreepResponse(
            project_name=project_name,
            scope_creep_detected=detected,
            scope_creep_score=score,
            severity=severity,
            summary=raw["summary"],
            added_work=verified_additions,
            expanded_requirements=verified_expansions,
            removed_or_deferred=removed_items,
            recommended_actions=actions,
            rejected_unverified_count=rejected_count,
            change_report_markdown="\n".join(report_lines),
            estimate_disclaimer=ESTIMATE_DISCLAIMER,
        )

    # 2. AI Project Timeline Estimator
    async def estimate_timeline(self, request: TimelineRequest) -> TimelineResponse:
        raw = await self.ai_provider.estimate_timeline(request)
        req_map: dict[str, RequirementEvidenceInput] = {
            r.id: r for r in [*request.confirmed_requirements, *request.unclear_requirements]
        }
        valid_ids = {t["task_id"] for t in raw.get("tasks", [])}

        tasks: list[TimelineTask] = []
        for item in raw.get("tasks", []):
            req_id = item.get("linked_requirement_id")
            linked = req_map.get(req_id) if req_id else None
            hours = float(item["estimated_hours"])
            days = round(max(0.1, hours / request.hours_per_day), 2)
            deps = [d for d in item.get("dependencies", []) if d in valid_ids and d != item["task_id"]]
            readiness = (
                "NEEDS_CLARIFICATION"
                if (linked and linked.label == "UNCLEAR") or item["readiness_note"] == "NEEDS_CLARIFICATION"
                else "READY"
            )
            tasks.append(
                TimelineTask(
                    task_id=item["task_id"],
                    phase=item["phase"],
                    title=item["title"],
                    description=item["description"],
                    linked_requirement_id=linked.id if linked else None,
                    linked_requirement_title=linked.title if linked else None,
                    evidence_quote=linked.supporting_quote if linked else None,
                    estimated_hours=round(hours, 2),
                    estimated_days=days,
                    dependencies=deps,
                    readiness_note=readiness,
                )
            )

        phase_buckets: dict[str, list[TimelineTask]] = {}
        for t in tasks:
            phase_buckets.setdefault(t.phase, []).append(t)

        phases = [
            TimelinePhaseSummary(
                phase=phase,
                task_count=len(items),
                total_hours=round(sum(x.estimated_hours for x in items), 2),
                estimated_days=round(
                    sum(x.estimated_hours for x in items) / (request.hours_per_day * request.team_size),
                    2,
                ),
            )
            for phase, items in phase_buckets.items()
        ]

        total_hours = round(sum(t.estimated_hours for t in tasks), 2)
        critical_hours, critical_path = _compute_critical_path_hours(tasks)
        parallel_days = total_hours / (request.hours_per_day * request.team_size) if tasks else 0.0
        critical_days = critical_hours / request.hours_per_day if tasks else 0.0
        calendar_days = round(max(parallel_days, critical_days), 1)
        weeks = round(calendar_days / 5.0, 1) if calendar_days else 0.0

        deadlines = [
            d.strip()
            for d in request.explicit_deadlines
            if d.strip()
        ] or ["To be confirmed"]

        return TimelineResponse(
            project_name=request.project_name,
            tasks=tasks,
            phases=phases,
            total_estimated_hours=total_hours,
            estimated_calendar_days=calendar_days,
            estimated_weeks=weeks,
            critical_path_task_ids=critical_path,
            client_stated_deadlines=deadlines,
            timeline_risks=raw.get("timeline_risks", []),
            estimate_disclaimer=ESTIMATE_DISCLAIMER,
        )

    # 4. AI Requirement Change Tracker
    async def track_changes(self, request: ChangeTrackerRequest) -> ChangeTrackerResponse:
        transitions: list[VersionTransitionSummary] = []
        all_changes: list[TrackedChangeItem] = []
        rejected_count = 0
        change_seq = 1

        for idx in range(len(request.versions) - 1):
            v_from = request.versions[idx]
            v_to = request.versions[idx + 1]
            raw = await self.ai_provider.compare_versions(
                from_label=v_from.version_label,
                from_text=v_from.content,
                to_label=v_to.version_label,
                to_text=v_to.content,
            )

            added_c = 0
            removed_c = 0
            modified_c = 0

            for item in raw.get("changes", []):
                ctype = item["change_type"]
                prev_q: str | None = None
                upd_q: str | None = None

                if ctype == "ADDED":
                    if not item.get("updated_quote"):
                        rejected_count += 1
                        continue
                    m_to = find_verified_quote(
                        quote=item["updated_quote"],
                        preferred_source=QuoteSource.ORIGINAL_REQUEST,
                        original_request=v_to.content,
                    )
                    if m_to is None:
                        rejected_count += 1
                        continue
                    upd_q = m_to.exact_slice
                    added_c += 1

                elif ctype == "REMOVED":
                    if not item.get("previous_quote"):
                        rejected_count += 1
                        continue
                    m_from = find_verified_quote(
                        quote=item["previous_quote"],
                        preferred_source=QuoteSource.ORIGINAL_REQUEST,
                        original_request=v_from.content,
                    )
                    if m_from is None:
                        rejected_count += 1
                        continue
                    prev_q = m_from.exact_slice
                    removed_c += 1

                else:  # MODIFIED
                    if not item.get("previous_quote") or not item.get("updated_quote"):
                        rejected_count += 1
                        continue
                    m_from = find_verified_quote(
                        quote=item["previous_quote"],
                        preferred_source=QuoteSource.ORIGINAL_REQUEST,
                        original_request=v_from.content,
                    )
                    m_to = find_verified_quote(
                        quote=item["updated_quote"],
                        preferred_source=QuoteSource.ORIGINAL_REQUEST,
                        original_request=v_to.content,
                    )
                    if m_from is None or m_to is None:
                        rejected_count += 1
                        continue
                    prev_q = m_from.exact_slice
                    upd_q = m_to.exact_slice
                    modified_c += 1

                all_changes.append(
                    TrackedChangeItem(
                        id=f"chg-{change_seq}",
                        change_type=ctype,
                        from_version=v_from.version_label,
                        to_version=v_to.version_label,
                        title=item["title"],
                        description=item["description"],
                        previous_quote=prev_q,
                        updated_quote=upd_q,
                        impact=ImpactLevel(item["impact"]),
                    )
                )
                change_seq += 1

            transitions.append(
                VersionTransitionSummary(
                    from_version=v_from.version_label,
                    to_version=v_to.version_label,
                    added_count=added_c,
                    removed_count=removed_c,
                    modified_count=modified_c,
                    unchanged_titles=raw.get("unchanged_titles", []),
                    summary=raw["summary"],
                )
            )

        project_name = request.project_name or "Untitled Project Scope"
        md_lines = [f"# Requirement Change Log: {project_name}", ""]
        for tr in transitions:
            md_lines.append(f"## {tr.from_version} -> {tr.to_version}")
            md_lines.append(tr.summary)
            tr_changes = [
                c for c in all_changes if c.from_version == tr.from_version and c.to_version == tr.to_version
            ]
            for c in tr_changes:
                md_lines.append(f"- **[{c.change_type}] {c.title}**: {c.description}")
            md_lines.append("")

        return ChangeTrackerResponse(
            project_name=project_name,
            version_count=len(request.versions),
            transitions=transitions,
            changes=all_changes,
            total_added=sum(1 for c in all_changes if c.change_type == "ADDED"),
            total_removed=sum(1 for c in all_changes if c.change_type == "REMOVED"),
            total_modified=sum(1 for c in all_changes if c.change_type == "MODIFIED"),
            rejected_unverified_count=rejected_count,
            changelog_markdown="\n".join(md_lines).strip(),
        )

    # 5. Professional Proposal Generator
    async def generate_proposal(self, request: ProposalRequest) -> ProposalResponse:
        raw = await self.ai_provider.generate_proposal(request)

        # Preserve strict ground truth for acceptance criteria & confirmed deliverables
        has_client_acceptance = any(
            c.strip() and c.strip().lower() != "to be confirmed"
            for c in request.project_brief.acceptance_criteria
        )
        acceptance_criteria = (
            request.project_brief.acceptance_criteria
            if has_client_acceptance
            else ["To be confirmed with client prior to kickoff"]
        )

        confirmed_deliverables = (
            raw.get("confirmed_deliverables")
            or request.project_brief.confirmed_deliverables
            or ["To be confirmed"]
        )
        in_scope = (
            raw.get("in_scope_requirements")
            or [f"{r.title}: {r.description}" for r in request.confirmed_requirements]
            or ["To be confirmed"]
        )
        exclusions = raw.get("exclusions") or [
            f"Unresolved / needs clarification: {r.title}" for r in request.unclear_requirements
        ] or ["Items not explicitly confirmed in the signed scope agreement."]

        proposal = ProposalDocument(
            title=f"Project Scope Proposal: {request.project_name}",
            prepared_by=request.prepared_by,
            client_name=request.client_name,
            validity_days=request.validity_days,
            executive_summary=raw["executive_summary"],
            scope_overview=raw["scope_overview"],
            confirmed_deliverables=confirmed_deliverables,
            in_scope_requirements=in_scope,
            exclusions=exclusions,
            assumptions=raw.get("assumptions")
            or ["All unclear requirements and missing dependencies require written client confirmation prior to build."],
            timeline_section=raw["timeline_section"],
            budget_section=raw["budget_section"],
            acceptance_criteria=acceptance_criteria,
            next_steps=raw.get("next_steps")
            or ["Review proposal scope, confirm open questions, and approve final kickoff brief."],
            estimate_disclaimer=(
                "Confirmed scope items reflect verbatim client statements; timeline, budget, and "
                "assumptions are estimates pending explicit client sign-off."
            ),
        )
        return ProposalResponse(proposal=proposal, markdown=_format_proposal_markdown(proposal))

    # 6. Requirement Traceability Matrix
    async def build_traceability_matrix(
        self, request: TraceabilityRequest
    ) -> TraceabilityResponse:
        all_reqs: list[RequirementEvidenceInput] = [
            *request.confirmed_requirements,
            *request.unclear_requirements,
        ]
        if not all_reqs:
            return TraceabilityResponse(
                project_name=request.project_name,
                rows=[],
                confirmed_count=0,
                needs_clarification_count=0,
                evidence_coverage_percent=100.0,
            )

        raw = await self.ai_provider.map_traceability(request)
        mapped_by_id = {
            m["source_requirement_id"]: m for m in raw.get("mappings", [])
        }
        has_client_acceptance = any(
            c.strip() and c.strip().lower() != "to be confirmed"
            for c in request.acceptance_criteria
        )

        rows: list[TraceabilityRow] = []
        for idx, req in enumerate(all_reqs, start=1):
            ai_map = mapped_by_id.get(req.id, {})
            is_confirmed = req.label == "CONFIRMED"
            rows.append(
                TraceabilityRow(
                    trace_id=f"REQ-{idx:03d}",
                    source_requirement_id=req.id,
                    title=req.title,
                    category=req.category,
                    approval_status="CLIENT_CONFIRMED" if is_confirmed else "NEEDS_CLARIFICATION",
                    original_quotation=req.supporting_quote,
                    quote_source=req.source,
                    linked_deliverable=ai_map.get(
                        "linked_deliverable",
                        "Pending deliverable definition",
                    ),
                    implementation_status="Not Started" if is_confirmed else "Blocked",
                    testing_criteria=ai_map.get(
                        "testing_criteria",
                        "Verify behavior matches client-confirmed specification.",
                    ),
                    testing_criteria_source=(
                        "CLIENT_STATED" if has_client_acceptance else "AI_SUGGESTED_UNAPPROVED"
                    ),
                    priority=ImpactLevel(ai_map.get("priority", "HIGH" if is_confirmed else "MEDIUM")),
                )
            )

        confirmed_count = sum(1 for r in rows if r.approval_status == "CLIENT_CONFIRMED")
        needs_clarification_count = len(rows) - confirmed_count
        with_quote = sum(1 for r in rows if r.original_quotation.strip())
        coverage = round((with_quote / len(rows)) * 100.0, 1) if rows else 100.0

        return TraceabilityResponse(
            project_name=request.project_name,
            rows=rows,
            confirmed_count=confirmed_count,
            needs_clarification_count=needs_clarification_count,
            evidence_coverage_percent=coverage,
        )

    # 7. AI Project Negotiation Assistant
    async def generate_negotiation_drafts(
        self, request: NegotiationRequest
    ) -> NegotiationResponse:
        raw = await self.ai_provider.generate_negotiation(request)

        verified_quotes: list[str] = []
        for quote in raw.get("referenced_quotes", []):
            match = find_verified_quote(
                quote=quote,
                preferred_source=QuoteSource.ORIGINAL_REQUEST,
                original_request=request.project_request,
                client_response=request.client_response,
            )
            if match is not None and match.exact_slice not in verified_quotes:
                verified_quotes.append(match.exact_slice)

        drafts = [
            NegotiationDraft(
                id=item["id"],
                category=item["category"],
                title=item["title"],
                subject=item.get("subject"),
                body=item["body"],
                purpose=item["purpose"],
            )
            for item in raw.get("drafts", [])
        ]

        return NegotiationResponse(
            project_name=request.project_name,
            tone=request.tone,
            drafts=drafts,
            referenced_quotes=verified_quotes,
            negotiation_tips=raw.get("negotiation_tips", []),
            policy_note=(
                "All drafts are editable starting points grounded in verified client quotes and "
                "current scope gaps. Review before sending."
            ),
        )
