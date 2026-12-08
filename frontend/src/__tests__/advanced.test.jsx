import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdvancedAISuite } from "@/components/advanced/AdvancedAISuite";
import { BudgetEstimatorModule } from "@/components/advanced/BudgetEstimatorModule";
import { ScopeChatbotDrawer } from "@/components/ScopeChatbotDrawer";
import { VoiceAgentsPanel } from "@/components/VoiceAgentsPanel";
import {
  detectScopeCreep,
  exportProposalPdf,
  mapAnalysisRequirements,
  sendChatMessage,
  sendVoiceAgentTurn,
  transcribeVoiceAudio,
} from "@/lib/advancedApi";

const SAMPLE_ANALYSIS = {
  project_name: "Portal MVP",
  original_request: "We need a client portal to log in and download monthly PDF reports ASAP.",
  client_response: null,
  confirmed_requirements: [
    {
      id: "req-1",
      title: "Client Login & PDF Reports",
      description: "Authenticated clients can download monthly PDF reports.",
      label: "CONFIRMED",
      category: "feature",
      supporting_quote: "log in and download monthly PDF reports",
      source: "original_request",
      start_index: 29,
      end_index: 69,
      ambiguity_reason: null,
      vague_terms: [],
    },
  ],
  unclear_requirements: [
    {
      id: "req-2",
      title: "ASAP Timeline",
      description: "Target launch expressed as ASAP.",
      label: "UNCLEAR",
      category: "deadline",
      supporting_quote: "ASAP",
      source: "original_request",
      start_index: 70,
      end_index: 74,
      ambiguity_reason: "No calendar date specified.",
      vague_terms: ["ASAP"],
    },
  ],
  missing_information: [
    {
      id: "miss-1",
      title: "Acceptance Criteria",
      description: "No sign-off rules given.",
      label: "MISSING",
      category: "acceptance_criteria",
      impact: "HIGH",
    },
  ],
  conflicts: [],
  vague_expressions: ["ASAP"],
  scope_risk: {
    risk_score: 48,
    risk_level: "MEDIUM",
    factors: [],
    methodology_note: "Heuristic indicator.",
  },
  development_readiness: {
    readiness_score: 52,
    readiness_status: "NEEDS_CLARIFICATION",
    unresolved_requirements: ["ASAP Timeline"],
    critical_blockers: ["Missing Acceptance Criteria"],
    recommended_next_actions: ["Clarify launch date"],
    score_breakdown: [],
    calculation_explanation: "Rule-based rubric.",
  },
  deliverables_checklist: [
    {
      id: "del-req-1",
      title: "Client Login & PDF Reports",
      status: "CONFIRMED",
      source: "original_request",
      supporting_quote: "log in and download monthly PDF reports",
      notes: "Authenticated PDF downloads",
    },
  ],
  clarification_questions: [
    {
      id: "q-1",
      priority: "MUST_ASK",
      question: "What is the exact target launch date?",
      rationale: "Replaces ASAP.",
      related_gap: "ASAP Timeline",
    },
  ],
  project_brief: {
    project_name: "Portal MVP",
    project_overview: "Portal for monthly PDF downloads.",
    objectives: ["To be confirmed"],
    confirmed_deliverables: ["To be confirmed"],
    confirmed_features: ["Client Login & PDF Reports"],
    constraints: ["To be confirmed"],
    deadlines: ["To be confirmed"],
    responsibilities: ["To be confirmed"],
    acceptance_criteria: ["To be confirmed"],
    unresolved_fields: ["Objectives", "Deadlines", "Acceptance Criteria"],
  },
  highlights: [],
  verification_summary: {
    total_extracted: 2,
    verified_count: 2,
    rejected_count: 0,
    rejected_claims: [],
  },
};

describe("advancedApi client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("maps confirmed and unclear requirements while preserving evidence quotes", () => {
    const mapped = mapAnalysisRequirements(SAMPLE_ANALYSIS);
    expect(mapped.confirmed).toHaveLength(1);
    expect(mapped.confirmed[0].supporting_quote).toBe("log in and download monthly PDF reports");
    expect(mapped.unclear).toHaveLength(1);
    expect(mapped.deliverables).toHaveLength(1);
  });

  it("calls scope-creep and pdf export endpoints", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            project_name: "Portal MVP",
            scope_creep_detected: true,
            scope_creep_score: 22,
            severity: "LOW",
            summary: "Added Stripe.",
            added_work: [],
            expanded_requirements: [],
            removed_or_deferred: [],
            recommended_actions: [],
            rejected_unverified_count: 0,
            change_report_markdown: "# Report",
            estimate_disclaimer: "Estimate only",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(new Blob(["%PDF-1.4"], { type: "application/pdf" }), { status: 200 })
      );

    const creep = await detectScopeCreep({
      project_name: "Portal MVP",
      original_request: SAMPLE_ANALYSIS.original_request,
      updated_request: `${SAMPLE_ANALYSIS.original_request} Plus Stripe payments.`,
      baseline_confirmed: [],
    });
    expect(creep.scope_creep_detected).toBe(true);

    const blob = await exportProposalPdf({
      title: "Portal MVP",
      prepared_by: "Team",
      client_name: "Client",
      validity_days: 14,
      executive_summary: "Summary",
      scope_overview: "Scope",
      confirmed_deliverables: ["Portal"],
      in_scope_requirements: ["Login"],
      exclusions: ["None"],
      assumptions: ["Client assets"],
      timeline_section: "TBD",
      budget_section: "TBD",
      acceptance_criteria: ["To be confirmed"],
      next_steps: ["Review"],
      estimate_disclaimer: "Estimate",
    });
    expect(blob.size).toBeGreaterThan(0);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe("AdvancedAISuite UI", () => {
  it("renders all 7 module tabs and switches between modules", () => {
    render(<AdvancedAISuite analysis={SAMPLE_ANALYSIS} />);

    expect(screen.getByText("Scope Creep")).toBeInTheDocument();
    expect(screen.getByText("Timeline")).toBeInTheDocument();
    expect(screen.getByText("Budget")).toBeInTheDocument();
    expect(screen.getByText("Change Tracker")).toBeInTheDocument();
    expect(screen.getByText("Proposal & PDF")).toBeInTheDocument();
    expect(screen.getByText("RTM Matrix")).toBeInTheDocument();
    expect(screen.getByText("Negotiation")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Proposal & PDF"));
    expect(screen.getByText(/5\. Professional Proposal Generator/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("RTM Matrix"));
    expect(screen.getByText(/6\. Requirement Traceability Matrix/i)).toBeInTheDocument();
  });

  it("renders BudgetEstimatorModule with editable rate and line items", () => {
    render(
      <BudgetEstimatorModule
        analysis={SAMPLE_ANALYSIS}
        timeline={null}
        additionalScopeTasks={[]}
        result={null}
        onResultChange={() => {}}
      />
    );
    expect(screen.getByText(/3\. Smart Budget/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue("Client Login & PDF Reports")).toBeInTheDocument();
  });

  it("renders ScopeChatbotDrawer and sends chat messages with verified citations", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          reply: "Clients can log in and download monthly PDF reports.",
          cited_quotes: ["log in and download monthly PDF reports"],
          suggested_followups: ["Ask for launch date"],
          grounding_note: "Grounded in active analysis for 'Portal MVP'.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const chatRes = await sendChatMessage({
      message: "What is confirmed?",
      history: [],
      analysis: SAMPLE_ANALYSIS,
    });
    expect(chatRes.cited_quotes).toEqual(["log in and download monthly PDF reports"]);

    render(
      <ScopeChatbotDrawer analysis={SAMPLE_ANALYSIS} open={true} onOpenChange={() => {}} />
    );
    expect(screen.getByText("ScopeWise AI Assistant")).toBeInTheDocument();
    expect(screen.getByText(/Grounded in: Portal MVP/i)).toBeInTheDocument();
  });

  it("renders VoiceAgentsPanel and calls transcribe and voice agent endpoints", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            transcript: "Target launch is July 10.",
            language: "en",
            model: "whisper-large-v3-turbo",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            persona: "scope_briefer",
            spoken_reply: "Confirmed PDF reports, while ASAP needs a firm date.",
            display_summary: "Confirmed PDF reports; ASAP unclear.",
            cited_quotes: ["log in and download monthly PDF reports"],
            captured_scope_notes: ["Target launch July 10"],
            next_voice_prompts: ["What are the acceptance criteria?"],
            grounding_note: "Grounded in Portal MVP",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const trans = await transcribeVoiceAudio({ audio_base64: "UklGRgAA" });
    expect(trans.transcript).toContain("July 10");

    const turn = await sendVoiceAgentTurn({
      persona: "scope_briefer",
      transcript: trans.transcript,
      history: [],
      analysis: SAMPLE_ANALYSIS,
    });
    expect(turn.cited_quotes).toEqual(["log in and download monthly PDF reports"]);

    render(<VoiceAgentsPanel analysis={SAMPLE_ANALYSIS} />);
    expect(screen.getByText("ScopeWise AI Voice Agents")).toBeInTheDocument();
    expect(screen.getByText("Scope Review & Risk Briefer")).toBeInTheDocument();
    expect(screen.getByText("Discovery Call Interviewer")).toBeInTheDocument();
    expect(screen.getByText("Negotiation Coach")).toBeInTheDocument();
  });
});
