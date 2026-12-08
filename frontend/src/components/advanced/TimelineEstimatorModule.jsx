"use client";

import { useState } from "react";
import { CalendarClock, Check, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { estimateTimeline, mapAnalysisRequirements } from "@/lib/advancedApi";

export function TimelineEstimatorModule({ analysis, result, onResultChange }) {
  const [teamSize, setTeamSize] = useState(2);
  const [hoursPerDay, setHoursPerDay] = useState(6);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  const recomputeTotals = (tasks, base) => {
    const totalHours = Math.round(tasks.reduce((sum, t) => sum + t.estimated_hours, 0) * 100) / 100;
    const calendarDays =
      Math.round(Math.max(0, totalHours / (hoursPerDay * teamSize)) * 10) / 10;
    const weeks = Math.round((calendarDays / 5) * 10) / 10;
    const phaseMap = new Map();
    for (const t of tasks) {
      const list = phaseMap.get(t.phase) ?? [];
      list.push(t);
      phaseMap.set(t.phase, list);
    }
    const phases = Array.from(phaseMap.entries()).map(([phase, items]) => {
      const phHours = Math.round(items.reduce((s, i) => s + i.estimated_hours, 0) * 100) / 100;
      return {
        phase,
        task_count: items.length,
        total_hours: phHours,
        estimated_days: Math.round((phHours / (hoursPerDay * teamSize)) * 100) / 100,
      };
    });
    return {
      ...base,
      tasks,
      phases,
      total_estimated_hours: totalHours,
      estimated_calendar_days: calendarDays,
      estimated_weeks: weeks,
    };
  };

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { confirmed, unclear } = mapAnalysisRequirements(analysis);
      const data = await estimateTimeline({
        project_name: analysis.project_name,
        project_request: analysis.original_request,
        client_response: analysis.client_response,
        confirmed_requirements: confirmed,
        unclear_requirements: unclear,
        explicit_deadlines: analysis.project_brief.deadlines,
        team_size: teamSize,
        hours_per_day: hoursPerDay,
      });
      onResultChange(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to generate project timeline."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const updateTask = (idx, patch) => {
    if (!result) return;
    const updated = result.tasks.map((task, i) => {
      if (i !== idx) return task;
      const merged = { ...task, ...patch };
      merged.estimated_days = Math.round((merged.estimated_hours / hoursPerDay) * 100) / 100;
      return merged;
    });
    onResultChange(recomputeTotals(updated, result));
  };

  const addTask = () => {
    if (!result) return;
    const nextNum = result.tasks.length + 1;
    const newTask = {
      task_id: `T-${nextNum}`,
      phase: "Core Backend & Data",
      title: "Custom Implementation Task",
      description: "User-added development task",
      linked_requirement_id: null,
      linked_requirement_title: null,
      evidence_quote: null,
      estimated_hours: 8,
      estimated_days: Math.round((8 / hoursPerDay) * 100) / 100,
      dependencies: [],
      readiness_note: "READY",
      is_ai_estimate: true,
    };
    onResultChange(recomputeTotals([...result.tasks, newTask], result));
  };

  const removeTask = (idx) => {
    if (!result) return;
    onResultChange(recomputeTotals(result.tasks.filter((_, i) => i !== idx), result));
  };

  const handleCopyMarkdown = async () => {
    if (!result) return;
    const lines = [
      `# Estimated Project Timeline: ${result.project_name}`,
      `**AI Estimate:** ${result.total_estimated_hours} hrs (~${result.estimated_calendar_days} days / ${result.estimated_weeks} weeks)`,
      `**Client-Stated Deadlines:** ${result.client_stated_deadlines.join("; ")}`,
      "",
      "| ID | Phase | Task | Hours (Est.) | Dependencies | Evidence |",
      "| --- | --- | --- | --- | --- | --- |",
      ...result.tasks.map(
        (t) =>
          `| ${t.task_id} | ${t.phase} | ${t.title} | ${t.estimated_hours}h | ${
            t.dependencies.join(", ") || "-"
          } | ${t.evidence_quote ? `"${t.evidence_quote}"` : "General task"} |`
      ),
    ];
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">2. AI Project Timeline Estimator</h3>
              <p className="text-xs text-slate-500">
                Break verified requirements into editable tasks, hour estimates, and dependencies.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Estimating Timeline...</span>
              </>
            ) : (
              <span>{result ? "Regenerate Timeline" : "Generate Timeline"}</span>
            )}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="timeline-team-size"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Team Size (Developers)
            </label>
            <input
              id="timeline-team-size"
              type="number"
              min={1}
              max={20}
              value={teamSize}
              onChange={(e) => setTeamSize(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="timeline-hours-day"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Productive Hours / Day
            </label>
            <input
              id="timeline-hours-day"
              type="number"
              min={1}
              max={12}
              step={0.5}
              value={hoursPerDay}
              onChange={(e) =>
                setHoursPerDay(Math.max(1, Math.min(12, Number(e.target.value) || 6)))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
              <span className="text-[11px] font-semibold text-indigo-700">AI Est. Effort</span>
              <p className="mt-0.5 font-mono text-xl font-bold text-indigo-950">
                {result.total_estimated_hours} hrs
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-600">AI Est. Duration</span>
              <p className="mt-0.5 font-mono text-xl font-bold text-slate-900">
                {result.estimated_calendar_days} days
              </p>
              <span className="text-[11px] text-slate-500">~{result.estimated_weeks} weeks</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-semibold text-slate-600">Critical Path</span>
              <p className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                {result.critical_path_task_ids.join(" -> ") || "N/A"}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <span className="text-[11px] font-semibold text-amber-800">
                Client-Stated Deadlines
              </span>
              <p className="mt-0.5 text-xs font-semibold text-amber-950">
                {result.client_stated_deadlines.join("; ")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Editable Task Breakdown ({result.tasks.length} tasks)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addTask}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Task</span>
              </button>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy Table"}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Phase</th>
                  <th className="px-3 py-2.5">Task &amp; Evidence</th>
                  <th className="px-3 py-2.5">Est. Hours</th>
                  <th className="px-3 py-2.5">Depends On</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {result.tasks.map((task, idx) => (
                  <tr key={task.task_id} className="align-top">
                    <td className="px-3 py-2.5 font-mono font-bold text-indigo-700">
                      {task.task_id}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={task.phase}
                        onChange={(e) => updateTask(idx, { phase: e.target.value })}
                        className="w-36 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-3 py-2.5 space-y-1 min-w-[220px]">
                      <input
                        type="text"
                        value={task.title}
                        onChange={(e) => updateTask(idx, { title: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-900"
                      />
                      {task.evidence_quote && (
                        <p className="font-mono text-[11px] text-emerald-800">
                          Quote: &ldquo;{task.evidence_quote}&rdquo;
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="number"
                        min={0.5}
                        max={1000}
                        step={0.5}
                        value={task.estimated_hours}
                        onChange={(e) =>
                          updateTask(idx, {
                            estimated_hours: Math.max(0.5, Number(e.target.value) || 0.5),
                          })
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={task.dependencies.join(", ")}
                        onChange={(e) =>
                          updateTask(idx, {
                            dependencies: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="None"
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs text-slate-700"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                          task.readiness_note === "READY"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {task.readiness_note === "READY" ? "CONFIRMED" : "NEEDS CLARIFICATION"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => removeTask(idx)}
                        aria-label={`Remove ${task.task_id}`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.timeline_risks.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
              <h5 className="text-xs font-bold uppercase text-amber-900">Schedule Risks</h5>
              <ul className="mt-1.5 space-y-1 text-xs text-amber-950">
                {result.timeline_risks.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-slate-500">{result.estimate_disclaimer}</p>
        </section>
      )}
    </div>
  );
}
