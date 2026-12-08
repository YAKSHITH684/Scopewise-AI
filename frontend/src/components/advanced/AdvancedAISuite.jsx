"use client";

import { useState } from "react";
import {
  Calculator,
  CalendarClock,
  FileText,
  GitCompareArrows,
  History,
  MessageSquareQuote,
  ShieldCheck,
  TableProperties,
} from "lucide-react";
import { BudgetEstimatorModule } from "@/components/advanced/BudgetEstimatorModule";
import { ChangeTrackerModule } from "@/components/advanced/ChangeTrackerModule";
import { NegotiationAssistantModule } from "@/components/advanced/NegotiationAssistantModule";
import { ProposalGeneratorModule } from "@/components/advanced/ProposalGeneratorModule";
import { ScopeCreepModule } from "@/components/advanced/ScopeCreepModule";
import { TimelineEstimatorModule } from "@/components/advanced/TimelineEstimatorModule";
import { TraceabilityMatrixModule } from "@/components/advanced/TraceabilityMatrixModule";

export function AdvancedAISuite({ analysis }) {
  const [activeModule, setActiveModule] = useState("scope-creep");

  const [scopeCreepResult, setScopeCreepResult] = useState(null);
  const [timelineResult, setTimelineResult] = useState(null);
  const [budgetResult, setBudgetResult] = useState(null);
  const [extraBudgetTasks, setExtraBudgetTasks] = useState([]);
  const [changeTrackerResult, setChangeTrackerResult] = useState(null);
  const [proposalResult, setProposalResult] = useState(null);
  const [traceabilityResult, setTraceabilityResult] = useState(null);
  const [negotiationResult, setNegotiationResult] = useState(null);

  const modules = [
    {
      id: "scope-creep",
      label: "1. Scope Creep Detector",
      shortLabel: "Scope Creep",
      icon: GitCompareArrows,
      done: Boolean(scopeCreepResult),
    },
    {
      id: "timeline",
      label: "2. Timeline Estimator",
      shortLabel: "Timeline",
      icon: CalendarClock,
      done: Boolean(timelineResult),
    },
    {
      id: "budget",
      label: "3. Budget & Cost Estimator",
      shortLabel: "Budget",
      icon: Calculator,
      done: Boolean(budgetResult),
    },
    {
      id: "change-tracker",
      label: "4. Requirement Change Tracker",
      shortLabel: "Change Tracker",
      icon: History,
      done: Boolean(changeTrackerResult),
    },
    {
      id: "proposal",
      label: "5. Proposal Generator (PDF)",
      shortLabel: "Proposal & PDF",
      icon: FileText,
      done: Boolean(proposalResult),
    },
    {
      id: "traceability",
      label: "6. Traceability Matrix",
      shortLabel: "RTM Matrix",
      icon: TableProperties,
      done: Boolean(traceabilityResult),
    },
    {
      id: "negotiation",
      label: "7. Negotiation Assistant",
      shortLabel: "Negotiation",
      icon: MessageSquareQuote,
      done: Boolean(negotiationResult),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/70 px-4 py-3 text-xs text-indigo-950">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p>
            <strong>Evidence &amp; Estimate Guardrail:</strong> All 7 advanced modules reuse your
            verified requirements and quotes without storing data. AI-generated hours, budgets,
            and suggested QA criteria are explicitly marked as estimates—never client-approved commitments.
          </p>
        </div>
      </div>

      {/* Module Selector Grid */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {modules.map((mod) => {
          const Icon = mod.icon;
          const active = activeModule === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveModule(mod.id)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                active
                  ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{mod.shortLabel}</span>
              </span>
              {mod.done && (
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    active ? "bg-emerald-300" : "bg-emerald-500"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {activeModule === "scope-creep" && (
        <ScopeCreepModule
          analysis={analysis}
          result={scopeCreepResult}
          onResultChange={setScopeCreepResult}
          onSendAdditionsToBudget={(tasks) => {
            setExtraBudgetTasks(tasks);
            setActiveModule("budget");
          }}
        />
      )}

      {activeModule === "timeline" && (
        <TimelineEstimatorModule
          analysis={analysis}
          result={timelineResult}
          onResultChange={setTimelineResult}
        />
      )}

      {activeModule === "budget" && (
        <BudgetEstimatorModule
          analysis={analysis}
          timeline={timelineResult}
          additionalScopeTasks={extraBudgetTasks}
          result={budgetResult}
          onResultChange={setBudgetResult}
        />
      )}

      {activeModule === "change-tracker" && (
        <ChangeTrackerModule
          analysis={analysis}
          result={changeTrackerResult}
          onResultChange={setChangeTrackerResult}
        />
      )}

      {activeModule === "proposal" && (
        <ProposalGeneratorModule
          analysis={analysis}
          timeline={timelineResult}
          budget={budgetResult}
          result={proposalResult}
          onResultChange={setProposalResult}
        />
      )}

      {activeModule === "traceability" && (
        <TraceabilityMatrixModule
          analysis={analysis}
          timeline={timelineResult}
          result={traceabilityResult}
          onResultChange={setTraceabilityResult}
        />
      )}

      {activeModule === "negotiation" && (
        <NegotiationAssistantModule
          analysis={analysis}
          scopeCreep={scopeCreepResult}
          timeline={timelineResult}
          budget={budgetResult}
          result={negotiationResult}
          onResultChange={setNegotiationResult}
        />
      )}
    </div>
  );
}
