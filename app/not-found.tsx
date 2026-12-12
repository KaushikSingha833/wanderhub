import type { Metadata } from "next";
import Link from "next/link";
import AeroBrandWordmark from "./components/AeroBrandWordmark";
import ErrorBackButton from "./components/ErrorBackButton";
import {
  Calendar,
  Compass,
  FolderLock,
  HelpCircle,
  Home,
  PlaneTakeoff,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "404 • Route Not Found | AERO",
  description: "The requested AERO route or destination could not be found.",
};

const QUICK_ROUTES = [
  {
    href: "/itineraries",
    title: "Trip Plans",
    desc: "View shared schedules",
    icon: Calendar,
  },
  {
    href: "/vault",
    title: "Personal Vault",
    desc: "Passports, PDFs & passes",
    icon: FolderLock,
  },
  {
    href: "/pitstop",
    title: "Pitstop Finder",
    desc: "Nearby fuel, ATMs & care",
    icon: Compass,
  },
  {
    href: "/about#support",
    title: "Report Issue",
    desc: "Reach WanderHub support",
    icon: HelpCircle,
  },
];

export default function NotFound() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FDFDFD] dark:bg-zinc-950 text-zinc-900 dark:text-white flex flex-col justify-between relative selection:bg-emerald-500/30">
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[min(780px,100vw)] h-[360px] rounded-full bg-emerald-500/[0.12] dark:bg-emerald-500/[0.14] blur-[120px]" />
        <div className="absolute -bottom-32 right-0 w-[420px] h-[320px] rounded-full bg-sky-500/[0.08] dark:bg-teal-500/[0.09] blur-[120px]" />
      </div>

      {/* Top Brand Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-3 group focus:outline-none"
        >
          <div className="h-9 w-9 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
          </div>
          <AeroBrandWordmark className="h-[18px] w-auto text-zinc-900 dark:text-white" />
        </Link>

        <Link
          href="/guardian"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] backdrop-blur-md text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Safety Center
        </Link>
      </header>

      {/* Main Centered Boarding-Pass Style 404 Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-3xl">
          <div className="rounded-[2rem] sm:rounded-[2.5rem] border border-zinc-200/90 dark:border-white/10 bg-white/85 dark:bg-zinc-900/70 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.08)] dark:shadow-[0_24px_90px_rgba(0,0,0,0.6)] overflow-hidden">
            {/* Top Telemetry Strip */}
            <div className="px-6 sm:px-10 py-4 border-b border-dashed border-zinc-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-zinc-50/80 dark:bg-white/[0.02]">
              <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Wayfinding • Error 404
              </div>
              <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                STATUS: DESTINATION_NOT_FOUND
              </span>
            </div>

            {/* Visual Centerpiece + Copy */}
            <div className="px-6 sm:px-10 pt-8 sm:pt-11 pb-8 text-center space-y-6">
              {/* Custom Flight Radar 4-0-4 Graphic */}
              <div
                aria-hidden="true"
                className="relative mx-auto flex items-center justify-center py-2 select-none"
              >
                <div className="relative flex items-center justify-center gap-3 sm:gap-5">
                  <span className="text-7xl sm:text-[7rem] font-black tracking-tighter leading-none text-zinc-900 dark:text-white">
                    4
                  </span>

                  {/* Radar Orb Zero */}
                  <div className="relative h-20 w-20 sm:h-28 sm:w-28 rounded-full border-2 border-emerald-500/35 bg-emerald-500/10 flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.2)]">
                    <div className="absolute inset-2 rounded-full border border-dashed border-emerald-500/40" />
                    <div className="h-11 w-11 sm:h-14 sm:w-14 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-zinc-950 flex items-center justify-center shadow-lg">
                      <PlaneTakeoff className="h-5 w-5 sm:h-6 sm:w-6 -rotate-12" />
                    </div>
                  </div>

                  <span className="text-7xl sm:text-[7rem] font-black tracking-tighter leading-none text-zinc-900 dark:text-white">
                    4
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 max-w-lg mx-auto">
                <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-900 dark:text-white">
                  Looks like you&apos;ve gone off the flight path.
                </h1>
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  The trip, document, or page you requested isn&apos;t at this address. It may have expired, moved, or been typed incorrectly.
                </p>
              </div>

              {/* Primary Recovery Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider shadow-[0_10px_28px_rgba(16,185,129,0.35)] transition-all active:scale-95"
                >
                  <Home className="h-4 w-4" /> Back to Dashboard
                </Link>
                <ErrorBackButton />
              </div>
            </div>

            {/* Perforated Boarding-Pass Divider */}
            <div className="relative flex items-center">
              <div className="h-6 w-3 rounded-r-full bg-[#FDFDFD] dark:bg-zinc-950 border-y border-r border-zinc-200/90 dark:border-white/10 -ml-px" />
              <div className="flex-1 border-t border-dashed border-zinc-200 dark:border-white/10 mx-2" />
              <div className="h-6 w-3 rounded-l-full bg-[#FDFDFD] dark:bg-zinc-950 border-y border-l border-zinc-200/90 dark:border-white/10 -mr-px" />
            </div>

            {/* Quick Reroute Links */}
            <div className="px-6 sm:px-10 py-6 sm:py-7 bg-zinc-50/70 dark:bg-white/[0.02]">
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 mb-3.5 text-center sm:text-left">
                Quick Reroute Destinations
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {QUICK_ROUTES.map((route) => {
                  const Icon = route.icon;
                  return (
                    <Link
                      key={route.href}
                      href={route.href}
                      className="group rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/60 hover:border-emerald-500/45 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 sm:gap-2 transition-all hover:-translate-y-0.5"
                    >
                      <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-zinc-950 transition-colors">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                          {route.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {route.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 text-center px-4 pb-6 pt-2">
        <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-500">
          WanderHub AERO • Need help finding a trip?{" "}
          <Link
            href="/about#support"
            className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
          >
            Contact Support
          </Link>
        </p>
      </footer>
    </div>
  );
}

