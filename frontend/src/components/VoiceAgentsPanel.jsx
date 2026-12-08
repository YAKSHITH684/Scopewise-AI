"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  Play,
  Quote,
  Send,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ApiClientError } from "@/lib/api";
import { sendVoiceAgentTurn, transcribeVoiceAudio } from "@/lib/advancedApi";

const PERSONAS = [
  {
    id: "scope_briefer",
    name: "Scope Review & Risk Briefer",
    description: "Delivers spoken briefings on confirmed facts, vague phrases, and readiness blockers.",
    starterPrompt:
      "Give me a spoken briefing on what is confirmed, what is risky, and what is blocking kickoff.",
  },
  {
    id: "discovery_interviewer",
    name: "Discovery Call Interviewer",
    description: "Asks focused questions aloud to capture missing deliverables, dates, and acceptance criteria.",
    starterPrompt:
      "Start a discovery interview to help capture missing project requirements and deadlines.",
  },
  {
    id: "negotiation_coach",
    name: "Negotiation Coach",
    description: "Helps rehearse scope-creep boundaries, timeline trade-offs, and budget alignment aloud.",
    starterPrompt:
      "Help me rehearse pushing back professionally on vague timelines and extra scope.",
  },
];

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

export function VoiceAgentsPanel({ analysis, onApplyCapturedNotes }) {
  const [persona, setPersona] = useState(analysis ? "scope_briefer" : "discovery_interviewer");
  const [turns, setTurns] = useState([]);
  const [manualTranscript, setManualTranscript] = useState("");
  const [capturedNotes, setCapturedNotes] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isResponding, setIsResponding] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [appliedNotes, setAppliedNotes] = useState(false);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const speakText = (text) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const runVoiceTurn = async (transcriptText) => {
    const cleaned = transcriptText.trim();
    if (cleaned.length < 2) {
      setError("Please speak or enter at least 2 characters.");
      return;
    }

    const userTurn = {
      id: `v-user-${Date.now()}`,
      role: "user",
      text: cleaned,
    };
    setTurns((prev) => [...prev, userTurn]);
    setManualTranscript("");
    setError(null);
    setIsResponding(true);

    try {
      const res = await sendVoiceAgentTurn({
        persona,
        transcript: cleaned,
        history: turns.map((t) => ({ role: t.role, content: t.text })),
        analysis,
        speech_style: "concise",
      });

      const agentTurn = {
        id: `v-bot-${Date.now()}`,
        role: "assistant",
        text: res.spoken_reply,
        display_summary: res.display_summary,
        cited_quotes: res.cited_quotes,
        captured_scope_notes: res.captured_scope_notes,
        next_voice_prompts: res.next_voice_prompts,
        persona: res.persona,
      };
      setTurns((prev) => [...prev, agentTurn]);

      if (res.captured_scope_notes.length > 0) {
        const additions = res.captured_scope_notes.join("\n");
        setCapturedNotes((prev) => (prev.trim() ? `${prev.trim()}\n${additions}` : additions));
      }

      if (autoSpeak) {
        speakText(res.spoken_reply);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Voice agent failed to respond.");
    } finally {
      setIsResponding(false);
    }
  };

  const startRecording = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Microphone recording is not supported in this browser. You can type or use quick voice prompts below."
      );
      return;
    }
    stopSpeaking();
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        if (blob.size < 64) {
          setError("Recording was too short. Please try speaking again.");
          return;
        }
        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const trans = await transcribeVoiceAudio({
            audio_base64: base64,
            filename: "voice-note.webm",
            mime_type: blob.type || "audio/webm",
          });
          await runVoiceTurn(trans.transcript);
        } catch (err) {
          setError(err instanceof ApiClientError ? err.message : "Voice transcription failed.");
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError(
        "Microphone permission denied or unavailable. Type your message or use quick voice prompts below."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const activePersona = PERSONAS.find((p) => p.id === persona) ?? PERSONAS[0];

  const handleCopyTurn = async (turn) => {
    await navigator.clipboard.writeText(turn.text);
    setCopiedId(turn.id);
    setTimeout(() => setCopiedId((cur) => (cur === turn.id ? null : cur)), 1800);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <AudioLines className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">ScopeWise AI Voice Agents</h3>
              <p className="text-xs text-slate-500">
                Speak via Groq Whisper + talk with specialized scoping agents with audio playback.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                autoSpeak
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{autoSpeak ? "Auto-Speak On" : "Muted"}</span>
            </button>

            <select
              aria-label="Speech playback speed"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value={0.9}>0.9x Speed</option>
              <option value={1}>1.0x Speed</option>
              <option value={1.15}>1.15x Speed</option>
            </select>

            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Square className="h-3 w-3" />
                <span>Stop Audio</span>
              </button>
            )}
          </div>
        </div>

        {/* Persona Cards */}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {PERSONAS.map((item) => {
            const selected = persona === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPersona(item.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  selected
                    ? "border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-200"
                    : "border-slate-200 bg-slate-50/50 hover:bg-white"
                }`}
              >
                <p className="text-xs font-bold text-slate-900">{item.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Mic + Starter Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/70 p-3.5">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={isTranscribing || isResponding}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
            >
              <Mic className="h-4 w-4" />
              <span>Start Speaking (Mic)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm animate-pulse"
            >
              <MicOff className="h-4 w-4" />
              <span>Stop &amp; Send Voice</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => runVoiceTurn(activePersona.starterPrompt)}
            disabled={isRecording || isTranscribing || isResponding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Run {activePersona.name}</span>
          </button>

          {(isTranscribing || isResponding) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {isTranscribing
                  ? "Transcribing with Groq Whisper..."
                  : "Generating spoken response..."}
              </span>
            </span>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        {/* Conversation Transcript */}
        {turns.length > 0 && (
          <div className="mt-4 space-y-3 max-h-96 overflow-y-auto pr-1">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  turn.role === "user"
                    ? "border-indigo-200 bg-indigo-50/50 text-slate-900"
                    : "border-slate-200 bg-slate-50/70 text-slate-800"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                    {turn.role === "user"
                      ? "You (Spoken / Prompt)"
                      : `Voice Agent · ${turn.persona ?? persona}`}
                  </span>
                  {turn.role === "assistant" && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakText(turn.text)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Volume2 className="h-3 w-3" /> Speak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyTurn(turn)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {copiedId === turn.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedId === turn.id ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  rows={turn.role === "user" ? 2 : 3}
                  value={turn.text}
                  onChange={(e) =>
                    setTurns((prev) =>
                      prev.map((t) => (t.id === turn.id ? { ...t, text: e.target.value } : t))
                    )
                  }
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs leading-relaxed text-slate-800"
                />

                {turn.cited_quotes && turn.cited_quotes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {turn.cited_quotes.map((q, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-900 border border-emerald-200"
                      >
                        <Quote className="h-3 w-3 text-emerald-600" />
                        &ldquo;{q}&rdquo;
                      </span>
                    ))}
                  </div>
                )}

                {turn.next_voice_prompts && turn.next_voice_prompts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {turn.next_voice_prompts.map((np) => (
                      <button
                        key={np}
                        type="button"
                        onClick={() => runVoiceTurn(np)}
                        className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
                      >
                        {np}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Typed fallback input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runVoiceTurn(manualTranscript);
          }}
          className="mt-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={manualTranscript}
            onChange={(e) => setManualTranscript(e.target.value)}
            placeholder="Or type what you'd say to the voice agent..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            disabled={isResponding || manualTranscript.trim().length < 2}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send</span>
          </button>
        </form>
      </section>

      {(capturedNotes.trim() || onApplyCapturedNotes) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Captured Voice Scope Notes (Editable)
              </h4>
              <p className="text-xs text-slate-500">
                Edit captured notes and send them straight into ScopeWise AI analysis.
              </p>
            </div>
            {onApplyCapturedNotes && (
              <button
                type="button"
                disabled={!capturedNotes.trim()}
                onClick={() => {
                  onApplyCapturedNotes(capturedNotes.trim());
                  setAppliedNotes(true);
                  setTimeout(() => setAppliedNotes(false), 2000);
                }}
                className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {appliedNotes
                  ? "Applied!"
                  : analysis
                  ? "Append to Client Request"
                  : "Send to Analyzer Input"}
              </button>
            )}
          </div>
          <textarea
            rows={4}
            value={capturedNotes}
            onChange={(e) => setCapturedNotes(e.target.value)}
            placeholder="Requirements or clarifications captured during voice sessions will appear here..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800"
          />
        </section>
      )}
    </div>
  );
}
