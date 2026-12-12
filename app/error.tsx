"use client";

import { useEffect } from "react";
import Link from "next/link";
import AeroBrandWordmark from "./components/AeroBrandWordmark";
import {
  AlertTriangle,
  HelpCircle,
  Home,
  PlaneTakeoff,
  RotateCcw,
} from "lucide-react";

export default function AppError({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("AERO route error:", error);
  }, [error]);

  const handleRetry = () => {
    if (typeof unstable_retry === "function") {
      unstable_retry();
    } else if (typeof reset === "function") {
      reset();
    } else if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FDFDFD] dark:bg-zinc-950 text-zinc-900 dark:text-white flex flex-col justify-between relative selection:bg-emerald-500/30">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[min(760px,100vw)] h-[340px] rounded-full bg-amber-500/[0.1] dark:bg-amber-500/[0.12] blur-[120px]" />
      </div>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <div className="h-9 w-9 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
          </div>
          <AeroBrandWordmark className="h-[18px] w-auto text-zinc-900 dark:text-white" />
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-xl rounded-[2rem] border border-zinc-200/90 dark:border-white/10 bg-white/85 dark:bg-zinc-900/70 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.08)] dark:shadow-[0_24px_90px_rgba(0,0,0,0.6)] overflow-hidden">
          <div className="px-6 sm:px-8 py-4 border-b border-dashed border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-zinc-50/80 dark:bg-white/[0.02]">
            <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              Temporary Interruption
            </div>
            {error?.digest && (
              <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                REF: {error.digest}
              </span>
            )}
          </div>

          <div className="px-6 sm:px-8 py-10 text-center space-y-6">
            <div className="h-16 w-16 rounded-2xl bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center mx-auto shadow-sm">
              <AlertTriangle className="h-8 w-8" />
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                We hit unexpected turbulence.
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-md mx-auto">
                This screen ran into a hiccup while loading. Your trips and vault documents are safe — try reloading this view or returning to your Dashboard.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider shadow-[0_10px_24px_rgba(16,185,129,0.3)] transition-all active:scale-95"
              >
                <RotateCcw className="h-4 w-4" /> Try Again
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white text-xs font-bold uppercase tracking-wider transition-all active:scale-95"
              >
                <Home className="h-4 w-4" /> Dashboard
              </Link>
              <Link
                href="/about#support"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white text-xs font-bold transition-colors"
              >
                <HelpCircle className="h-4 w-4" /> Report
              </Link>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 text-center px-4 pb-6 pt-2">
        <p className="text-[11px] font-semibold text-zinc-500">
          WanderHub AERO • Adaptive Travel OS
        </p>
      </footer>
    </div>
  );
}

