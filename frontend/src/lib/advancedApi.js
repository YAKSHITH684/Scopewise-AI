import { ApiClientError, getApiBaseUrl, requestJson } from "@/lib/api";

function postAdvancedJson(path, body) {
  return requestJson(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function mapAnalysisRequirements(analysis) {
  return {
    confirmed: analysis.confirmed_requirements.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      supporting_quote: r.supporting_quote,
      source: r.source,
      label: "CONFIRMED",
    })),
    unclear: analysis.unclear_requirements.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      supporting_quote: r.supporting_quote,
      source: r.source,
      label: "UNCLEAR",
    })),
    deliverables: analysis.deliverables_checklist.map((d) => ({
      id: d.id,
      title: d.title,
      status: d.status,
      notes: d.notes,
    })),
  };
}

function buildAnalysisContextPayload(analysis) {
  if (!analysis) return null;
  const mapped = mapAnalysisRequirements(analysis);
  return {
    project_name: analysis.project_name,
    original_request: analysis.original_request,
    client_response: analysis.client_response,
    confirmed_requirements: mapped.confirmed,
    unclear_requirements: mapped.unclear,
    missing_information: analysis.missing_information.map((m) => m.title),
    conflicts: analysis.conflicts.map((c) => `${c.title}: ${c.description}`),
    scope_risk_summary: `${analysis.scope_risk.risk_level} (${analysis.scope_risk.risk_score}/100)`,
    readiness_summary: `${analysis.development_readiness.readiness_status} (${analysis.development_readiness.readiness_score}/100)`,
    clarification_questions: analysis.clarification_questions.map((q) => q.question),
    project_brief: analysis.project_brief,
  };
}

export function detectScopeCreep(payload) {
  return postAdvancedJson("/advanced/scope-creep", payload);
}

export function estimateTimeline(payload) {
  return postAdvancedJson("/advanced/timeline", payload);
}

export function estimateSmartBudget(payload) {
  return postAdvancedJson("/advanced/budget", payload);
}

export function trackRequirementChanges(payload) {
  return postAdvancedJson("/advanced/change-tracker", payload);
}

export function generateProjectProposal(payload) {
  return postAdvancedJson("/advanced/proposal", payload);
}

export async function exportProposalPdf(proposal) {
  const baseUrl = getApiBaseUrl();
  let response;
  try {
    response = await fetch(`${baseUrl}/advanced/proposal/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(proposal),
    });
  } catch {
    throw new ApiClientError(
      "Unable to reach the ScopeWise AI backend service for PDF export.",
      0,
      "NETWORK_ERROR"
    );
  }
  if (!response.ok) {
    throw new ApiClientError(`PDF export failed with status ${response.status}`, response.status);
  }
  return response.blob();
}

export function buildTraceabilityMatrix(payload) {
  return postAdvancedJson("/advanced/traceability", payload);
}

export function generateNegotiationDrafts(payload) {
  return postAdvancedJson("/advanced/negotiation", payload);
}

export function sendChatMessage(payload) {
  return postAdvancedJson("/chat", {
    message: payload.message,
    history: payload.history,
    context: buildAnalysisContextPayload(payload.analysis),
  });
}

export function transcribeVoiceAudio(payload) {
  return postAdvancedJson("/voice/transcribe", {
    audio_base64: payload.audio_base64,
    filename: payload.filename ?? "recording.webm",
    mime_type: payload.mime_type ?? "audio/webm",
    language: payload.language ?? "en",
  });
}

export function sendVoiceAgentTurn(payload) {
  return postAdvancedJson("/voice/agent", {
    persona: payload.persona,
    transcript: payload.transcript,
    history: payload.history,
    context: buildAnalysisContextPayload(payload.analysis),
    speech_style: payload.speech_style ?? "concise",
  });
}
