"use client";

import { useEffect, useState } from "react";
import { Calculator, Check, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { estimateSmartBudget, mapAnalysisRequirements } from "@/lib/advancedApi";

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"];

export function BudgetEstimatorModule({
  analysis,
  timeline,
  additionalScopeTasks,
  result,
  onResultChange,
}) {
  const [hourlyRate, setHourlyRate] = useState(85);
  const [currency, setCurrency] = useState("USD");
  const [contingencyPercent, setContingencyPercent] = useState(15);
  const [tasks, setTasks] = useState(() => {
    if (timeline?.tasks.length) {
      return timeline.tasks.map((t) => ({
        task_id: t.task_id,
        title: t.title,
        phase: t.phase,
        estimated_hours: t.estimated_hours,
        linked_requirement_id: t.linked_requirement_id,
        evidence_quote: t.evidence_quote,
        is_additional_scope: false,
      }));
    }
    return analysis.confirmed_requirements.map((r, idx) => ({
      task_id: `REQ-${idx + 1}`,
      title: r.title,
      phase: r.category.replace("_", " "),
      estimated_hours: 8,
      linked_requirement_id: r.id,
      evidence_quote: r.supporting_quote,
      is_additional_scope: false,
    }));
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!additionalScopeTasks.length) return;
    setTasks((prev) => {
      const existingIds = new Set(prev.map((t) => t.task_id));
      const newOnes = additionalScopeTasks.filter((t) => !existingIds.has(t.task_id));
      return newOnes.length ? [...prev, ...newOnes] : prev;
    });
  }, [additionalScopeTasks]);

  const handleSyncFromTimeline = () => {
    if (!timeline?.tasks.length) return;
    const timelineTasks = timeline.tasks.map((t) => ({
      task_id: t.task_id,
      title: t.title,
      phase: t.phase,
      estimated_hours: t.estimated_hours,
      linked_requirement_id: t.linked_requirement_id,
      evidence_quote: t.evidence_quote,
      is_additional_scope: false,
    }));
    const existingExtra = tasks.filter((t) => t.is_additional_scope);
    setTasks([...timelineTasks, ...existingExtra]);
  };

  const handleCalculate = async () => {
    if (hourlyRate <= 0) {
      setError("Hourly rate must be greater than 0.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const { confirmed } = mapAnalysisRequirements(analysis);
      const data = await estimateSmartBudget({
        project_name: analysis.project_name,
        hourly_rate: hourlyRate,
        currency,
        contingency_percent: contingencyPercent,
        tasks,
        confirmed_requirements: confirmed,
        client_stated_budget_notes: analysis.project_brief.constraints,
      });
      onResultChange(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to calculate budget.");
    } finally {
      setIsLoading(false);
    }
  };

  const addLineItem = (isAdditional) => {
    setTasks((prev) => [
      ...prev,
      {
        task_id: `ITEM-${prev.length + 1}`,
        title: isAdditional ? "Additional Scope Item" : "Base Deliverable Task",
        phase: isAdditional ? "Scope Change Order" : "Implementation",
        estimated_hours: 8,
        linked_requirement_id: null,
        evidence_quote: null,
        is_additional_scope: isAdditional,
      },
    ]);
  };

  const fmtMoney = (val) =>
    `${currency} ${val.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleCopySummary = async () => {
    if (!result) return;
    const text = [
      `# Smart Budget Estimate: ${result.project_name}`,
      `- Hourly Rate: ${result.currency} ${result.hourly_rate}/hr`,
      `- Base Effort: ${result.base_hours} hrs (${fmtMoney(result.base_cost)})`,
      `- Additional Scope: ${result.additional_scope_hours} hrs (${fmtMoney(result.additional_scope_cost)})`,
      `- Contingency (${result.contingency_percent}%): ${fmtMoney(result.contingency_cost)}`,
      `- Total Estimated Cost: ${fmtMoney(result.total_estimated_cost)}`,
      `- Estimated Range: ${fmtMoney(result.estimated_range_low)} - ${fmtMoney(result.estimated_range_high)}`,
      `- Client Budget Status: ${result.client_approved_budget_status}`,
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">3. Smart Budget &amp; Cost Estimator</h3>
              <p className="text-xs text-slate-500">
                Calculate effort-based costs, scope-creep additions, and contingency reserves.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {timeline && (
              <button
                type="button"
                onClick={handleSyncFromTimeline}
                className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Sync from Timeline ({timeline.tasks.length} tasks)
              </button>
            )}
            <button
              type="button"
              onClick={handleCalculate}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Calculate Estimate</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="budget-rate"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Hourly Rate
            </label>
            <input
              id="budget-rate"
              type="number"
              min={1}
              max={2000}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="budget-currency"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Currency
            </label>
            <select
              id="budget-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="budget-contingency"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Contingency (%)
            </label>
            <input
              id="budget-contingency"
              type="number"
              min={0}
              max={50}
              value={contingencyPercent}
              onChange={(e) =>
                setContingencyPercent(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Cost Line Items ({tasks.length})
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => addLineItem(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Base Item
              </button>
              <button
                type="button"
                onClick={() => addLineItem(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <Plus className="h-3.5 w-3.5" /> Add Extra Scope
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {tasks.map((task, idx) => (
              <div
                key={`${task.task_id}-${idx}`}
                className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-12 items-center"
              >
                <input
                  type="text"
                  value={task.title}
                  onChange={(e) =>
                    setTasks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                    )
                  }
                  className="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                />
                <input
                  type="number"
                  min={0.5}
                  max={2000}
                  step={0.5}
                  value={task.estimated_hours}
                  onChange={(e) =>
                    setTasks((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, estimated_hours: Math.max(0.5, Number(e.target.value) || 0.5) }
                          : item
                      )
                    )
                  }
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
                <label className="sm:col-span-4 flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={task.is_additional_scope}
                    onChange={(e) =>
                      setTasks((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, is_additional_scope: e.target.checked } : item
                        )
                      )
                    }
                  />
                  <span>Additional Scope</span>
                </label>
                <button
                  type="button"
                  onClick={() => setTasks((prev) => prev.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 justify-self-end rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                AI / HEURISTIC ESTIMATE
              </span>
              <h4 className="mt-1 text-sm font-bold text-slate-900">Cost Breakdown</h4>
            </div>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied Summary" : "Copy Cost Summary"}</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-600">Base Scope</span>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
                {fmtMoney(result.base_cost)}
              </p>
              <span className="text-[11px] text-slate-500">{result.base_hours} hrs</span>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <span className="text-[11px] font-semibold text-amber-800">Additional Scope</span>
              <p className="mt-0.5 font-mono text-base font-bold text-amber-950">
                {fmtMoney(result.additional_scope_cost)}
              </p>
              <span className="text-[11px] text-amber-800">{result.additional_scope_hours} hrs</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-600">
                Contingency ({result.contingency_percent}%)
              </span>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
                {fmtMoney(result.contingency_cost)}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
              <span className="text-[11px] font-semibold text-indigo-700">Total Estimate</span>
              <p className="mt-0.5 font-mono text-base font-bold text-indigo-950">
                {fmtMoney(result.total_estimated_cost)}
              </p>
              <span className="text-[11px] text-indigo-700">
                Range: {fmtMoney(result.estimated_range_low)} – {fmtMoney(result.estimated_range_high)}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-xs text-amber-950">
            <strong>Client-Approved Budget Status:</strong> {result.client_approved_budget_status}
          </div>

          <p className="text-[11px] text-slate-500">{result.estimate_disclaimer}</p>
        </section>
      )}
    </div>
  );
}
