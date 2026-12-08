"use client";

import { useState } from "react";
import { Check, Copy, FileDown, FileText, Loader2 } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import {
  exportProposalPdf,
  generateProjectProposal,
  mapAnalysisRequirements,
} from "@/lib/advancedApi";

export function ProposalGeneratorModule({
  analysis,
  timeline,
  budget,
  result,
  onResultChange,
}) {
  const [preparedBy, setPreparedBy] = useState("ScopeWise Delivery Team");
  const [clientName, setClientName] = useState("Client Stakeholders");
  const [validityDays, setValidityDays] = useState(14);
  const [proposal, setProposal] = useState(result?.proposal ?? null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  const timelineSummary = timeline
    ? `AI Estimated Effort: ${timeline.total_estimated_hours} hrs (~${timeline.estimated_calendar_days} days / ${timeline.estimated_weeks} weeks). Client-stated deadlines: ${timeline.client_stated_deadlines.join("; ")}.`
    : undefined;

  const budgetSummary = budget
    ? `AI Estimated Total: ${budget.currency} ${budget.total_estimated_cost.toLocaleString()} (Range: ${budget.currency} ${budget.estimated_range_low.toLocaleString()} - ${budget.estimated_range_high.toLocaleString()}, incl. ${budget.contingency_percent}% contingency at ${budget.currency} ${budget.hourly_rate}/hr). ${budget.client_approved_budget_status}.`
    : undefined;

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { confirmed, unclear } = mapAnalysisRequirements(analysis);
      const data = await generateProjectProposal({
        project_name: analysis.project_name,
        project_request: analysis.original_request,
        client_response: analysis.client_response,
        confirmed_requirements: confirmed,
        unclear_requirements: unclear,
        missing_information_titles: analysis.missing_information.map((m) => m.title),
        project_brief: analysis.project_brief,
        timeline_summary: timelineSummary ?? null,
        budget_summary: budgetSummary ?? null,
        prepared_by: preparedBy.trim() || "Delivery Team",
        client_name: clientName.trim() || "Client",
        validity_days: validityDays,
      });
      setProposal(data.proposal);
      onResultChange(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to generate proposal.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateListField = (field, raw) => {
    if (!proposal) return;
    setProposal({ ...proposal, [field]: raw.split("\n") });
  };

  const getCleanProposal = () => {
    if (!proposal) return null;
    const clean = (items) => items.map((s) => s.trim()).filter(Boolean);
    return {
      ...proposal,
      confirmed_deliverables: clean(proposal.confirmed_deliverables),
      in_scope_requirements: clean(proposal.in_scope_requirements),
      exclusions: clean(proposal.exclusions),
      assumptions: clean(proposal.assumptions),
      acceptance_criteria: clean(proposal.acceptance_criteria),
      next_steps: clean(proposal.next_steps),
    };
  };

  const handleExportPdf = async () => {
    const clean = getCleanProposal();
    if (!clean) return;
    setIsExportingPdf(true);
    setError(null);
    try {
      const blob = await exportProposalPdf(clean);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${clean.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to export proposal PDF.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCopyMarkdown = async () => {
    const clean = getCleanProposal();
    if (!clean) return;
    const fmt = (arr) => (arr.length ? arr.map((x) => `- ${x}`).join("\n") : "- To be confirmed");
    const md = [
      `# ${clean.title}`,
      `**Prepared by:** ${clean.prepared_by} | **Prepared for:** ${clean.client_name} | **Valid for:** ${clean.validity_days} days`,
      "",
      `## Executive Summary\n${clean.executive_summary}`,
      `## Scope Overview\n${clean.scope_overview}`,
      `## Confirmed Deliverables\n${fmt(clean.confirmed_deliverables)}`,
      `## In-Scope Requirements\n${fmt(clean.in_scope_requirements)}`,
      `## Exclusions\n${fmt(clean.exclusions)}`,
      `## Assumptions\n${fmt(clean.assumptions)}`,
      `## Estimated Timeline\n${clean.timeline_section}`,
      `## Estimated Budget\n${clean.budget_section}`,
      `## Acceptance Criteria\n${fmt(clean.acceptance_criteria)}`,
      `## Next Steps\n${fmt(clean.next_steps)}`,
    ].join("\n\n");
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                5. Professional Proposal Generator &amp; PDF Export
              </h3>
              <p className="text-xs text-slate-500">
                Generate an editable, client-ready proposal with scope boundaries, estimates, and PDF download.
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
            <span>{proposal ? "Regenerate Proposal" : "Generate Proposal"}</span>
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="proposal-prepared-by"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Prepared By
            </label>
            <input
              id="proposal-prepared-by"
              type="text"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="proposal-client-name"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Client Name
            </label>
            <input
              id="proposal-client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="proposal-validity"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Proposal Validity (Days)
            </label>
            <input
              id="proposal-validity"
              type="number"
              min={1}
              max={180}
              value={validityDays}
              onChange={(e) =>
                setValidityDays(Math.max(1, Math.min(180, Number(e.target.value) || 14)))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        {(timeline || budget) && (
          <p className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-900">
            <strong>Connected Estimates:</strong>{" "}
            {timeline ? "Timeline estimate attached. " : ""}
            {budget ? "Budget estimate attached." : ""}
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
      </section>

      {proposal && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h4 className="text-sm font-bold text-slate-900">Editable Client Proposal</h4>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied Markdown" : "Copy Markdown"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>{isExportingPdf ? "Exporting PDF..." : "Export PDF"}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700">Proposal Title</label>
            <input
              type="text"
              value={proposal.title}
              onChange={(e) => setProposal({ ...proposal, title: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Executive Summary
              </label>
              <textarea
                rows={4}
                value={proposal.executive_summary}
                onChange={(e) => setProposal({ ...proposal, executive_summary: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Scope Overview
              </label>
              <textarea
                rows={4}
                value={proposal.scope_overview}
                onChange={(e) => setProposal({ ...proposal, scope_overview: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Confirmed Deliverables (one per line)
              </label>
              <textarea
                rows={4}
                value={proposal.confirmed_deliverables.join("\n")}
                onChange={(e) => updateListField("confirmed_deliverables", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                In-Scope Requirements (one per line)
              </label>
              <textarea
                rows={4}
                value={proposal.in_scope_requirements.join("\n")}
                onChange={(e) => updateListField("in_scope_requirements", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Exclusions &amp; Out-of-Scope (one per line)
              </label>
              <textarea
                rows={4}
                value={proposal.exclusions.join("\n")}
                onChange={(e) => updateListField("exclusions", e.target.value)}
                className="mt-1 w-full rounded-xl border border-amber-200 bg-amber-50/40 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Assumptions Requiring Sign-off (one per line)
              </label>
              <textarea
                rows={4}
                value={proposal.assumptions.join("\n")}
                onChange={(e) => updateListField("assumptions", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Estimated Timeline Section
              </label>
              <textarea
                rows={3}
                value={proposal.timeline_section}
                onChange={(e) => setProposal({ ...proposal, timeline_section: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Estimated Budget Section
              </label>
              <textarea
                rows={3}
                value={proposal.budget_section}
                onChange={(e) => setProposal({ ...proposal, budget_section: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Acceptance Criteria (one per line)
              </label>
              <textarea
                rows={3}
                value={proposal.acceptance_criteria.join("\n")}
                onChange={(e) => updateListField("acceptance_criteria", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700">
                Next Steps (one per line)
              </label>
              <textarea
                rows={3}
                value={proposal.next_steps.join("\n")}
                onChange={(e) => updateListField("next_steps", e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-800"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">{proposal.estimate_disclaimer}</p>
        </section>
      )}
    </div>
  );
}
