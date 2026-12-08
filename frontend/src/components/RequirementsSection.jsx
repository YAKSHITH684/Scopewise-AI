"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  HelpCircle,
  Quote,
  Split,
} from "lucide-react";

function SourceBadge({ source }) {
  return source === "client_response" ? (
    <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">
      Client Response
    </span>
  ) : (
    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
      Original Request
    </span>
  );
}

function CategoryBadge({ category }) {
  return (
    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium capitalize text-indigo-700">
      {category.replace("_", " ")}
    </span>
  );
}

export function RequirementsSection({
  confirmed,
  unclear,
  missing,
  conflicts,
  vagueExpressions,
  activeRequirementId,
  onHighlightRequirement,
}) {
  return (
    <div className="space-y-6">
      {/* 1. Confirmed Requirements */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">1. Confirmed Requirements</h3>
              <p className="text-xs text-slate-500">
                Explicitly stated facts verified verbatim against source text.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
            {confirmed.length} Confirmed
          </span>
        </div>

        {confirmed.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No explicit confirmed requirements could be verified from the pasted text.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {confirmed.map((req) => {
              const isActive = activeRequirementId === req.id;
              return (
                <div
                  key={req.id}
                  onClick={() => onHighlightRequirement(req.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    isActive
                      ? "border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-200"
                      : "border-slate-200 bg-slate-50/40 hover:border-emerald-300 hover:bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        CONFIRMED
                      </span>
                      <CategoryBadge category={req.category} />
                      <SourceBadge source={req.source} />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                      <Crosshair className="h-3.5 w-3.5" /> Locate quote
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-slate-900">{req.title}</h4>
                  <p className="mt-1 text-sm text-slate-600">{req.description}</p>
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/60 px-3 py-2">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <p className="font-mono text-xs leading-relaxed text-emerald-950">
                      &ldquo;{req.supporting_quote}&rdquo;
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Unclear Requirements */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">2. Unclear Requirements</h3>
              <p className="text-xs text-slate-500">
                Mentioned in the request, but ambiguous or lacking measurable criteria.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            {unclear.length} Unclear
          </span>
        </div>

        {vagueExpressions.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-amber-50/70 px-3 py-2.5 border border-amber-200/70">
            <span className="text-xs font-semibold text-amber-900 mr-1">
              Detected vague terms:
            </span>
            {vagueExpressions.map((term) => (
              <span
                key={term}
                className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-medium text-amber-900 ring-1 ring-amber-300"
              >
                {term}
              </span>
            ))}
          </div>
        )}

        {unclear.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No ambiguous or vague requirements were flagged.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {unclear.map((req) => {
              const isActive = activeRequirementId === req.id;
              return (
                <div
                  key={req.id}
                  onClick={() => onHighlightRequirement(req.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    isActive
                      ? "border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-200"
                      : "border-slate-200 bg-slate-50/40 hover:border-amber-300 hover:bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                        UNCLEAR
                      </span>
                      <CategoryBadge category={req.category} />
                      <SourceBadge source={req.source} />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                      <Crosshair className="h-3.5 w-3.5" /> Locate quote
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-slate-900">{req.title}</h4>
                  <p className="mt-1 text-sm text-slate-600">{req.description}</p>
                  {req.ambiguity_reason && (
                    <p className="mt-2 text-xs font-medium text-amber-800">
                      Why it&apos;s unclear: {req.ambiguity_reason}
                    </p>
                  )}
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <p className="font-mono text-xs leading-relaxed text-amber-950">
                      &ldquo;{req.supporting_quote}&rdquo;
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Missing Information */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">3. Missing Information</h3>
              <p className="text-xs text-slate-500">
                Critical scope details absent from the request (no quotations fabricated).
              </p>
            </div>
          </div>
          <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-200">
            {missing.length} Missing
          </span>
        </div>

        {missing.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
            No major missing scope fields detected.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {missing.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                    MISSING
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      item.impact === "HIGH"
                        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                        : item.impact === "MEDIUM"
                        ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.impact} IMPACT
                  </span>
                  <CategoryBadge category={item.category} />
                </div>
                <h4 className="mt-2 text-sm font-semibold text-slate-900">{item.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Conflicting Statements */}
      {conflicts.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <Split className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-rose-950">
                  Conflicting Requirements Detected
                </h3>
                <p className="text-xs text-rose-700">
                  Contradictory statements verified across the client&apos;s text.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
              {conflicts.length} Conflict{conflicts.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                onClick={() => onHighlightRequirement(conflict.id)}
                className="cursor-pointer rounded-xl border border-rose-200 bg-white p-4 transition hover:border-rose-300"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  <h4 className="text-sm font-bold text-slate-900">{conflict.title}</h4>
                </div>
                <p className="mt-1 text-xs text-slate-600">{conflict.description}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-rose-700">
                        Statement A
                      </span>
                      <SourceBadge source={conflict.first_source} />
                    </div>
                    <p className="font-mono text-xs text-rose-950">
                      &ldquo;{conflict.first_quote}&rdquo;
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-rose-700">
                        Statement B
                      </span>
                      <SourceBadge source={conflict.second_source} />
                    </div>
                    <p className="font-mono text-xs text-rose-950">
                      &ldquo;{conflict.second_quote}&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
