import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Gauge,
  HelpCircle,
  MessageSquareMore,
  Quote,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

const FEATURES = [
  {
    icon: Quote,
    title: "Verbatim Quote Verification",
    description:
      "Every confirmed or unclear requirement is cross-checked character-by-character against the original client text. Unsupported AI claims are automatically rejected.",
  },
  {
    icon: ShieldAlert,
    title: "Explainable Scope Risk Score",
    description:
      "Detects vague words ('modern', 'simple', 'ASAP'), missing deliverables, undefined deadlines, unclear ownership, and conflicting statements with clear explanations.",
  },
  {
    icon: Gauge,
    title: "Development Readiness Engine",
    description:
      "Evaluates whether engineering can safely start using a transparent 100-point rubric, surfacing critical blockers and concrete next actions.",
  },
  {
    icon: RefreshCw,
    title: "Client Answer Loop & Brief",
    description:
      "Generate prioritized MUST ASK / SHOULD ASK questions, paste the client's reply, and update your editable project brief while preserving source attribution.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Paste Client Request",
    body: "Drop in an unstructured email, chat thread, or RFP snippet—no persistent project storage required.",
  },
  {
    step: "02",
    title: "Verify Facts vs. Gaps",
    body: "ScopeWise AI classifies requirements as Confirmed, Unclear, or Missing and highlights exact supporting quotes.",
  },
  {
    step: "03",
    title: "Review Risk & Questions",
    body: "Inspect explainable risk factors, readiness blockers, and copy prioritized clarification questions for your client.",
  },
  {
    step: "04",
    title: "Confirm & Export Brief",
    body: "Paste client replies back into the answer loop, edit the structured brief, and copy clean Markdown.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(99,102,241,0.10),_transparent_45%),radial-gradient(circle_at_top_left,_rgba(124,58,237,0.08),_transparent_40%)]" />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
                <ShieldCheck className="h-4 w-4" />
                <span>Evidence-Based Scope &amp; Requirement Analysis</span>
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Turn Vague Requests Into{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                  Clear Project Briefs.
                </span>
              </h1>

              <p className="mt-6 text-base leading-relaxed text-slate-600 sm:text-lg">
                Stop guessing what clients meant in messy emails and chats. ScopeWise AI separates
                confirmed facts from vague phrasing and missing details—with verbatim quote
                verification, explainable readiness scoring, and an editable project brief.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/analyze"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-elevated transition hover:from-indigo-700 hover:to-violet-700"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Project Request</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#example-analysis"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <span>View Example Output</span>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  No fabricated assumptions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  100% quote-verified extractions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Ephemeral scope analysis
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Overview */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Built for Freelancers &amp; Product Teams
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Every requirement backed by evidence—or flagged as a gap.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Never mistake AI guesses for confirmed client commitments. ScopeWise AI enforces
              strict source grounding at every step.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-elevated"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-xs font-bold uppercase tracking-widest text-violet-600">
                Workflow
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                How ScopeWise AI Works
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                >
                  <span className="font-mono text-xs font-bold text-indigo-600">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Example Project Analysis */}
        <section
          id="example-analysis"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Illustrative Example
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                See How a Messy Email Becomes an Actionable Scope Audit
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Sample preview below—click &ldquo;Run Real Analysis&rdquo; to execute the live Groq
                Llama pipeline on this exact request.
              </p>
            </div>
            <Link
              href="/analyze?preset=vague-saas"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              <span>Run Real Analysis on This Example</span>
            </Link>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Input snippet */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-sm font-bold text-slate-900">Pasted Client Request</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  Raw Email
                </span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-700">
                &ldquo;Hi! We need a{" "}
                <mark className="rounded bg-amber-100 px-1 text-amber-950">
                  modern, simple web portal
                </mark>{" "}
                for our consulting clients where they can{" "}
                <mark className="rounded bg-emerald-100 px-1 text-emerald-950">
                  log in, view their project updates, and download monthly PDF reports
                </mark>
                . Please make the UI really clean and intuitive. We also need an{" "}
                <mark className="rounded bg-emerald-100 px-1 text-emerald-950">
                  admin area so our team can upload files
                </mark>{" "}
                <mark className="rounded bg-amber-100 px-1 text-amber-950">quickly</mark>.
                Ideally we launch{" "}
                <mark className="rounded bg-amber-100 px-1 text-amber-950">ASAP</mark>, and our{" "}
                <mark className="rounded bg-amber-100 px-1 text-amber-950">
                  budget is reasonable
                </mark>
                .&rdquo;
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                <div className="rounded-xl bg-orange-50 p-3 border border-orange-200/70">
                  <span className="text-[11px] font-semibold text-orange-800">Scope Risk</span>
                  <p className="mt-0.5 font-mono text-lg font-bold text-orange-950">
                    HIGH (68/100)
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3 border border-rose-200/70">
                  <span className="text-[11px] font-semibold text-rose-800">Dev Readiness</span>
                  <p className="mt-0.5 font-mono text-lg font-bold text-rose-950">
                    NOT READY (36/100)
                  </p>
                </div>
              </div>
            </div>

            {/* Output preview */}
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <h3 className="text-sm font-bold">Confirmed (Quote-Verified)</h3>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-slate-700">
                  <li className="rounded-lg bg-emerald-50/70 p-2.5 border border-emerald-200/60">
                    <strong>Client Portal Capabilities:</strong> Authentication, project update
                    views, and monthly PDF downloads.
                  </li>
                  <li className="rounded-lg bg-emerald-50/70 p-2.5 border border-emerald-200/60">
                    <strong>Admin File Upload:</strong> Internal admin area for uploading client
                    files.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center gap-2 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                  <h3 className="text-sm font-bold">Unclear &amp; Vague Phrases</h3>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-slate-700">
                  <li className="rounded-lg bg-amber-50/70 p-2.5 border border-amber-200/60">
                    &ldquo;launch ASAP&rdquo; — No target calendar date or launch milestone given.
                  </li>
                  <li className="rounded-lg bg-amber-50/70 p-2.5 border border-amber-200/60">
                    &ldquo;modern, simple&rdquo; / &ldquo;budget is reasonable&rdquo; — Subjective
                    criteria.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center gap-2 text-rose-700">
                  <HelpCircle className="h-4 w-4" />
                  <h3 className="text-sm font-bold">Missing Information</h3>
                </div>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                  <li>• Authentication method (email/password vs. SSO)</li>
                  <li>• Hosting, domain &amp; storage ownership</li>
                  <li>• Acceptance criteria for sign-off</li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center gap-2 text-indigo-700">
                  <MessageSquareMore className="h-4 w-4" />
                  <h3 className="text-sm font-bold">Brief &amp; MUST ASK Questions</h3>
                </div>
                <p className="mt-2.5 text-xs text-slate-600">
                  Unresolved brief fields such as <strong>Deadlines</strong> and{" "}
                  <strong>Acceptance Criteria</strong> are automatically marked{" "}
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                    To be confirmed
                  </span>
                  , paired with copy-ready client questions.
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                  <FileCheck2 className="h-4 w-4" />
                  <span>Editable Markdown brief ready to share</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
