"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  GitCompareArrows,
  Loader2,
  PlusCircle,
  Quote,
  ShieldAlert,
} from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { detectScopeCreep } from "@/lib/advancedApi";

const SEVERITY_BADGE = {
  NONE: "bg-emerald-100 text-emerald-800",
  LOW: "bg-indigo-100 text-indigo-800",
  MODERATE: "bg-amber-100 text-amber-900",
  HIGH: "bg-orange-100 text-orange-900",
  CRITICAL: "bg-rose-100 text-rose-800",
};

export function ScopeCreepModule({
  analysis,
  result,
  onResultChange,
  onSendAdditionsToBudget,
}) {
  const [originalText, setOriginalText] = useState(analysis.original_request);
  const [updatedText, setUpdatedText] = useState(
    analysis.client_response
      ? `${analysis.original_request}\n\nClient update: ${analysis.client_response}`
      : ""
  );
  const [reportDraft, setReportDraft] = useState(result?.change_report_markdown ?? "");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [sentToBudget, setSentToBudget] = useState(false);

  const handleLoadSample = () => {
    setUpdatedText(
      `${analysis.original_request}\n\nAlso, can we add Stripe recurring billing, a native iOS/Android companion app, multi-language localization (English, Spanish, French), and a custom analytics export to Salesforce before launch?`
    );
    setError(null);
  };

  const handleDetect = async (e) => {
    e.preventDefault();
    if (originalText.trim().length < 20 || updatedText.trim().length < 20) {
      setError("Both original and updated requests must be at least 20 characters.");
      return;
    }
    setIsLoading(true);
    setError(null);
    setSentToBudget(false);
    try {
      const data = await detectScopeCreep({
        project_name: analysis.project_name,
        original_request: originalText.trim(),
        updated_request: updatedText.trim(),
        baseline_confirmed: analysis.confirmed_requirements.map(
          (r) => `${r.title}: ${r.supporting_quote}`
        ),
      });
      onResultChange(data);
      setReportDraft(data.change_report_markdown);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to run scope creep detection."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyReport = async () => {
    await navigator.clipboard.writeText(reportDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePushToBudget = () => {
    if (!result) return;
    const tasks = [
      ...result.added_work.map((item, idx) => ({
        task_id: `CREEP-ADD-${idx + 1}`,
        title: `[Scope Addition] ${item.title}`,
        phase: "Scope Change Order",
        estimated_hours: item.impact === "HIGH" ? 16 : item.impact === "MEDIUM" ? 8 : 4,
        linked_requirement_id: item.id,
        evidence_quote: item.supporting_quote,
        is_additional_scope: true,
      })),
      ...result.expanded_requirements.map((item, idx) => ({
        task_id: `CREEP-EXP-${idx + 1}`,
        title: `[Scope Expansion] ${item.title}`,
        phase: "Scope Change Order",
        estimated_hours: item.impact === "HIGH" ? 12 : item.impact === "MEDIUM" ? 6 : 3,
        linked_requirement_id: item.id,
        evidence_quote: item.updated_quote,
        is_additional_scope: true,
      })),
    ];
    onSendAdditionsToBudget(tasks);
    setSentToBudget(true);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <GitCompareArrows className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">1. AI Scope Creep Detector</h3>
              <p className="text-xs text-slate-500">
                Compare baseline request against updated client messages with verbatim quote verification.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            Load Sample Updated Request
          </button>
        </div>

        <form onSubmit={handleDetect} className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <label
                htmlFor="scope-creep-original"
                className="block text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Original Baseline Request
              </label>
              <textarea
                id="scope-creep-original"
                rows={5}
                value={originalText}
                onChange={(e) => setOriginalText(e.target.value)}
                maxLength={15000}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="scope-creep-updated"
                className="block text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Updated Client Request / New Message
              </label>
              <textarea
                id="scope-creep-updated"
                rows={5}
                value={updatedText}
                onChange={(e) => setUpdatedText(e.target.value)}
                maxLength={15000}
                placeholder="Paste the updated email, Slack thread, or change request here..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Detecting Scope Creep...</span>
                </>
              ) : (
                <span>Detect Scope Creep</span>
              )}
            </button>
          </div>
        </form>
      </section>

      {result && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-5 w-5 text-indigo-600" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">Scope-Change Analysis</h4>
                <p className="text-xs text-slate-600">{result.summary}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-900">
                Score: {result.scope_creep_score}/100
              </span>
              <span
                className={`rounded-xl px-3 py-1 text-xs font-bold ${
                  SEVERITY_BADGE[result.severity] ?? "bg-slate-100 text-slate-800"
                }`}
              >
                {result.severity}
              </span>
            </div>
          </div>

          {result.rejected_unverified_count > 0 && (
            <p className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900">
              <strong>Quote Guardrail:</strong> {result.rejected_unverified_count} unverified claim(s)
              were filtered out because their quotes could not be matched verbatim.
            </p>
          )}

          {/* Added Work */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Added Work ({result.added_work.length})
              </h5>
              {(result.added_work.length > 0 || result.expanded_requirements.length > 0) && (
                <button
                  type="button"
                  onClick={handlePushToBudget}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>{sentToBudget ? "Added to Budget Estimator" : "Add to Budget Estimator"}</span>
                </button>
              )}
            </div>

            {result.added_work.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No verified scope additions found.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {result.added_work.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          {item.impact}
                        </span>
                        <span className="rounded bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                          AI Est: {item.effort_delta_estimate}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-white/80 p-2 font-mono text-[11px] text-slate-700 border border-amber-200/60">
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
                      <span>&ldquo;{item.supporting_quote}&rdquo;</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {result.expanded_requirements.length > 0 && (
            <div className="space-y-2.5">
              <h5 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Expanded Requirements ({result.expanded_requirements.length})
              </h5>
              <div className="space-y-2.5">
                {result.expanded_requirements.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-orange-200 bg-orange-50/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-600" />
                        <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      </div>
                      <span className="rounded bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                        AI Est: {item.effort_delta_estimate}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-mono text-slate-700">
                        <strong className="block text-[10px] uppercase text-slate-500">
                          Original Quote
                        </strong>
                        &ldquo;{item.original_quote}&rdquo;
                      </div>
                      <div className="rounded-lg border border-orange-200 bg-white p-2 text-[11px] font-mono text-orange-950">
                        <strong className="block text-[10px] uppercase text-orange-700">
                          Updated Quote
                        </strong>
                        &ldquo;{item.updated_quote}&rdquo;
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="scope-creep-report-editor"
                className="text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Editable Scope-Change Report (Markdown)
              </label>
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied Report" : "Copy Report"}</span>
              </button>
            </div>
            <textarea
              id="scope-creep-report-editor"
              rows={8}
              value={reportDraft}
              onChange={(e) => setReportDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <p className="text-[11px] text-slate-500">{result.estimate_disclaimer}</p>
          </div>
        </section>
      )}
    </div>
  );
}
