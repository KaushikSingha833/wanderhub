"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Sidebar from "../components/Sidebar";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import LoadingWidget from "../components/LoadingWidget";
import TopBarUserPill from "../components/TopBarUserPill";
import { useTravelerAuth } from "../lib/useTravelerAuth";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FolderLock,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  PlaneTakeoff,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";

const ISSUE_CATEGORIES = [
  "Bug / Something isn't working",
  "Hotel Booking or Partner Issue",
  "Payment / Expense Splitting",
  "Personal Vault or Document Upload",
  "Account / Sign-In Help",
  "Feedback or Feature Suggestion",
];

export default function AboutPage() {
  const { user, isAuthLoading } = useTravelerAuth({ redirectIfPartner: false });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setName((prev) => prev || user.displayName || "");
    setEmail((prev) => prev || user.email || "");
  }, [user]);

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    setSubmitResult(null);
    setIsSending(true);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          subject: subject.trim(),
          message: message.trim(),
          uid: user?.uid || "",
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitResult({
          type: "err",
          text: data.error || "Could not send your message. Please try again.",
        });
        return;
      }

      setSubject("");
      setMessage("");
      setSubmitResult({
        type: "ok",
        text: `Report sent to WanderHub Support (Reference: ${data.ticketId}). We'll reply to ${email.trim()} soon.`,
      });
    } catch {
      setSubmitResult({
        type: "err",
        text: "Network error while sending your report. Please check your connection.",
      });
    } finally {
      setIsSending(false);
    }
  };

  if (isAuthLoading) {
    return <LoadingWidget fullScreen />;
  }

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 font-sans text-zinc-900 dark:text-white overflow-hidden transition-colors duration-300 selection:bg-emerald-500/30">
      <Sidebar
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Top Bar */}
        <header className="h-16 md:h-20 px-4 md:px-10 border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl flex items-center justify-between shrink-0 z-40 sticky top-0">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center shadow-sm">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
            </div>
            <AeroBrandWordmark className="md:hidden h-[16px] w-auto text-zinc-900 dark:text-white" />
            <div className="hidden md:block">
              <h2 className="text-xl font-black tracking-tighter text-zinc-900 dark:text-white">About AERO</h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Adaptive group travel operating system</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <TopBarUserPill />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-2 rounded-xl border border-zinc-200/70 dark:border-white/15 text-zinc-700 dark:text-zinc-200"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto custom-scrollbar relative z-10 pb-28 md:pb-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-10 sm:py-16 space-y-16">
            {/* Hero */}
            <section className="text-center space-y-5 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                <Globe className="h-3.5 w-3.5" /> About WanderHub &amp; AERO
              </div>

              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-zinc-900 dark:text-white leading-[1.08]">
                Travel together, <br className="hidden sm:block" />
                <span className="text-emerald-600 dark:text-emerald-400">
                  without the chaos.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                Planning a trip with friends or family shouldn&apos;t mean hunting through old chats, lost PDFs, and messy spreadsheets. AERO brings every itinerary, stay, conversation, expense split, and travel document into one calm place.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href="#support"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider transition-colors shadow-sm"
                >
                  <HelpCircle className="h-4 w-4" /> Report an Issue
                </a>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-xs font-bold transition-colors"
                >
                  Back to Dashboard
                </Link>
              </div>
            </section>

            {/* Core Benefits */}
            <section className="space-y-6">
              <div className="text-center sm:text-left">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Everything your group needs for a smooth trip
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  Simple tools designed around real group journeys — before departure and on the road.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="h-11 w-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-black">Shared Plans &amp; Group Voting</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Build one shared day-by-day schedule and let everyone vote on hotels and stays without endless back-and-forth polls.
                  </p>
                </div>

                <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="h-11 w-11 rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-black">Dedicated Trip Chat</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Keep trip messages, photos, boarding passes, and PDFs organized by trip instead of burying them in everyday personal chats.
                  </p>
                </div>

                <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="h-11 w-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-black">Clear Expense Splitting</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Log shared bills as you go and see exact, fair settlements at a glance — no awkward money math after the trip ends.
                  </p>
                </div>

                <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 space-y-3 shadow-sm">
                  <div className="h-11 w-11 rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                    <FolderLock className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-black">Permanent Vault &amp; Road Safety</h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Keep passports, IDs, and PDFs safely in your Personal Vault, find nearby stops with Pitstop, and check in with trusted family via Guardian.
                  </p>
                </div>
              </div>
            </section>

            {/* Privacy & Trust Promises */}
            <section className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-900/40 p-6 sm:p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-sm">You Control Your Docs</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      Personal Vault documents stay private until you choose to share them with a trip, and expired trip media is cleaned automatically.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-sm">Consent-First Safety</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      Guardian safety links only share what you explicitly approve and can be revoked immediately in one tap.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Users className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-sm">Built for Every Group</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                      Invite friends via link or email with clear approve/decline controls — zero forced sign-ups or surprise fees.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Report a Problem / Complaint Form */}
            <section
              id="support"
              className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/70 p-6 sm:p-10 shadow-sm space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 dark:border-white/10 pb-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1.5">
                    <Mail className="h-3.5 w-3.5" /> Support &amp; Complaints
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                    Having trouble? Tell WanderHub directly.
                  </h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    Send bugs, booking concerns, or complaints straight to WanderHub&apos;s official support inbox.
                  </p>
                </div>
              </div>

              {submitResult && (
                <div
                  className={`rounded-2xl p-4 text-xs sm:text-sm font-semibold flex items-start gap-2.5 border ${
                    submitResult.type === "ok"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-500"
                  }`}
                >
                  {submitResult.type === "ok" ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  ) : (
                    <HelpCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  )}
                  <span>{submitResult.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmitComplaint} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Your Name
                    </label>
                    <input
                      type="text"
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Your Email (for our reply)
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Issue Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm font-medium focus:outline-none focus:border-emerald-500"
                    >
                      {ISSUE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Subject
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Short summary of the issue"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                    Describe the Problem or Feedback
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Tell us what happened, which screen you were on, or how we can help..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 p-4 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSending}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-zinc-900 dark:bg-white hover:opacity-90 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider transition-opacity disabled:opacity-50"
                  >
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {isSending ? "Sending Report..." : "Send to WanderHub Support"}
                  </button>
                </div>
              </form>
            </section>

            {/* Partner Portal CTA */}
            <section className="rounded-3xl p-8 sm:p-12 border border-emerald-500/20 text-center bg-emerald-50/70 dark:bg-emerald-950/25 space-y-5">
              <div className="h-14 w-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200 dark:border-white/10 shadow-sm">
                <Building2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Manage a Hotel or Property?
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 max-w-xl mx-auto leading-relaxed">
                Join the WanderHub Partner Portal to list rooms, manage availability directly, and connect with group travelers.
              </p>
              <Link
                href="/partner/join"
                className="inline-flex items-center gap-2 bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 px-7 py-3.5 rounded-full font-black text-xs uppercase tracking-wider hover:opacity-90 transition-opacity"
              >
                Partner Portal <ArrowRight className="h-4 w-4" />
              </Link>
            </section>

            {/* Footer */}
            <footer className="text-center pt-6 border-t border-zinc-200 dark:border-white/10">
              <p className="text-zinc-500 font-bold text-xs">
                © {new Date().getFullYear()} WanderHub AERO. All rights reserved.
              </p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
