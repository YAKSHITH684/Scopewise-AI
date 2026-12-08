"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Edit3,
  Loader2,
  MessageSquare,
  Quote,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { sendChatMessage } from "@/lib/advancedApi";

const STARTER_WITH_ANALYSIS = [
  "Which requirements are truly confirmed vs. risky?",
  "What are the biggest gaps blocking development?",
  "Draft a concise client reply to clarify missing items.",
];

const STARTER_WITHOUT_ANALYSIS = [
  "What details should I collect before quoting a fixed-price project?",
  "How do I spot vague wording that leads to scope creep?",
];

export function ScopeChatbotDrawer({ analysis, open, onOpenChange }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const submitPrompt = async (promptText) => {
    const cleaned = promptText.trim();
    if (cleaned.length < 2 || isSending) {
      if (cleaned.length < 2) {
        setError("Please enter at least 2 characters.");
      }
      return;
    }

    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      content: cleaned,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setError(null);
    setIsSending(true);

    try {
      const res = await sendChatMessage({
        message: cleaned,
        history: messages.map((m) => ({ role: m.role, content: m.content })),
        analysis,
      });

      const botMsg = {
        id: `bot-${Date.now()}`,
        role: "assistant",
        content: res.reply,
        cited_quotes: res.cited_quotes,
        suggested_followups: res.suggested_followups,
        grounding_note: res.grounding_note,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to reach ScopeWise AI chat."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitPrompt(input);
  };

  const handleCopy = async (msg) => {
    await navigator.clipboard.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1800);
  };

  const starters = analysis ? STARTER_WITH_ANALYSIS : STARTER_WITHOUT_ANALYSIS;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open ScopeWise AI Chatbot"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-elevated transition hover:scale-105 hover:from-indigo-700 hover:to-violet-700"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Ask ScopeWise AI</span>
          {analysis && (
            <span className="h-2 w-2 rounded-full bg-emerald-300" title="Active project loaded" />
          )}
        </button>
      )}

      {open && (
        <aside
          aria-label="ScopeWise AI Scope Chatbot"
          className="fixed bottom-4 right-4 z-50 flex h-[min(640px,calc(100vh-2rem))] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold">ScopeWise AI Assistant</h2>
                <p className="truncate text-[11px] text-indigo-100">
                  {analysis
                    ? `Grounded in: ${analysis.project_name}`
                    : "General scoping mode · Ephemeral"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  aria-label="Clear chat history"
                  className="rounded-lg p-1.5 text-indigo-100 hover:bg-white/15 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close ScopeWise AI Chatbot"
                className="rounded-lg p-1.5 text-indigo-100 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-xl border border-indigo-200/70 bg-white p-3.5 text-xs text-slate-600 shadow-card">
                  <div className="flex items-center gap-1.5 font-semibold text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Evidence-Grounded Scope Chat</span>
                  </div>
                  <p className="mt-1 leading-relaxed">
                    {analysis
                      ? "Ask about confirmed requirements, vague phrasing, risk blockers, estimates, or ask me to draft a client message. Cited quotes are verified against your text."
                      : "Analyze a client request first for project-specific answers, or ask general scoping questions right now."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Quick Prompts
                  </p>
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitPrompt(prompt)}
                      className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const isEditing = editingId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-white text-slate-800 shadow-card"
                    }`}
                  >
                    {isEditing ? (
                      <textarea
                        rows={5}
                        value={msg.content}
                        onChange={(e) =>
                          setMessages((prev) =>
                            prev.map((m) =>
                              m.id === msg.id ? { ...m, content: e.target.value } : m
                            )
                          )
                        }
                        className="w-full min-w-[260px] rounded-lg border border-indigo-300 bg-slate-50 p-2 text-xs text-slate-900"
                      />
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}

                    {!isUser && msg.cited_quotes && msg.cited_quotes.length > 0 && (
                      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                        <span className="block text-[10px] font-bold uppercase text-emerald-700">
                          Verified Quotes Cited
                        </span>
                        {msg.cited_quotes.map((q, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-1 rounded-lg bg-emerald-50/70 px-2 py-1 font-mono text-[11px] text-emerald-950"
                          >
                            <Quote className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                            <span>&ldquo;{q}&rdquo;</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isUser && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
                        <span className="truncate max-w-[210px]">{msg.grounding_note}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(isEditing ? null : msg.id)}
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>{isEditing ? "Done" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg)}
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {!isUser && msg.suggested_followups && msg.suggested_followups.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.suggested_followups.map((fup) => (
                        <button
                          key={fup}
                          type="button"
                          onClick={() => submitPrompt(fup)}
                          className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                          {fup}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 w-fit">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                <span>Thinking with ScopeWise AI...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3 space-y-2">
            {error && (
              <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                {error}
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submitPrompt(input);
                  }
                }}
                maxLength={2000}
                placeholder="Ask about requirements, risks, timeline, or client replies..."
                className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={isSending || input.trim().length < 2}
                aria-label="Send chat message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  );
}
