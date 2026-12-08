"use client";

import { useState } from "react";
import { Download, Loader2, TableProperties } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { buildTraceabilityMatrix, mapAnalysisRequirements } from "@/lib/advancedApi";

const STATUS_OPTIONS = ["Not Started", "In Progress", "Ready for QA", "Blocked"];

export function TraceabilityMatrixModule({
  analysis,
  timeline,
  result,
  onResultChange,
}) {
  const [filterText, setFilterText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { confirmed, unclear, deliverables } = mapAnalysisRequirements(analysis);
      const data = await buildTraceabilityMatrix({
        project_name: analysis.project_name,
        confirmed_requirements: confirmed,
        unclear_requirements: unclear,
        deliverables_checklist: deliverables,
        acceptance_criteria: analysis.project_brief.acceptance_criteria,
        timeline_task_titles: timeline?.tasks.map((t) => t.title) ?? [],
      });
      onResultChange(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to build traceability matrix."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const updateRow = (traceId, patch) => {
    if (!result) return;
    onResultChange({
      ...result,
      rows: result.rows.map((r) => (r.trace_id === traceId ? { ...r, ...patch } : r)),
    });
  };

  const handleExportCsv = () => {
    if (!result) return;
    const esc = (val) => `"${val.replace(/"/g, '""')}"`;
    const headers = [
      "Trace ID",
      "Title",
      "Approval Status",
      "Original Quotation",
      "Quote Source",
      "Linked Deliverable",
      "Implementation Status",
      "Testing Criteria",
      "Criteria Source",
    ];
    const rows = result.rows.map((r) =>
      [
        r.trace_id,
        r.title,
        r.approval_status,
        r.original_quotation,
        r.quote_source,
        r.linked_deliverable,
        r.implementation_status,
        r.testing_criteria,
        r.testing_criteria_source,
      ]
        .map(esc)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${analysis.project_name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-rtm.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const filteredRows =
    result?.rows.filter(
      (r) =>
        !filterText.trim() ||
        r.trace_id.toLowerCase().includes(filterText.toLowerCase()) ||
        r.title.toLowerCase().includes(filterText.toLowerCase()) ||
        r.original_quotation.toLowerCase().includes(filterText.toLowerCase()) ||
        r.linked_deliverable.toLowerCase().includes(filterText.toLowerCase())
    ) ?? [];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <TableProperties className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                6. Requirement Traceability Matrix (RTM)
              </h3>
              <p className="text-xs text-slate-500">
                Assign unique requirement IDs linking verbatim quotes, deliverables, status, and QA criteria.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{result ? "Rebuild Matrix" : "Generate Traceability Matrix"}</span>
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                Client-Confirmed: {result.confirmed_count}
              </span>
              <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-900">
                Needs Clarification: {result.needs_clarification_count}
              </span>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-800">
                Quote Evidence Coverage: {result.evidence_coverage_percent}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter by ID, quote, deliverable..."
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Requirement &amp; Quote</th>
                  <th className="px-3 py-2.5">Deliverable</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Testing Criteria</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.map((row) => (
                  <tr key={row.trace_id} className="align-top">
                    <td className="px-3 py-2.5 space-y-1">
                      <span className="font-mono font-bold text-indigo-700">{row.trace_id}</span>
                      <span
                        className={`block w-fit rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          row.approval_status === "CLIENT_CONFIRMED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {row.approval_status === "CLIENT_CONFIRMED" ? "CONFIRMED" : "UNCLEAR"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 min-w-[220px] space-y-1">
                      <p className="font-semibold text-slate-900">{row.title}</p>
                      <p className="font-mono text-[11px] text-slate-600">
                        &ldquo;{row.original_quotation}&rdquo;
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={row.linked_deliverable}
                        onChange={(e) =>
                          updateRow(row.trace_id, { linked_deliverable: e.target.value })
                        }
                        className="w-40 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={row.implementation_status}
                        onChange={(e) =>
                          updateRow(row.trace_id, { implementation_status: e.target.value })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 min-w-[220px] space-y-1">
                      <textarea
                        rows={2}
                        value={row.testing_criteria}
                        onChange={(e) =>
                          updateRow(row.trace_id, { testing_criteria: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-800"
                      />
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.testing_criteria_source === "CLIENT_STATED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-violet-50 text-violet-700"
                        }`}
                      >
                        {row.testing_criteria_source === "CLIENT_STATED"
                          ? "Client-Stated Criteria"
                          : "AI-Suggested (Requires Client Sign-off)"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
