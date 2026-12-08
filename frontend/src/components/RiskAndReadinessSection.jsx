"use client";

import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Calculator,
  Gauge,
  Info,
  ShieldAlert,
} from "lucide-react";

function getRiskBadgeClass(level) {
  switch (level) {
    case "CRITICAL":
      return "bg-rose-100 text-rose-800 ring-rose-300";
    case "HIGH":
      return "bg-orange-100 text-orange-800 ring-orange-300";
    case "MEDIUM":
      return "bg-amber-100 text-amber-900 ring-amber-300";
    default:
      return "bg-emerald-100 text-emerald-800 ring-emerald-300";
  }
}

function getRiskBarClass(level) {
  switch (level) {
    case "CRITICAL":
      return "bg-rose-500";
    case "HIGH":
      return "bg-orange-500";
    case "MEDIUM":
      return "bg-amber-500";
    default:
      return "bg-emerald-500";
  }
}

function getReadinessBadgeClass(status) {
  switch (status) {
    case "READY":
      return "bg-emerald-100 text-emerald-800 ring-emerald-300";
    case "NEEDS_CLARIFICATION":
      return "bg-amber-100 text-amber-900 ring-amber-300";
    default:
      return "bg-rose-100 text-rose-800 ring-rose-300";
  }
}

export function RiskAndReadinessSection({ scopeRisk, readiness }) {
  return (
    <div className="space-y-6">
      {/* 4. Scope Risk Analysis */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">4. Scope Risk Analysis</h3>
              <p className="text-xs text-slate-500">
                Explainable risk breakdown across ambiguity, gaps, and conflicts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="font-mono text-2xl font-bold text-slate-900">
                {scopeRisk.risk_score}
              </span>
              <span className="text-xs text-slate-500">/100</span>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${getRiskBadgeClass(
                scopeRisk.risk_level
              )}`}
            >
              {scopeRisk.risk_level} RISK
            </span>
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${getRiskBarClass(
              scopeRisk.risk_level
            )}`}
            style={{ width: `${scopeRisk.risk_score}%` }}
          />
        </div>

        {scopeRisk.factors.length === 0 ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-sm text-emerald-900">
            No major scope risk factors were triggered.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {scopeRisk.factors.map((factor, idx) => (
              <div
                key={`${factor.category}-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                      {factor.category}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        factor.severity === "HIGH"
                          ? "bg-rose-100 text-rose-700"
                          : factor.severity === "MEDIUM"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {factor.severity}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    +{factor.points} risk pts
                  </span>
                </div>
                <h4 className="mt-1.5 text-sm font-semibold text-slate-900">{factor.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{factor.explanation}</p>
                {factor.evidence.length > 0 && (
                  <ul className="mt-2 space-y-1 border-t border-slate-200/70 pt-2">
                    {factor.evidence.map((ev, eIdx) => (
                      <li key={eIdx} className="font-mono text-[11px] text-slate-700">
                        • {ev}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <p>{scopeRisk.methodology_note}</p>
        </div>
      </section>

      {/* 5. Development Readiness */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">5. Development Readiness</h3>
              <p className="text-xs text-slate-500">
                Determines whether enough verified scope exists to begin engineering work.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="font-mono text-2xl font-bold text-slate-900">
                {readiness.readiness_score}
              </span>
              <span className="text-xs text-slate-500">/100</span>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${getReadinessBadgeClass(
                readiness.readiness_status
              )}`}
            >
              {readiness.readiness_status.replace("_", " ")}
            </span>
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-500"
            style={{ width: `${readiness.readiness_score}%` }}
          />
        </div>

        {/* Critical Blockers & Next Actions */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-rose-800">
              <AlertOctagon className="h-4 w-4" />
              Critical Blockers ({readiness.critical_blockers.length})
            </div>
            {readiness.critical_blockers.length === 0 ? (
              <p className="mt-2 text-xs text-emerald-700 font-medium">
                No critical blockers detected.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1.5 text-xs text-rose-950">
                {readiness.critical_blockers.map((blocker, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                    <span>{blocker}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-800">
              <Activity className="h-4 w-4" />
              Recommended Next Actions
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs text-indigo-950">
              {readiness.recommended_next_actions.map((action, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                  <span>{action}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Unresolved Requirements */}
        {readiness.unresolved_requirements.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Unresolved Requirements ({readiness.unresolved_requirements.length})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {readiness.unresolved_requirements.map((item, idx) => (
                <span
                  key={idx}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Score Breakdown Explanation */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <Calculator className="h-4 w-4 text-indigo-600" />
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              How Readiness Score Was Calculated
            </h4>
          </div>
          <div className="divide-y divide-slate-100">
            {readiness.score_breakdown.map((row) => (
              <div
                key={row.criterion}
                className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">{row.criterion}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        row.status === "PASS"
                          ? "bg-emerald-100 text-emerald-700"
                          : row.status === "PARTIAL"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {row.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{row.detail}</p>
                </div>
                <span className="font-mono text-xs font-bold text-slate-800 shrink-0">
                  {row.earned_points} / {row.max_points} pts
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] leading-relaxed text-slate-600">
            {readiness.calculation_explanation}
          </div>
        </div>
      </section>
    </div>
  );
}
