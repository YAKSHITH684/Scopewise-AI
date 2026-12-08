"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eraser,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AnalysisDashboard } from "@/components/AnalysisDashboard";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ScopeChatbotDrawer } from "@/components/ScopeChatbotDrawer";
import { VoiceAgentsPanel } from "@/components/VoiceAgentsPanel";
import {
  analyzeProjectRequest,
  ApiClientError,
  reanalyzeWithClientAnswer,
  regenerateQuestions,
} from "@/lib/api";
import { SAMPLE_PRESETS } from "@/lib/samples";

const MIN_CHARS = 20;
const MAX_CHARS = 15000;

function AnalyzerWorkspaceContent() {
  const searchParams = useSearchParams();

  const [projectName, setProjectName] = useState("");
  const [projectRequest, setProjectRequest] = useState("");
  const [activePresetId, setActivePresetId] = useState(null);

  const [analysis, setAnalysis] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUpdatingAnswer, setIsUpdatingAnswer] = useState(false);
  const [isRefreshingQuestions, setIsRefreshingQuestions] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [inputCollapsed, setInputCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showPreAnalysisVoice, setShowPreAnalysisVoice] = useState(false);

  useEffect(() => {
    const presetParam = searchParams.get("preset");
    if (!presetParam) return;
    const match = SAMPLE_PRESETS.find((p) => p.id === presetParam);
    if (match) {
      setProjectName(match.projectName);
      setProjectRequest(match.requestText);
      setActivePresetId(match.id);
    }
  }, [searchParams]);

  const charCount = projectRequest.length;
  const trimmedLength = projectRequest.trim().length;
  const activePreset = SAMPLE_PRESETS.find((p) => p.id === activePresetId);

  const handleLoadPreset = (presetId) => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setProjectName(preset.projectName);
    setProjectRequest(preset.requestText);
    setActivePresetId(preset.id);
    setErrorMessage(null);
  };

  const handleClear = () => {
    setProjectName("");
    setProjectRequest("");
    setActivePresetId(null);
    setAnalysis(null);
    setErrorMessage(null);
    setInputCollapsed(false);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (trimmedLength < MIN_CHARS) {
      setErrorMessage(
        `Please enter at least ${MIN_CHARS} characters of a project request to analyze.`
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const result = await analyzeProjectRequest({
        project_request: projectRequest.trim(),
        project_name: projectName.trim() || undefined,
      });
      setAnalysis(result);
      setInputCollapsed(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unexpected error while analyzing the project request.");
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitAnswer = async (clientResponse) => {
    if (!analysis) return;
    setIsUpdatingAnswer(true);
    setErrorMessage(null);

    try {
      const updated = await reanalyzeWithClientAnswer({
        original_request: analysis.original_request,
        client_response: clientResponse,
        project_name: projectName.trim() || analysis.project_name,
      });
      setAnalysis(updated);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unexpected error while re-analyzing with client response.");
      }
    } finally {
      setIsUpdatingAnswer(false);
    }
  };

  const handleRefreshQuestions = async () => {
    if (!analysis) return;
    setIsRefreshingQuestions(true);
    setErrorMessage(null);

    try {
      const result = await regenerateQuestions({
        project_request: analysis.original_request,
        client_response: analysis.client_response,
        missing_information: analysis.missing_information.map((m) => m.title),
        unclear_requirements: analysis.unclear_requirements.map((u) => u.title),
        conflicts: analysis.conflicts.map((c) => c.title),
      });
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              clarification_questions: result.questions,
            }
          : prev
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to regenerate clarification questions.");
      }
    } finally {
      setIsRefreshingQuestions(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-24 sm:px-6 lg:px-8">
      {/* Workspace Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {analysis ? analysis.project_name : "Project Scope Analyzer"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Paste a client request to extract quote-verified requirements, identify scope risks,
            and build an editable brief.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!analysis && (
            <button
              type="button"
              onClick={() => setShowPreAnalysisVoice((prev) => !prev)}
              className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              {showPreAnalysisVoice ? "Hide Voice Discovery" : "Voice Discovery Agent"}
            </button>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600 shadow-card">
            <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>Ephemeral session · No project storage</span>
          </div>
        </div>
      </div>

      {!analysis && showPreAnalysisVoice && (
        <div className="mb-8">
          <VoiceAgentsPanel
            analysis={null}
            onApplyCapturedNotes={(notesText) => {
              setProjectRequest((prev) =>
                prev.trim() ? `${prev.trim()}\n\n${notesText}` : notesText
              );
              setInputCollapsed(false);
            }}
          />
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Analysis Error</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-800">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Project Request Input Card */}
      <section className="mb-8 rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">Client Request Input</span>
            {analysis && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3 w-3" /> Analyzed
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  handleLoadPreset(preset.id);
                  setInputCollapsed(false);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  activePresetId === preset.id
                    ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {preset.label}
              </button>
            ))}

            {analysis && (
              <button
                type="button"
                onClick={() => setInputCollapsed((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {inputCollapsed ? (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Edit Request</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Hide Input</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {!inputCollapsed && (
          <form onSubmit={handleAnalyze} className="p-5 space-y-4">
            <div>
              <label
                htmlFor="project-name-input"
                className="block text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Project Name <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="project-name-input"
                type="text"
                maxLength={120}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Acme Consulting Client Portal"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="project-request-textarea"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-700"
                >
                  Client Project Request
                </label>
                <span
                  className={`font-mono text-xs ${
                    charCount > MAX_CHARS ? "text-rose-600 font-semibold" : "text-slate-500"
                  }`}
                >
                  {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
                </span>
              </div>

              <textarea
                id="project-request-textarea"
                rows={7}
                maxLength={MAX_CHARS}
                value={projectRequest}
                onChange={(e) => setProjectRequest(e.target.value)}
                placeholder="Paste the client's email, Slack message, or project inquiry here..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Minimum {MIN_CHARS} characters. Processed via Groq Llama AI without storing your
                  project text.
                </p>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={isAnalyzing || (!projectRequest && !projectName && !analysis)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Eraser className="h-4 w-4" />
                    <span>Clear</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isAnalyzing || trimmedLength < MIN_CHARS}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing Request...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Analyze Project Request</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Loading Skeleton */}
      {isAnalyzing && !analysis && (
        <div className="rounded-2xl border border-indigo-100 bg-white p-10 text-center shadow-card">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-600" />
          <h2 className="mt-4 text-base font-bold text-slate-900">
            Extracting &amp; Verifying Requirements...
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Running Groq Llama extraction, verbatim quote verification, risk scoring, and
            readiness evaluation.
          </p>
        </div>
      )}

      {/* Full Analysis Dashboard */}
      {analysis && (
        <AnalysisDashboard
          analysis={analysis}
          suggestedFollowUp={activePreset?.suggestedFollowUp}
          isUpdatingAnswer={isUpdatingAnswer}
          isRefreshingQuestions={isRefreshingQuestions}
          onSubmitAnswer={handleSubmitAnswer}
          onRefreshQuestions={handleRefreshQuestions}
          onOpenChat={() => setChatOpen(true)}
        />
      )}

      <ScopeChatbotDrawer
        analysis={analysis}
        open={chatOpen}
        onOpenChange={setChatOpen}
      />
    </main>
  );
}

export default function AnalyzePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl flex-1 px-4 py-12 text-sm text-slate-500">
            Loading ScopeWise AI workspace...
          </div>
        }
      >
        <AnalyzerWorkspaceContent />
      </Suspense>
      <Footer />
    </div>
  );
}
