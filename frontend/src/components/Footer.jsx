import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="font-bold text-slate-900">ScopeWise AI</span>
            </div>
            <p className="max-w-xl text-xs leading-relaxed text-slate-500">
              No persistent storage of your pasted client requests. Submitted text is sent securely
              through the backend to Groq&apos;s Llama API for analysis and is subject to the
              external AI provider&apos;s service policies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm text-slate-600">
            <Link href="/" className="hover:text-indigo-600 transition">
              Home
            </Link>
            <Link href="/analyze" className="hover:text-indigo-600 transition">
              Analyzer Workspace
            </Link>
            <Link href="/#how-it-works" className="hover:text-indigo-600 transition">
              How It Works
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
