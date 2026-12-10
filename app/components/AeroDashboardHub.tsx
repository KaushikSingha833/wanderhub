"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  ArrowRight,
  CloudOff,
  Compass,
  GitBranch,
  LifeBuoy,
  Radio,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
} from "lucide-react";

interface HubTrip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

export default function AeroDashboardHub({
  trips,
  onCreateTrip,
}: {
  trips: HubTrip[];
  onCreateTrip: () => void;
}) {
  const router = useRouter();
  const [selectedTripId, setSelectedTripId] = useState<string>(trips[0]?.id || "");
  const activeTripId = trips.some((t) => t.id === selectedTripId)
    ? selectedTripId
    : trips[0]?.id || "";

  const openTripTool = (tab: string) => {
    if (!activeTripId) {
      onCreateTrip();
      return;
    }
    router.push(`/trips/${activeTripId}?tab=${tab}`);
  };

  const FEATURE_TILES = [
    {
      name: "AERO Now",
      desc: "Live trip dashboard, next stop countdown & Low-Power mode",
      tab: "now",
      icon: Radio,
      accent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      name: "AERO Rescue",
      desc: "Delay recovery with 3 validated plans & group rollback",
      tab: "rescue",
      icon: LifeBuoy,
      accent: "text-rose-500 bg-rose-500/10 border-rose-500/20",
    },
    {
      name: "AERO Reality Check",
      desc: "0–100 feasibility audit for overlaps, buffers & opening hours",
      tab: "reality",
      icon: ShieldCheck,
      accent: "text-sky-500 bg-sky-500/10 border-sky-500/20",
    },
    {
      name: "AERO FairTrip",
      desc: "Private group budget compatibility without sharing limits",
      tab: "fairtrip",
      icon: Wallet,
      accent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      name: "AERO Branch",
      desc: "Subgroup split tracks, branch splits & reunion timers",
      tab: "branches",
      icon: GitBranch,
      accent: "text-violet-500 bg-violet-500/10 border-violet-500/20",
    },
    {
      name: "AERO Ready",
      desc: "Real-time crew departure status & ETA conflict alerts",
      tab: "now",
      icon: UserCheck,
      accent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      name: "AERO RefundGuard",
      desc: "Cancellation deadlines, extracted policies & money at risk",
      tab: "refundguard",
      icon: Shield,
      accent: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    },
    {
      name: "AERO Commit",
      desc: "Shared financial agreements & withdrawal impact simulator",
      tab: "commit",
      icon: Scale,
      accent: "text-indigo-500 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      name: "AERO Access",
      desc: "Private step-free routes, walk limits & allergy disclosures",
      tab: "access",
      icon: Accessibility,
      accent: "text-sky-500 bg-sky-500/10 border-sky-500/20",
    },
    {
      name: "Offline Capsule",
      desc: "Download trip offline, queue expenses & printable QR card",
      tab: "offline",
      icon: CloudOff,
      accent: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    },
  ];

  return (
    <section className="mb-14 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header + Target Trip Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 dark:border-white/5 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Adaptive Travel OS
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
            AERO Control Hub
          </h2>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Direct 1-tap access to Guardian safety, Pitstop symbols map, and all trip intelligence tools.
          </p>
        </div>

        {trips.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Active Trip:
            </span>
            <select
              aria-label="Select trip for AERO tools"
              value={activeTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-4 py-2 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Prominent Top Cards: AERO Guardian + AERO Pitstop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link
          href="/guardian"
          className="group rounded-[2rem] border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] via-white to-white dark:from-emerald-950/30 dark:via-zinc-950 dark:to-zinc-950 p-6 shadow-lg hover:border-emerald-500/50 transition-all flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500 text-zinc-950 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              Safety &amp; Contacts
            </span>
          </div>
          <div>
            <h3 className="text-xl font-black text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-2">
              AERO Guardian Safety Center <ArrowRight className="h-4 w-4" />
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
              Manage Trusted Contacts, mark yourself safe, and create temporary encrypted check-in sharing links with instant revoke.
            </p>
          </div>
        </Link>

        <Link
          href="/pitstop"
          className="group rounded-[2rem] border border-sky-500/25 bg-gradient-to-br from-sky-500/[0.08] via-white to-white dark:from-sky-950/30 dark:via-zinc-950 dark:to-zinc-950 p-6 shadow-lg hover:border-sky-500/50 transition-all flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="h-12 w-12 rounded-2xl bg-sky-500 text-zinc-950 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Compass className="h-6 w-6" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-400">
              Map + Symbols
            </span>
          </div>
          <div>
            <h3 className="text-xl font-black text-zinc-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors flex items-center gap-2">
              AERO Pitstop Finder <ArrowRight className="h-4 w-4" />
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
              Locate essential stops with clear map symbols: 🚻 Toilets • ♿ Accessible • 💧 Water • 💊 Pharmacy • 🏥 Medical • 🏧 ATM • ⚡ EV • 🧳 Luggage.
            </p>
          </div>
        </Link>
      </div>

      {/* All 10 Trip-Workspace AERO OS Tools */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {FEATURE_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.name}
              type="button"
              onClick={() => openTripTool(tile.tab)}
              className="text-left rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/70 hover:border-emerald-500/40 hover:-translate-y-0.5 p-4 transition-all shadow-sm flex flex-col justify-between gap-3 group"
            >
              <div className="flex items-center justify-between">
                <div
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center ${tile.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400 group-hover:text-emerald-500 transition-colors" />
              </div>
              <div>
                <p className="font-black text-sm text-zinc-900 dark:text-white">
                  {tile.name}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">
                  {tile.desc}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

