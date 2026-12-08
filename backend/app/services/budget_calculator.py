from __future__ import annotations

from app.models.advanced_schemas import (
    BudgetLineItem,
    BudgetRequest,
    BudgetResponse,
    BudgetTaskInput,
)

BUDGET_DISCLAIMER = (
    "AI / Heuristic Cost Estimate Only: Figures reflect configurable hourly rates and estimated "
    "effort. This is not a binding fixed-price quote or a client-approved budget unless explicitly "
    "confirmed by the client."
)


def _derive_default_tasks(request: BudgetRequest) -> list[BudgetTaskInput]:
    """Fallback deterministic tasks when user runs Budget Estimator directly from confirmed requirements."""
    if not request.confirmed_requirements:
        return []
    return [
        BudgetTaskInput(
            task_id=f"REQ-TASK-{idx}",
            title=req.title,
            phase=req.category.value.replace("_", " ").title(),
            estimated_hours=8.0,
            linked_requirement_id=req.id,
            evidence_quote=req.supporting_quote,
            is_additional_scope=False,
        )
        for idx, req in enumerate(request.confirmed_requirements, start=1)
    ]


def _resolve_client_budget_status(notes: list[str]) -> str:
    cleaned = [
        n.strip()
        for n in notes
        if n.strip() and n.strip().lower() not in {"to be confirmed", "tbc", "none"}
    ]
    if not cleaned:
        return "To be confirmed (No client-approved budget figure stated in request)"
    return "Client-mentioned constraint (unverified as approved budget): " + "; ".join(cleaned)


def calculate_smart_budget(request: BudgetRequest) -> BudgetResponse:
    """Calculate deterministic project cost breakdown from tasks, hourly rate, and contingency."""
    tasks = request.tasks or _derive_default_tasks(request)

    line_items: list[BudgetLineItem] = []
    base_hours = 0.0
    additional_hours = 0.0

    for task in tasks:
        hours = round(float(task.estimated_hours), 2)
        cost = round(hours * request.hourly_rate, 2)
        if task.is_additional_scope:
            additional_hours += hours
        else:
            base_hours += hours

        line_items.append(
            BudgetLineItem(
                task_id=task.task_id,
                title=task.title,
                phase=task.phase,
                estimated_hours=hours,
                hourly_rate=round(request.hourly_rate, 2),
                estimated_cost=cost,
                is_additional_scope=task.is_additional_scope,
                linked_requirement_id=task.linked_requirement_id,
                evidence_quote=task.evidence_quote,
                is_ai_estimate=True,
            )
        )

    base_hours = round(base_hours, 2)
    additional_hours = round(additional_hours, 2)
    total_hours = round(base_hours + additional_hours, 2)

    base_cost = round(base_hours * request.hourly_rate, 2)
    additional_cost = round(additional_hours * request.hourly_rate, 2)
    subtotal_cost = round(base_cost + additional_cost, 2)
    contingency_cost = round(subtotal_cost * (request.contingency_percent / 100.0), 2)
    total_estimated_cost = round(subtotal_cost + contingency_cost, 2)

    estimated_range_low = round(total_estimated_cost * 0.90, 2)
    estimated_range_high = round(total_estimated_cost * 1.25, 2)

    return BudgetResponse(
        project_name=request.project_name,
        currency=request.currency,
        hourly_rate=round(request.hourly_rate, 2),
        contingency_percent=round(request.contingency_percent, 2),
        base_hours=base_hours,
        additional_scope_hours=additional_hours,
        total_hours=total_hours,
        base_cost=base_cost,
        additional_scope_cost=additional_cost,
        subtotal_cost=subtotal_cost,
        contingency_cost=contingency_cost,
        total_estimated_cost=total_estimated_cost,
        estimated_range_low=estimated_range_low,
        estimated_range_high=estimated_range_high,
        client_approved_budget_status=_resolve_client_budget_status(
            request.client_stated_budget_notes
        ),
        line_items=line_items,
        estimate_disclaimer=BUDGET_DISCLAIMER,
    )
