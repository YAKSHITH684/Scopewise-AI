"use client";

import { useState } from "react";
import { Loader2, MessageSquarePlus, Sparkles } from "lucide-react";

export function ClientAnswerLoop({
  existingResponse,
  suggestedFollowUp,
  isSubmitting,
  onSubmitAnswer,
}) {
  const [responseText, setResponseText] = useState(existingResponse ?? "");
  const [validationMsg, setValidationMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = responseText.trim();
    if (trimmed.length < 20) {
      setValidationMsg("Please enter at least 20 characters of client follow-up details.");
      return;
    }
    setValidationMsg(null);
    await onSubmitAnswer(trimmed);
  };

  return (
    <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/50 via-white to-violet-50/50 p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <MessageSquarePlus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Client Answer Loop</h3>
            <p className="text-xs text-slate-600">
              Paste the client&apos;s replies to your clarification questions to re-score readiness
              and update the brief while preserving statement sources.
            </p>
          </div>
        </div>

        {suggestedFollowUp && (
          <button
            type="button"
            onClick={() => setResponseText(suggestedFollowUp)}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Load Sample Client Reply</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <textarea
          rows={4}
          value={responseText}
          onChange={(e) => setResponseText(e.target.value)}
          maxLength={15000}
          placeholder="Paste the client's follow-up email or chat answers here..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />

        {validationMsg && (
          <p className="text-xs font-medium text-rose-600">{validationMsg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {responseText.length.toLocaleString()} / 15,000 characters
          </span>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Re-Analyzing Scope...</span>
              </>
            ) : (
              <span>Re-Analyze with Client Response</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
