"use client";

import { useEffect, useState } from "react";
import { Check, Copy, FileEdit, RotateCcw } from "lucide-react";

const LIST_SECTIONS = [
  { key: "objectives", label: "Objectives", hint: "One objective per line" },
  {
    key: "confirmed_deliverables",
    label: "Confirmed Deliverables",
    hint: "Tangible outputs explicitly agreed upon",
  },
  {
    key: "confirmed_features",
    label: "Confirmed Features",
    hint: "Explicitly specified functional capabilities",
  },
  {
    key: "constraints",
    label: "Constraints",
    hint: "Technical, platform, compliance, or budget limits",
  },
  {
    key: "deadlines",
    label: "Deadlines",
    hint: "Explicit target dates or milestones only",
  },
  {
    key: "responsibilities",
    label: "Responsibilities",
    hint: "Client vs. delivery team ownership",
  },
  {
    key: "acceptance_criteria",
    label: "Acceptance Criteria",
    hint: "Included only when explicitly stated",
  },
];

export function formatBriefAsMarkdown(brief) {
  const formatList = (items) =>
    items.length ? items.map((item) => `- ${item}`).join("\n") : "- To be confirmed";

  return [
    `# Project Brief: ${brief.project_name}`,
    "",
    "## Project Overview",
    brief.project_overview,
    "",
    "## Objectives",
    formatList(brief.objectives),
    "",
    "## Confirmed Deliverables",
    formatList(brief.confirmed_deliverables),
    "",
    "## Confirmed Features",
    formatList(brief.confirmed_features),
    "",
    "## Constraints",
    formatList(brief.constraints),
    "",
    "## Deadlines",
    formatList(brief.deadlines),
    "",
    "## Responsibilities",
    formatList(brief.responsibilities),
    "",
    "## Acceptance Criteria",
    formatList(brief.acceptance_criteria),
  ].join("\n");
}

export function EditableBrief({ initialBrief }) {
  const [brief, setBrief] = useState(initialBrief);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setBrief(initialBrief);
  }, [initialBrief]);

  const updateListField = (key, rawText) => {
    const items = rawText.split("\n");
    setBrief((prev) => ({
      ...prev,
      [key]: items,
    }));
  };

  const handleCopy = async () => {
    const cleanedBrief = {
      ...brief,
      objectives: brief.objectives.map((s) => s.trim()).filter(Boolean),
      confirmed_deliverables: brief.confirmed_deliverables.map((s) => s.trim()).filter(Boolean),
      confirmed_features: brief.confirmed_features.map((s) => s.trim()).filter(Boolean),
      constraints: brief.constraints.map((s) => s.trim()).filter(Boolean),
      deadlines: brief.deadlines.map((s) => s.trim()).filter(Boolean),
      responsibilities: brief.responsibilities.map((s) => s.trim()).filter(Boolean),
      acceptance_criteria: brief.acceptance_criteria.map((s) => s.trim()).filter(Boolean),
    };
    await navigator.clipboard.writeText(formatBriefAsMarkdown(cleanedBrief));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <FileEdit className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              8. Generated Project Brief (Editable)
            </h3>
            <p className="text-xs text-slate-500">
              Edit any field directly before sharing. Unconfirmed fields remain marked &ldquo;To be confirmed&rdquo;.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBrief(initialBrief)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied Markdown Brief" : "Copy Brief"}</span>
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="brief-project-name"
            className="block text-xs font-bold uppercase tracking-wide text-slate-700"
          >
            Project Title
          </label>
          <input
            id="brief-project-name"
            type="text"
            value={brief.project_name}
            onChange={(e) => setBrief((prev) => ({ ...prev, project_name: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div>
          <label
            htmlFor="brief-overview"
            className="block text-xs font-bold uppercase tracking-wide text-slate-700"
          >
            Project Overview
          </label>
          <textarea
            id="brief-overview"
            rows={3}
            value={brief.project_overview}
            onChange={(e) => setBrief((prev) => ({ ...prev, project_overview: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {LIST_SECTIONS.map(({ key, label, hint }) => {
            const values = brief[key];
            const isTbc =
              values.length === 1 && values[0].trim().toLowerCase() === "to be confirmed";

            return (
              <div key={key} className={key === "acceptance_criteria" ? "md:col-span-2" : ""}>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`brief-${key}`}
                    className="block text-xs font-bold uppercase tracking-wide text-slate-700"
                  >
                    {label}
                  </label>
                  {isTbc && (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      To be confirmed
                    </span>
                  )}
                </div>
                <textarea
                  id={`brief-${key}`}
                  rows={Math.min(6, Math.max(2, values.length))}
                  value={values.join("\n")}
                  onChange={(e) => updateListField(key, e.target.value)}
                  placeholder={hint}
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2 text-xs leading-relaxed focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 ${
                    isTbc
                      ? "border-amber-200 bg-amber-50/40 text-amber-950"
                      : "border-slate-200 bg-slate-50/70 text-slate-800"
                  }`}
                />
                <p className="mt-1 text-[11px] text-slate-400">{hint} (one item per line)</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
