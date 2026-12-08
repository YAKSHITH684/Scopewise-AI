import { JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata = {
  title: "ScopeWise AI — Evidence-Based Project Scope & Requirement Analyzer",
  description:
    "Convert vague client requests into verified requirements, risk & readiness assessments, prioritized clarification questions, and editable project briefs.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={jetbrainsMono.variable}>
      <body className="font-sans min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
