"use client";

import { useState } from "react";
import {
  Check,
  CheckSquare,
  Copy,
  ListChecks,
  MessageSquareMore,
  RefreshCw,
  Square,
} from "lucide-react";

const PRIORITY_META = {
  MUST_ASK: {
    label: "MUST ASK",
    badge: "bg-rose-100 text-rose-800 ring-1 ring-rose-200",
    border: "border-rose-200/80",
  },
  SHOULD_ASK: {
    label: "SHOULD ASK",
    badge: "bg-amber-100 text-amber-900 ring-1 ring-amber-200",
    border: "border-amber-200/80",
  },
  NICE_TO_HAVE: {
    label: "NICE TO HAVE",
    badge: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
    border: "border-slate-200",
  },
};

export function DeliverablesAndQuestionsSection({
  checklist,
  questions,
  isRefreshingQuestions,
  onRefreshQuestions,
}) {
  const [checkedIds, setCheckedIds] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const toggleItem = (id) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copySingle = async (q) => {
    await navigator.clipboard.writeText(q.question);
    setCopiedId(q.id);
    setTimeout(() => setCopiedId((curr) => (curr === q.id ? null : curr)), 1800);
  };

  const copyAllQuestions = async () => {
    const groups = ["MUST_ASK", "SHOULD_ASK", "NICE_TO_HAVE"];
    const lines = [];
    for (const prio of groups) {
      const items = questions.filter((q) => q.priority === prio);
      if (!items.length) continue;
      lines.push(`[${PRIORITY_META[prio].label}]`);
      items.forEach((item, index) => {
        lines.push(`${index + 1}. ${item.question}`);
      });
      lines.push("");
    }
    await navigator.clipboard.writeText(lines.join("\n").trim());
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* 6. Deliverables Checklist */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ListChecks className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">6. Deliverables Checklist</h3>
              <p className="text-xs text-slate-500">
                Interactive review checklist generated strictly from verified deliverables, features, and gaps.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {Object.values(checkedIds).filter(Boolean).length} / {checklist.length} Reviewed
          </span>
        </div>

        {checklist.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No deliverables or feature checklist items were identified yet.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {checklist.map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`w-full text-left flex items-start gap-3 rounded-xl border p-3.5 transition ${
                    checked
                      ? "border-indigo-200 bg-indigo-50/40"
                      : "border-slate-200 bg-slate-50/50 hover:bg-white"
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  ) : (
                    <Square className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          checked ? "line-through text-slate-500" : "text-slate-900"
                        }`}
                      >
                        {item.title}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          item.status === "CONFIRMED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "UNCLEAR"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{item.notes}</p>
                    {item.supporting_quote && (
                      <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                        Source quote: &ldquo;{item.supporting_quote}&rdquo;
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Client Clarification Questions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <MessageSquareMore className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                7. Client Clarification Questions
              </h3>
              <p className="text-xs text-slate-500">
                Prioritized questions targeting actual gaps and ambiguities in the request.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshQuestions}
              disabled={isRefreshingQuestions}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshingQuestions ? "animate-spin" : ""}`}
              />
              <span>{isRefreshingQuestions ? "Refreshing..." : "Regenerate Questions"}</span>
            </button>

            <button
              type="button"
              onClick={copyAllQuestions}
              disabled={questions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAll ? "Copied All" : "Copy All Questions"}</span>
            </button>
          </div>
        </div>

        {questions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No clarification questions needed right now.
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {["MUST_ASK", "SHOULD_ASK", "NICE_TO_HAVE"].map((prio) => {
              const groupItems = questions.filter((q) => q.priority === prio);
              if (groupItems.length === 0) return null;
              const meta = PRIORITY_META[prio];

              return (
                <div key={prio} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>
                    <span className="text-xs text-slate-500">
                      ({groupItems.length} question{groupItems.length === 1 ? "" : "s"})
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {groupItems.map((q) => (
                      <div
                        key={q.id}
                        className={`rounded-xl border ${meta.border} bg-slate-50/50 p-4`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                            <p className="text-xs text-slate-600">{q.rationale}</p>
                            <p className="text-[11px] font-medium text-indigo-700">
                              Addresses: {q.related_gap}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copySingle(q)}
                            aria-label={`Copy question: ${q.question}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                          >
                            {copiedId === q.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="text-emerald-700">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
