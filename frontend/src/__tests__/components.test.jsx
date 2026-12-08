import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeliverablesAndQuestionsSection } from "@/components/DeliverablesAndQuestionsSection";
import { EditableBrief, formatBriefAsMarkdown } from "@/components/EditableBrief";
import { buildTextSegments } from "@/components/SourceEvidencePanel";

describe("buildTextSegments", () => {
  it("builds non-overlapping segments cleanly even when spans overlap", () => {
    const text = "Build a modern simple web portal ASAP.";
    const spans = [
      {
        id: "h1",
        source: "original_request",
        start_index: 8,
        end_index: 21,
        label: "UNCLEAR",
        requirement_id: "r1",
        title: "Modern simple",
        quote: "modern simple",
      },
      {
        id: "h2",
        source: "original_request",
        start_index: 15,
        end_index: 32,
        label: "CONFIRMED",
        requirement_id: "r2",
        title: "Web portal",
        quote: "simple web portal",
      },
    ];

    const segments = buildTextSegments(text, spans, "r1");
    const reconstructed = segments.map((s) => s.text).join("");
    expect(reconstructed).toBe(text);
  });
});

describe("EditableBrief", () => {
  const sampleBrief = {
    project_name: "Portal MVP",
    project_overview: "Web portal for client PDF downloads.",
    objectives: ["Allow clients to download monthly PDFs"],
    confirmed_deliverables: ["Client Web Portal"],
    confirmed_features: ["PDF report download"],
    constraints: ["To be confirmed"],
    deadlines: ["To be confirmed"],
    responsibilities: ["To be confirmed"],
    acceptance_criteria: ["To be confirmed"],
    unresolved_fields: ["Constraints", "Deadlines", "Responsibilities", "Acceptance Criteria"],
  };

  it("renders To be confirmed markers and supports inline editing and copying", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<EditableBrief initialBrief={sampleBrief} />);

    expect(screen.getAllByText("To be confirmed").length).toBeGreaterThanOrEqual(4);

    const overviewInput = screen.getByLabelText("Project Overview");
    fireEvent.change(overviewInput, { target: { value: "Updated overview text." } });
    expect(overviewInput.value).toBe("Updated overview text.");

    fireEvent.click(screen.getByRole("button", { name: /Copy Brief/i }));
    await waitFor(() => {
      expect(screen.getByText("Copied Markdown Brief")).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain("Updated overview text.");
  });

  it("formats markdown brief with unresolved fields intact", () => {
    const md = formatBriefAsMarkdown(sampleBrief);
    expect(md).toContain("# Project Brief: Portal MVP");
    expect(md).toContain("## Acceptance Criteria\n- To be confirmed");
  });
});

describe("DeliverablesAndQuestionsSection", () => {
  it("groups questions by priority and copies individual or all questions", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <DeliverablesAndQuestionsSection
        checklist={[
          {
            id: "d1",
            title: "Client Portal",
            status: "CONFIRMED",
            source: "original_request",
            supporting_quote: "web portal",
            notes: "Confirmed web portal",
          },
        ]}
        questions={[
          {
            id: "q1",
            priority: "MUST_ASK",
            question: "What is the exact launch deadline?",
            rationale: "Replaces ASAP",
            related_gap: "Deadline",
          },
          {
            id: "q2",
            priority: "NICE_TO_HAVE",
            question: "Do you have brand colors?",
            rationale: "UI polish",
            related_gap: "Design",
          },
        ]}
        isRefreshingQuestions={false}
        onRefreshQuestions={async () => {}}
      />
    );

    expect(screen.getByText("MUST ASK")).toBeInTheDocument();
    expect(screen.getByText("NICE TO HAVE")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Copy All Questions/i }));
    await waitFor(() => {
      expect(screen.getByText("Copied All")).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain("[MUST ASK]");
    expect(writeText.mock.calls[0][0]).toContain("What is the exact launch deadline?");
  });
});
