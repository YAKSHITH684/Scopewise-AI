"use client";

import { useState } from "react";
import {
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  FileWarning,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AdvancedAISuite } from "@/components/advanced/AdvancedAISuite";
import { ClientAnswerLoop } from "@/components/ClientAnswerLoop";
import { DeliverablesAndQuestionsSection } from "@/components/DeliverablesAndQuestionsSection";
import { EditableBrief } from "@/components/EditableBrief";
import { RequirementsSection } from "@/components/RequirementsSection";
import { RiskAndReadinessSection } from "@/components/RiskAndReadinessSection";
import { SourceEvidencePanel } from "@/components/SourceEvidencePanel";
import { VoiceAgentsPanel } from "@/components/VoiceAgentsPanel";

const TABS = [
  { id: "all", label: "All Sections" },
  { id: "requirements", label: "Requirements & Gaps" },
  { id: "risk_readiness", label: "Risk & Readiness" },
  { id: "deliverables_questions", label: "Checklist & Questions" },
  { id: "brief", label: "Editable Brief" },
  { id: "advanced", label: "Advanced AI Suite (7)" },
  { id: "voice", label: "Voice Agents" },
];

export function AnalysisDashboard({
  analysis,
  suggestedFollowUp,
  isUpdatingAnswer,
  isRefreshingQuestions,
  onSubmitAnswer,
  onRefreshQuestions,
  onOpenChat,
}) {
  const [activeTab, setActiveTab] = useState("all");
  const [activeRequirementId, setActiveRequirementId] = useState(null);

  const showRequirements = activeTab === "all" || activeTab === "requirements";
  const showRiskReadiness = activeTab === "all" || activeTab === "risk_readiness";
  const showDeliverablesQuestions =
    activeTab === "all" || activeTab === "deliverables_questions";
  const showBrief = activeTab === "all" || activeTab === "brief";

  return (
    <div className="space-y-6">
      {/* KPI Overview Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Confirmed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {analysis.confirmed_requirements.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Verified with exact quotes</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Unclear</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {analysis.unclear_requirements.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Ambiguous or vague wording</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Missing Info</span>
            <FileWarning className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {analysis.missing_information.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Absent critical details</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Scope Risk</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
              {analysis.scope_risk.risk_level}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {analysis.scope_risk.risk_score}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Heuristic gap indicator</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Dev Readiness</span>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
              {analysis.development_readiness.readiness_status.replace("_", " ")}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
            {analysis.development_readiness.readiness_score}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {analysis.verification_summary.verified_count}/
            {analysis.verification_summary.total_extracted} quotes verified
          </p>
        </div>
      </div>

      {/* Verification Integrity Callout */}
      {analysis.verification_summary.rejected_count > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p>
            <strong>Quotation Guardrail Active:</strong>{" "}
            {analysis.verification_summary.rejected_count} AI-extracted claim(s) could not be
            matched verbatim in your source text and were automatically rejected to prevent
            fabricated requirements.
          </p>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : tab.id === "advanced"
                  ? "bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {tab.id === "advanced" && <Sparkles className="h-3.5 w-3.5" />}
              {tab.id === "voice" && <AudioLines className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {onOpenChat && (
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>AI Chatbot</span>
          </button>
        )}
      </div>

      {activeTab === "advanced" ? (
        <AdvancedAISuite analysis={analysis} />
      ) : activeTab === "voice" ? (
        <VoiceAgentsPanel analysis={analysis} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <SourceEvidencePanel
              originalRequest={analysis.original_request}
              clientResponse={analysis.client_response}
              highlights={analysis.highlights}
              activeRequirementId={activeRequirementId}
              onSelectHighlight={(reqId) => {
                setActiveRequirementId(reqId);
                if (activeTab !== "all" && activeTab !== "requirements") {
                  setActiveTab("requirements");
                }
              }}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            {showRequirements && (
              <RequirementsSection
                confirmed={analysis.confirmed_requirements}
                unclear={analysis.unclear_requirements}
                missing={analysis.missing_information}
                conflicts={analysis.conflicts}
                vagueExpressions={analysis.vague_expressions}
                activeRequirementId={activeRequirementId}
                onHighlightRequirement={(id) => setActiveRequirementId(id)}
              />
            )}

            {showRiskReadiness && (
              <RiskAndReadinessSection
                scopeRisk={analysis.scope_risk}
                readiness={analysis.development_readiness}
              />
            )}

            {showDeliverablesQuestions && (
              <DeliverablesAndQuestionsSection
                checklist={analysis.deliverables_checklist}
                questions={analysis.clarification_questions}
                isRefreshingQuestions={isRefreshingQuestions}
                onRefreshQuestions={onRefreshQuestions}
              />
            )}

            {showBrief && <EditableBrief initialBrief={analysis.project_brief} />}

            <ClientAnswerLoop
              existingResponse={analysis.client_response}
              suggestedFollowUp={suggestedFollowUp}
              isSubmitting={isUpdatingAnswer}
              onSubmitAnswer={onSubmitAnswer}
            />
          </div>
        </div>
      )}
    </div>
  );
}
