"use client";

import { useState } from "react";
import { Check, Copy, Loader2, MessageSquareQuote } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { generateNegotiationDrafts, mapAnalysisRequirements } from "@/lib/advancedApi";

export function NegotiationAssistantModule({
  analysis,
  scopeCreep,
  timeline,
  budget,
  result,
  onResultChange,
}) {
  const [tone, setTone] = useState("collaborative");
  const [focus, setFocus] = useState("full_package");
  const [senderName, setSenderName] = useState("Project Lead");
  const [clientName, setClientName] = useState("Client");
  const [drafts, setDrafts] = useState(result?.drafts ?? []);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { unclear } = mapAnalysisRequirements(analysis);
      const data = await generateNegotiationDrafts({
        project_name: analysis.project_name,
        project_request: analysis.original_request,
        client_response: analysis.client_response,
        tone,
        focus_scenario: focus,
        unclear_requirements: unclear,
        missing_information: analysis.missing_information.map((m) => m.title),
        conflicts: analysis.conflicts.map((c) => `${c.title}: ${c.description}`),
        clarification_questions: analysis.clarification_questions.map((q) => q.question),
        scope_creep_summary: scopeCreep?.summary ?? null,
        estimated_timeline_note: timeline
          ? `${timeline.total_estimated_hours} hrs (~${timeline.estimated_calendar_days} days)`
          : null,
        estimated_budget_note: budget
          ? `${budget.currency} ${budget.total_estimated_cost.toLocaleString()}`
          : null,
        sender_name: senderName.trim() || "Project Lead",
        client_name: clientName.trim() || "Client",
      });
      setDrafts(data.drafts);
      onResultChange(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to generate negotiation drafts."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyDraft = async (draft) => {
    const content = draft.subject ? `Subject: ${draft.subject}\n\n${draft.body}` : draft.body;
    await navigator.clipboard.writeText(content);
    setCopiedId(draft.id);
    setTimeout(() => setCopiedId((cur) => (cur === draft.id ? null : cur)), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <MessageSquareQuote className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                7. AI Project Negotiation Assistant
              </h3>
              <p className="text-xs text-slate-500">
                Draft editable client emails, scope boundaries, deadline trade-offs, and quick updates.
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
            <span>{drafts.length ? "Regenerate Drafts" : "Generate Client Drafts"}</span>
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <label
              htmlFor="neg-tone"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Tone
            </label>
            <select
              id="neg-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900"
            >
              <option value="collaborative">Collaborative</option>
              <option value="firm_professional">Firm &amp; Professional</option>
              <option value="executive_concise">Executive &amp; Concise</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="neg-focus"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Primary Focus
            </label>
            <select
              id="neg-focus"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900"
            >
              <option value="full_package">Full Communication Pack</option>
              <option value="clarification_email">Clarification Email</option>
              <option value="scope_pushback">Scope Creep Response</option>
              <option value="deadline_negotiation">Deadline Negotiation</option>
              <option value="budget_alignment">Budget Alignment</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="neg-sender"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Your Name
            </label>
            <input
              id="neg-sender"
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="neg-client"
              className="block text-xs font-bold uppercase tracking-wide text-slate-700"
            >
              Client Name
            </label>
            <input
              id="neg-client"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900"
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
        <section className="space-y-4">
          {result.referenced_quotes.length > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs text-indigo-950">
              <strong className="block font-bold uppercase text-[11px] text-indigo-800">
                Verified Client Quotes Referenced
              </strong>
              <ul className="mt-1.5 space-y-1 font-mono">
                {result.referenced_quotes.map((q, idx) => (
                  <li key={idx}>• &ldquo;{q}&rdquo;</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {drafts.map((draft, idx) => (
              <div
                key={draft.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{draft.title}</h4>
                    <p className="text-[11px] text-slate-500">{draft.purpose}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyDraft(draft)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === draft.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === draft.id ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                {draft.subject !== null && (
                  <input
                    type="text"
                    value={draft.subject}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((d, i) => (i === idx ? { ...d, subject: e.target.value } : d))
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900"
                  />
                )}

                <textarea
                  rows={8}
                  value={draft.body}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, body: e.target.value } : d))
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-800"
                />
              </div>
            ))}
          </div>

          {result.negotiation_tips.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
              <h4 className="text-xs font-bold uppercase text-slate-700">Negotiation Tips</h4>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                {result.negotiation_tips.map((tip, idx) => (
                  <li key={idx}>• {tip}</li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-slate-400">{result.policy_note}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
