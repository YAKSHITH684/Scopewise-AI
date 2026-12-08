"use client";

import { useEffect, useRef } from "react";
import { FileText, MessageSquareReply, ShieldCheck } from "lucide-react";

/**
 * Splits `text` into contiguous non-overlapping segments for safe React rendering.
 * If spans overlap, an active span takes precedence, otherwise the earlier span wins.
 */
export function buildTextSegments(text, spans, activeRequirementId) {
  if (!text) return [];
  const validSpans = spans
    .filter((s) => s.start_index >= 0 && s.end_index <= text.length && s.start_index < s.end_index)
    .sort((a, b) => {
      const aActive = a.requirement_id === activeRequirementId ? 0 : 1;
      const bActive = b.requirement_id === activeRequirementId ? 0 : 1;
      if (a.start_index !== b.start_index) return a.start_index - b.start_index;
      if (aActive !== bActive) return aActive - bActive;
      return b.end_index - a.end_index;
    });

  const segments = [];
  let cursor = 0;

  for (const span of validSpans) {
    if (span.start_index < cursor) {
      if (span.end_index <= cursor) continue;
      const clippedStart = cursor;
      segments.push({
        text: text.slice(clippedStart, span.end_index),
        span,
      });
      cursor = span.end_index;
      continue;
    }

    if (span.start_index > cursor) {
      segments.push({
        text: text.slice(cursor, span.start_index),
        span: null,
      });
    }

    segments.push({
      text: text.slice(span.start_index, span.end_index),
      span,
    });
    cursor = span.end_index;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      span: null,
    });
  }

  return segments;
}

function getHighlightClasses(label, isActive) {
  const ring = isActive ? "ring-2 ring-indigo-600 ring-offset-1 shadow-sm" : "";
  if (label === "CONFIRMED") {
    return `bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500 hover:bg-emerald-200/80 ${ring}`;
  }
  if (label === "UNCLEAR") {
    return `bg-amber-100/90 text-amber-950 border-b-2 border-amber-500 hover:bg-amber-200/80 ${ring}`;
  }
  return `bg-rose-100/90 text-rose-950 border-b-2 border-rose-500 hover:bg-rose-200/80 ${ring}`;
}

function SourceBlock({
  title,
  icon,
  sourceKey,
  text,
  highlights,
  activeRequirementId,
  onSelectHighlight,
}) {
  const containerRef = useRef(null);
  const relevantHighlights = highlights.filter((h) => h.source === sourceKey);
  const segments = buildTextSegments(text, relevantHighlights, activeRequirementId);

  useEffect(() => {
    if (!activeRequirementId || !containerRef.current) return;
    const target = containerRef.current.querySelector(
      `[data-req-id="${CSS.escape(activeRequirementId)}"]`
    );
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeRequirementId]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        </div>
        <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
          {relevantHighlights.length} highlighted phrase{relevantHighlights.length === 1 ? "" : "s"}
        </span>
      </div>

      <div
        ref={containerRef}
        className="max-h-[420px] overflow-y-auto p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap"
      >
        {segments.map((seg, idx) =>
          seg.span ? (
            <button
              key={`${seg.span.id}-${idx}`}
              type="button"
              data-req-id={seg.span.requirement_id}
              onClick={() => onSelectHighlight(seg.span.requirement_id)}
              title={`${seg.span.label}: ${seg.span.title}`}
              className={`inline rounded px-1 py-0.5 text-left font-medium transition cursor-pointer ${getHighlightClasses(
                seg.span.label,
                seg.span.requirement_id === activeRequirementId
              )}`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={`plain-${idx}`}>{seg.text}</span>
          )
        )}
      </div>
    </div>
  );
}

export function SourceEvidencePanel({
  originalRequest,
  clientResponse,
  highlights,
  activeRequirementId,
  onSelectHighlight,
}) {
  return (
    <div className="space-y-4 lg:sticky lg:top-20">
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-violet-50/60 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Verified Source Evidence
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Click any highlighted phrase below—or click a requirement card on the right—to
              trace claims back to the client&apos;s exact wording.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-900">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Confirmed
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Unclear / Vague
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-rose-900">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Conflict
              </span>
            </div>
          </div>
        </div>
      </div>

      <SourceBlock
        title="Original Client Request"
        icon={<FileText className="h-4 w-4 text-indigo-600" />}
        sourceKey="original_request"
        text={originalRequest}
        highlights={highlights}
        activeRequirementId={activeRequirementId}
        onSelectHighlight={onSelectHighlight}
      />

      {clientResponse && (
        <SourceBlock
          title="Client Clarification Response"
          icon={<MessageSquareReply className="h-4 w-4 text-violet-600" />}
          sourceKey="client_response"
          text={clientResponse}
          highlights={highlights}
          activeRequirementId={activeRequirementId}
          onSelectHighlight={onSelectHighlight}
        />
      )}
    </div>
  );
}
