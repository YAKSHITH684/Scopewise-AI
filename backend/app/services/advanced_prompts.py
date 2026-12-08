from __future__ import annotations

from typing import Any

from app.services.groq_client import (
    _clamp_str,
    _coerce_str,
    _coerce_str_list,
    _normalize_category,
    _normalize_impact,
    _normalize_token,
)

SYSTEM_PROMPT_SCOPE_CREEP = """You are ScopeWise AI, an evidence-based scope-change and scope-creep analyst.
Compare the "original_request" against the "updated_request" and identify ONLY real additions, expansions, or removals grounded in exact verbatim quotes.

CRITICAL RULES:
1. NEVER fabricate requirements or quotes.
2. Every item in "added_work" MUST include "supporting_quote": an EXACT verbatim substring from "updated_request".
3. Every item in "expanded_requirements" MUST include BOTH "original_quote" (exact verbatim substring from "original_request") AND "updated_quote" (exact verbatim substring from "updated_request").
4. Effort estimates ("effort_delta_estimate") must be framed as estimates (e.g., "Est. +8-12 hrs"), never client-approved commitments.
5. Return ONLY valid JSON matching:
{
  "summary": "Concise factual summary of scope differences",
  "added_work": [
    {
      "id": "add-1",
      "title": "Short title",
      "description": "What new work was introduced",
      "category": "deliverable" | "feature" | "constraint" | "deadline" | "responsibility" | "acceptance_criteria" | "objective" | "general",
      "impact": "HIGH" | "MEDIUM" | "LOW",
      "supporting_quote": "EXACT verbatim substring from updated_request",
      "effort_delta_estimate": "Est. +X-Y hrs"
    }
  ],
  "expanded_requirements": [
    {
      "id": "exp-1",
      "title": "Short title",
      "description": "How this existing requirement expanded or tightened",
      "original_quote": "EXACT verbatim substring from original_request",
      "updated_quote": "EXACT verbatim substring from updated_request",
      "impact": "HIGH" | "MEDIUM" | "LOW",
      "effort_delta_estimate": "Est. +X-Y hrs"
    }
  ],
  "removed_or_deferred": [
    {
      "id": "rem-1",
      "title": "Short title",
      "description": "What was dropped or deferred",
      "original_quote": "EXACT verbatim substring from original_request or null"
    }
  ],
  "recommended_actions": ["Actionable next step 1", "Actionable next step 2"]
}"""


SYSTEM_PROMPT_TIMELINE = """You are ScopeWise AI, an engineering project planner.
Break the provided CONFIRMED (and flagged UNCLEAR) requirements into realistic, ordered development tasks with effort hours and task dependencies.

CRITICAL RULES:
1. Ground every task in the provided requirements. Reference "linked_requirement_id" when a task maps to a provided requirement ID.
2. NEVER treat AI hour estimates as client-approved deadlines.
3. For tasks linked to UNCLEAR requirements, set "readiness_note": "NEEDS_CLARIFICATION". For confirmed tasks, set "READY".
4. Use short sequential task IDs: "T-1", "T-2", "T-3", etc., and list valid predecessor IDs in "dependencies".
5. Return ONLY valid JSON matching:
{
  "tasks": [
    {
      "task_id": "T-1",
      "phase": "Discovery & Architecture" | "Core Backend & Data" | "Frontend & UI" | "Integration & QA" | "Deployment & Launch",
      "title": "Short actionable task title",
      "description": "Specific implementation scope for this task",
      "linked_requirement_id": "req-1 or null",
      "estimated_hours": 8,
      "dependencies": ["T-0"],
      "readiness_note": "READY" | "NEEDS_CLARIFICATION"
    }
  ],
  "timeline_risks": ["Concrete schedule risk 1", "Concrete schedule risk 2"]
}"""


SYSTEM_PROMPT_CHANGE_TRACKER = """You are ScopeWise AI, a requirement version comparison analyst.
Compare Version A (earlier) and Version B (later) to classify ADDED, REMOVED, and MODIFIED requirements.

CRITICAL RULES:
1. Every "ADDED" item MUST have an EXACT verbatim "updated_quote" copied from Version B.
2. Every "REMOVED" item MUST have an EXACT verbatim "previous_quote" copied from Version A.
3. Every "MODIFIED" item MUST have BOTH an EXACT verbatim "previous_quote" from Version A AND an EXACT verbatim "updated_quote" from Version B.
4. Never fabricate quotes. If nothing changed in a category, return an empty list [].
5. Return ONLY valid JSON matching:
{
  "summary": "Short summary of changes between Version A and Version B",
  "unchanged_titles": ["Unchanged requirement title"],
  "changes": [
    {
      "id": "chg-1",
      "change_type": "ADDED" | "REMOVED" | "MODIFIED",
      "title": "Short requirement title",
      "description": "Clear description of what was added, removed, or modified",
      "previous_quote": "EXACT verbatim substring from Version A or null",
      "updated_quote": "EXACT verbatim substring from Version B or null",
      "impact": "HIGH" | "MEDIUM" | "LOW"
    }
  ]
}"""


SYSTEM_PROMPT_PROPOSAL = """You are ScopeWise AI, generating a client-ready software project proposal strictly grounded in verified evidence.

CRITICAL RULES:
1. NEVER fabricate confirmed requirements, client deadlines, or client-approved budgets.
2. In "exclusions", explicitly list unclear/unconfirmed items, missing details, and out-of-scope boundaries so expectations are protected.
3. In "assumptions", clearly label assumptions that require client confirmation before kickoff.
4. In "timeline_section" and "budget_section", clearly label any estimate as "[Estimated - Subject to Scope Confirmation]" unless explicitly confirmed by the client. If no timeline or budget summary was provided, state "To be confirmed pending scope clarification."
5. In "acceptance_criteria", include ONLY client-stated acceptance criteria if present; otherwise return ["To be confirmed with client prior to kickoff"].
6. Return ONLY valid JSON matching:
{
  "executive_summary": "2-4 sentence professional executive summary",
  "scope_overview": "Concise scope narrative grounded in confirmed requirements",
  "confirmed_deliverables": ["Deliverable 1"],
  "in_scope_requirements": ["Confirmed requirement 1"],
  "exclusions": ["Explicitly excluded or unconfirmed item 1"],
  "assumptions": ["Assumption requiring client sign-off 1"],
  "timeline_section": "Estimated timeline overview or To be confirmed",
  "budget_section": "Estimated budget overview or To be confirmed",
  "acceptance_criteria": ["Explicit criteria or To be confirmed with client prior to kickoff"],
  "next_steps": ["Next step 1", "Next step 2"]
}"""


SYSTEM_PROMPT_TRACEABILITY = """You are ScopeWise AI, creating a Requirement Traceability Matrix (RTM).
For each provided requirement ID, map its linked deliverable, practical testing/verification criteria, and priority.

CRITICAL RULES:
1. Use the exact "source_requirement_id" values provided in the input.
2. Do NOT fabricate client approval. If client-stated acceptance criteria do not cover a requirement, frame testing_criteria as an AI-suggested verification check.
3. Return ONLY valid JSON matching:
{
  "mappings": [
    {
      "source_requirement_id": "req-1",
      "linked_deliverable": "Deliverable name",
      "testing_criteria": "Measurable verification or QA check",
      "priority": "HIGH" | "MEDIUM" | "LOW"
    }
  ]
}"""


SYSTEM_PROMPT_NEGOTIATION = """You are ScopeWise AI, an expert technical project negotiation and client communication assistant.
Generate 4 practical, ready-to-send client communication drafts tailored to the requested tone and grounded strictly in the provided project evidence, unclear quotes, gaps, and estimates.

CRITICAL RULES:
1. NEVER invent client promises or pretend unconfirmed estimates are final fixed commitments.
2. Reference actual ambiguities, gaps, or scope changes honestly and constructively.
3. Include "referenced_quotes" containing exact verbatim quotes from the client text that the drafts refer to.
4. Return ONLY valid JSON matching:
{
  "drafts": [
    {
      "id": "draft-1",
      "category": "clarification_email",
      "title": "Clarification & Alignment Email",
      "subject": "Email subject line",
      "body": "Full ready-to-send email body",
      "purpose": "Resolves unclear phrases and missing scope fields"
    },
    {
      "id": "draft-2",
      "category": "scope_negotiation",
      "title": "Scope Boundary & Phase-2 Response",
      "subject": "Email subject line",
      "body": "Full ready-to-send scope negotiation body",
      "purpose": "Protects scope boundaries and proposes phased options"
    },
    {
      "id": "draft-3",
      "category": "deadline_negotiation",
      "title": "Timeline & Deadline Alignment",
      "subject": "Email subject line",
      "body": "Full ready-to-send deadline negotiation body",
      "purpose": "Aligns target dates with dependencies and readiness"
    },
    {
      "id": "draft-4",
      "category": "client_message",
      "title": "Concise Chat / Slack Update",
      "subject": null,
      "body": "Short chat-ready summary message",
      "purpose": "Quick status and next-step check-in"
    }
  ],
  "referenced_quotes": ["EXACT verbatim quote from client text"],
  "negotiation_tips": ["Practical tip 1", "Practical tip 2"]
}"""


def normalize_scope_creep_dict(raw_dict: dict[str, Any]) -> dict[str, Any]:
    added: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("added_work") or [], start=1):
        if not isinstance(item, dict):
            continue
        quote = _coerce_str(item.get("supporting_quote") or item.get("quote"), max_len=1000)
        if not quote:
            continue
        title = _clamp_str(item.get("title"), f"Added Scope {idx}", 2, 200)
        added.append(
            {
                "id": _coerce_str(item.get("id")) or f"add-{idx}",
                "title": title,
                "description": _clamp_str(item.get("description"), title, 3, 1000),
                "category": _normalize_category(item.get("category")),
                "impact": _normalize_impact(item.get("impact")),
                "supporting_quote": quote,
                "effort_delta_estimate": _clamp_str(
                    item.get("effort_delta_estimate"), "Est. effort TBD", 2, 120
                ),
            }
        )

    expanded: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("expanded_requirements") or [], start=1):
        if not isinstance(item, dict):
            continue
        orig_q = _coerce_str(item.get("original_quote"), max_len=1000)
        upd_q = _coerce_str(item.get("updated_quote"), max_len=1000)
        if not orig_q or not upd_q:
            continue
        title = _clamp_str(item.get("title"), f"Expanded Requirement {idx}", 2, 200)
        expanded.append(
            {
                "id": _coerce_str(item.get("id")) or f"exp-{idx}",
                "title": title,
                "description": _clamp_str(item.get("description"), title, 3, 1000),
                "original_quote": orig_q,
                "updated_quote": upd_q,
                "impact": _normalize_impact(item.get("impact")),
                "effort_delta_estimate": _clamp_str(
                    item.get("effort_delta_estimate"), "Est. effort TBD", 2, 120
                ),
            }
        )

    removed: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("removed_or_deferred") or [], start=1):
        if not isinstance(item, dict):
            continue
        title = _clamp_str(item.get("title"), f"Deferred Item {idx}", 2, 200)
        removed.append(
            {
                "id": _coerce_str(item.get("id")) or f"rem-{idx}",
                "title": title,
                "description": _clamp_str(item.get("description"), title, 3, 1000),
                "original_quote": _coerce_str(item.get("original_quote"), max_len=1000) or None,
            }
        )

    return {
        "summary": _clamp_str(
            raw_dict.get("summary"),
            "Comparison between original and updated client requests.",
            3,
            1500,
        ),
        "added_work": added,
        "expanded_requirements": expanded,
        "removed_or_deferred": removed,
        "recommended_actions": _coerce_str_list(raw_dict.get("recommended_actions")),
    }


def normalize_timeline_dict(raw_dict: dict[str, Any]) -> dict[str, Any]:
    tasks: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("tasks") or [], start=1):
        if not isinstance(item, dict):
            continue
        title = _clamp_str(item.get("title"), f"Task {idx}", 2, 200)
        try:
            hours = float(item.get("estimated_hours", 8.0))
        except (TypeError, ValueError):
            hours = 8.0
        hours = max(0.5, min(hours, 1000.0))
        readiness_raw = _normalize_token(item.get("readiness_note")).upper()
        readiness = "NEEDS_CLARIFICATION" if "CLARIF" in readiness_raw or "UNCLEAR" in readiness_raw else "READY"
        tasks.append(
            {
                "task_id": _coerce_str(item.get("task_id")) or f"T-{idx}",
                "phase": _clamp_str(item.get("phase"), "Core Implementation", 2, 80),
                "title": title,
                "description": _clamp_str(item.get("description"), title, 3, 1000),
                "linked_requirement_id": _coerce_str(item.get("linked_requirement_id")) or None,
                "estimated_hours": round(hours, 2),
                "dependencies": _coerce_str_list(item.get("dependencies")),
                "readiness_note": readiness,
            }
        )

    return {
        "tasks": tasks,
        "timeline_risks": _coerce_str_list(raw_dict.get("timeline_risks")),
    }


def normalize_change_tracker_dict(raw_dict: dict[str, Any]) -> dict[str, Any]:
    changes: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("changes") or [], start=1):
        if not isinstance(item, dict):
            continue
        ctype = _normalize_token(item.get("change_type")).upper()
        if ctype not in {"ADDED", "REMOVED", "MODIFIED"}:
            continue
        title = _clamp_str(item.get("title"), f"Change {idx}", 2, 200)
        changes.append(
            {
                "id": _coerce_str(item.get("id")) or f"chg-{idx}",
                "change_type": ctype,
                "title": title,
                "description": _clamp_str(item.get("description"), title, 3, 1000),
                "previous_quote": _coerce_str(item.get("previous_quote"), max_len=1000) or None,
                "updated_quote": _coerce_str(item.get("updated_quote"), max_len=1000) or None,
                "impact": _normalize_impact(item.get("impact")),
            }
        )

    return {
        "summary": _clamp_str(raw_dict.get("summary"), "Requirement version comparison.", 3, 1200),
        "unchanged_titles": _coerce_str_list(raw_dict.get("unchanged_titles")),
        "changes": changes,
    }


def normalize_proposal_dict(raw_dict: dict[str, Any]) -> dict[str, Any]:
    return {
        "executive_summary": _clamp_str(
            raw_dict.get("executive_summary"),
            "Proposal summary grounded in verified client requirements.",
            3,
            2500,
        ),
        "scope_overview": _clamp_str(
            raw_dict.get("scope_overview"),
            "Scope overview derived from confirmed requirements.",
            3,
            3000,
        ),
        "confirmed_deliverables": _coerce_str_list(raw_dict.get("confirmed_deliverables")),
        "in_scope_requirements": _coerce_str_list(raw_dict.get("in_scope_requirements")),
        "exclusions": _coerce_str_list(raw_dict.get("exclusions")),
        "assumptions": _coerce_str_list(raw_dict.get("assumptions")),
        "timeline_section": _clamp_str(
            raw_dict.get("timeline_section"),
            "To be confirmed pending scope clarification.",
            3,
            2000,
        ),
        "budget_section": _clamp_str(
            raw_dict.get("budget_section"),
            "To be confirmed pending scope clarification.",
            3,
            2000,
        ),
        "acceptance_criteria": _coerce_str_list(raw_dict.get("acceptance_criteria")),
        "next_steps": _coerce_str_list(raw_dict.get("next_steps")),
    }


def normalize_traceability_dict(raw_dict: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    mappings: list[dict[str, Any]] = []
    for item in raw_dict.get("mappings") or []:
        if not isinstance(item, dict):
            continue
        req_id = _coerce_str(item.get("source_requirement_id"))
        if not req_id:
            continue
        mappings.append(
            {
                "source_requirement_id": req_id,
                "linked_deliverable": _clamp_str(
                    item.get("linked_deliverable"), "Pending deliverable definition", 2, 240
                ),
                "testing_criteria": _clamp_str(
                    item.get("testing_criteria"),
                    "Verify implemented behavior against client-confirmed scope.",
                    3,
                    600,
                ),
                "priority": _normalize_impact(item.get("priority")),
            }
        )
    return {"mappings": mappings}


def normalize_negotiation_dict(raw_dict: dict[str, Any]) -> dict[str, Any]:
    valid_categories = {
        "clarification_email",
        "scope_negotiation",
        "deadline_negotiation",
        "client_message",
    }
    drafts: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_dict.get("drafts") or [], start=1):
        if not isinstance(item, dict):
            continue
        cat = _normalize_token(item.get("category")).lower()
        if cat not in valid_categories:
            cat = "clarification_email"
        body = _coerce_str(item.get("body"), max_len=6000)
        if not body:
            continue
        drafts.append(
            {
                "id": _coerce_str(item.get("id")) or f"draft-{idx}",
                "category": cat,
                "title": _clamp_str(item.get("title"), f"Draft {idx}", 2, 200),
                "subject": _coerce_str(item.get("subject"), max_len=240) or None,
                "body": body,
                "purpose": _clamp_str(
                    item.get("purpose"), "Client communication draft.", 3, 400
                ),
            }
        )
    return {
        "drafts": drafts,
        "referenced_quotes": _coerce_str_list(raw_dict.get("referenced_quotes")),
        "negotiation_tips": _coerce_str_list(raw_dict.get("negotiation_tips")),
    }
