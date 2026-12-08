"use client";

import { useState } from "react";
import { Check, Copy, History, Loader2, Plus, Trash2 } from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { trackRequirementChanges } from "@/lib/advancedApi";

const CHANGE_BADGE = {
  ADDED: "bg-emerald-100 text-emerald-800",
  REMOVED: "bg-rose-100 text-rose-800",
  MODIFIED: "bg-amber-100 text-amber-900",
};

export function ChangeTrackerModule({ analysis, result, onResultChange }) {
  const [versions, setVersions] = useState(() => {
    const initial = [
      { version_label: "v1.0 - Initial Request", content: analysis.original_request },
    ];
    if (analysis.client_response) {
      initial.push({
        version_label: "v2.0 - Client Follow-up",
        content: `${analysis.original_request}\n\n${analysis.client_response}`,
      });
    } else {
      initial.push({
        version_label: "v2.0 - Revised Scope",
        content: `${analysis.original_request}\n\nRevision: Add role-based permissions and CSV export; target launch moved to next quarter.`,
      });
    }
    return initial;
  });

  const [changelogDraft, setChangelogDraft] = useState(result?.changelog_markdown ?? "");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  const addVersion = () => {
    if (versions.length >= 6) return;
    setVersions((prev) => [
      ...prev,
      {
        version_label: `v${prev.length + 1}.0 - Revision`,
        content: prev[prev.length - 1]?.content ?? "",
      },
    ]);
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    if (versions.length < 2) {
      setError("Provide at least 2 requirement versions to compare.");
      return;
    }
    if (versions.some((v) => v.content.trim().length < 20 || !v.version_label.trim())) {
      setError("Every version must have a label and at least 20 characters of text.");
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await trackRequirementChanges({
        project_name: analysis.project_name,
        versions: versions.map((v) => ({
          version_label: v.version_label.trim(),
          content: v.content.trim(),
        })),
      });
      onResultChange(data);
      setChangelogDraft(data.changelog_markdown);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to compare requirement versions."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(changelogDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">4. AI Requirement Change Tracker</h3>
              <p className="text-xs text-slate-500">
                Compare 2–6 requirement versions to track verified added, removed, and modified scope.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addVersion}
            disabled={versions.length >= 6}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Version ({versions.length}/6)</span>
          </button>
        </div>

        <form onSubmit={handleCompare} className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {versions.map((ver, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={ver.version_label}
                    onChange={(e) =>
                      setVersions((prev) =>
                        prev.map((v, i) =>
                          i === idx ? { ...v, version_label: e.target.value } : v
                        )
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900"
                  />
                  {versions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setVersions((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={ver.content}
                  onChange={(e) =>
                    setVersions((prev) =>
                      prev.map((v, i) => (i === idx ? { ...v, content: e.target.value } : v))
                    )
                  }
                  maxLength={15000}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-800"
                />
              </div>
            ))}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{isLoading ? "Comparing Versions..." : "Compare Requirement Versions"}</span>
            </button>
          </div>
        </form>
      </section>

      {result && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <span className="text-[11px] font-semibold text-emerald-800">Added</span>
              <p className="font-mono text-xl font-bold text-emerald-950">{result.total_added}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <span className="text-[11px] font-semibold text-amber-800">Modified</span>
              <p className="font-mono text-xl font-bold text-amber-950">{result.total_modified}</p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
              <span className="text-[11px] font-semibold text-rose-800">Removed</span>
              <p className="font-mono text-xl font-bold text-rose-950">{result.total_removed}</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {result.changes.map((chg) => (
              <div
                key={chg.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        CHANGE_BADGE[chg.change_type] ?? "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {chg.change_type}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{chg.title}</span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {chg.from_version} &rarr; {chg.to_version}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{chg.description}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {chg.previous_quote && (
                    <div className="rounded-lg border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-700">
                      <strong className="block text-[10px] uppercase text-slate-500">
                        Previous Quote
                      </strong>
                      &ldquo;{chg.previous_quote}&rdquo;
                    </div>
                  )}
                  {chg.updated_quote && (
                    <div className="rounded-lg border border-indigo-200 bg-white p-2 font-mono text-[11px] text-indigo-950">
                      <strong className="block text-[10px] uppercase text-indigo-700">
                        Updated Quote
                      </strong>
                      &ldquo;{chg.updated_quote}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="changelog-editor"
                className="text-xs font-bold uppercase tracking-wide text-slate-700"
              >
                Editable Change Log (Markdown)
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy Changelog"}</span>
              </button>
            </div>
            <textarea
              id="changelog-editor"
              rows={6}
              value={changelogDraft}
              onChange={(e) => setChangelogDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs text-slate-800"
            />
          </div>
        </section>
      )}
    </div>
  );
}
