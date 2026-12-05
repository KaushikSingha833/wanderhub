/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  Compass,
  GitMerge,
  Layers,
  LayoutDashboard,
  Map,
  MessageSquare,
  MousePointer2,
  Plane,
  Radio,
  Receipt,
  ScanLine,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import SpotlightCard from "../components/landing/SpotlightCard";
import { MarketingFooter, MarketingHeader } from "../components/landing/MarketingChrome";

interface RippleScenario {
  id: string;
  triggerLabel: string;
  triggerSource: string;
  latency: string;
  outcomes: {
    module: string;
    status: string;
    detail: string;
    accent: string;
  }[];
}

const RIPPLE_SCENARIOS: RippleScenario[] = [
  {
    id: "poll-win",
    triggerLabel: "Hotel Poll Reaches Unanimous Vote",
    triggerSource: "Voting Stack · 4/4 Yes",
    latency: "142ms fan-out",
    outcomes: [
      {
        module: "Itinerary Timeline",
        status: "Check-in Anchored",
        detail: "Faloria Alpine Chalet pinned to Day 1–4 map route.",
        accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      },
      {
        module: "Split Ledger",
        status: "Deposit Queued",
        detail: "₹56,800 divided evenly across 4 members (₹14,200/ea).",
        accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
      },
      {
        module: "Group Comms",
        status: "Broadcast Sent",
        detail: "Notification dispatched to all active trip devices.",
        accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
      },
      {
        module: "B2B Partner",
        status: "Direct UPI Ready",
        detail: "Zero-commission checkout unlocked for instant settlement.",
        accent: "text-teal-400 border-teal-500/30 bg-teal-500/10",
      },
    ],
  },
  {
    id: "flight-pnr",
    triggerLabel: "Duffel NDC Flight Booking Confirmed",
    triggerSource: "Flights Engine · PNR #AER842",
    latency: "218ms fan-out",
    outcomes: [
      {
        module: "Itinerary Timeline",
        status: "Flight Card Added",
        detail: "DEL 02:15 → VCE 07:25 injected with terminal gate tracking.",
        accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      },
      {
        module: "Email & PDF",
        status: "E-Ticket Sent",
        detail: "Generated boarding dossier delivered via Nodemailer.",
        accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
      },
      {
        module: "Smart Climate",
        status: "Arrival Weather",
        detail: "Venice touchdown forecast (16°C Clear) synced to packing list.",
        accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
      },
      {
        module: "Split Ledger",
        status: "Fare Logged",
        detail: "Airfare receipts linked to trip budget analytics automatically.",
        accent: "text-teal-400 border-teal-500/30 bg-teal-500/10",
      },
    ],
  },
  {
    id: "receipt-ocr",
    triggerLabel: "Dinner Receipt Scanned via Camera",
    triggerSource: "AI Receipt OCR · Gemini Vision",
    latency: "310ms fan-out",
    outcomes: [
      {
        module: "AI Parser",
        status: "Line Items Read",
        detail: "Extracted ₹6,400 total, Dining category, and tax breakdown.",
        accent: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
      },
      {
        module: "Debt Graph",
        status: "Balances Updated",
        detail: "Simplified net transfers across 4 travelers instantaneously.",
        accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
      },
      {
        module: "Spend Analytics",
        status: "Chart Recomputed",
        detail: "Food category share and daily burn rate refreshed live.",
        accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
      },
      {
        module: "Trip Wrapped",
        status: "Stats Archived",
        detail: "Total expedition spend updated for post-trip recap card.",
        accent: "text-teal-400 border-teal-500/30 bg-teal-500/10",
      },
    ],
  },
];

const LEGACY_ITEMS = [
  "15+ scattered browser tabs and dead bookmark folders",
  "Important hotel links buried inside 400 unread chat messages",
  "Manual spreadsheets calculating who paid for dinner or cabs",
  "15–22% hidden OTA commissions baked into group stays",
];

const AERO_ITEMS = [
  "One trip workspace uniting AI maps, flights, stays, and expenses",
  "Structured Tinder-style hotel voting polls with instant consensus",
  "AI Receipt OCR + automatic debt-graph simplification in <500ms",
  "Direct B2B partner properties with 0% booking markups",
];

export default function PlatformPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("poll-win");
  const activeScenario =
    RIPPLE_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? RIPPLE_SCENARIOS[0];

  return (
    <div className="min-h-screen bg-[#05070A] text-white font-sans selection:bg-emerald-500/30 selection:text-emerald-200 overflow-x-hidden relative">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[820px] h-[480px] rounded-full bg-emerald-500/12 blur-[150px]" />
        <div className="absolute bottom-0 left-[-10%] w-[520px] h-[520px] rounded-full bg-sky-500/6 blur-[140px]" />
      </div>

      <MarketingHeader />

      <main className="relative z-10">
        {/* ==========================================
            HERO SECTION
        ========================================== */}
        <section className="relative pt-36 md:pt-44 pb-24 px-6 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
            }}
          />

          <div className="max-w-6xl mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 backdrop-blur-md px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-400 mb-8"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              AERO OS · Product Architecture
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white leading-[1.02] max-w-4xl mx-auto"
            >
              One cohesive suite.
              <span className="block bg-gradient-to-r from-emerald-300 via-teal-300 to-sky-300 bg-clip-text text-transparent pb-1">
                Every travel workflow.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16 }}
              className="mt-6 text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed font-medium"
            >
              Four tightly coupled engines—AI Itinerary Architect, Hybrid Stays &amp; Flights, Real-Time Split Ledger, and Live Radar—built on a single synchronized state layer.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24 }}
              className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <Link
                href="/?auth=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 px-8 py-4 text-base font-extrabold transition-all shadow-[0_0_36px_rgba(16,185,129,0.3)] group"
              >
                Launch Workspace
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/infrastructure"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-colors"
              >
                <Layers className="w-4 h-4 text-emerald-400" />
                Inspect Edge Mesh
              </Link>
            </motion.div>

            {/* Layered 3D Perspective Preview Strip */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left"
            >
              {[
                { icon: <Map className="w-4 h-4 text-emerald-400" />, title: "Spatial Routes", sub: "Gemini AI + Open-Meteo" },
                { icon: <BedDouble className="w-4 h-4 text-teal-400" />, title: "0% Fee Stays", sub: "Partner + OTA Aggregator" },
                { icon: <Receipt className="w-4 h-4 text-rose-400" />, title: "Split Ledger", sub: "AI OCR + Debt Solver" },
                { icon: <Radio className="w-4 h-4 text-sky-400" />, title: "Live Radar", sub: "GPS Pins + Trip Chat" },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl border border-white/10 bg-[#0A0E14]/90 backdrop-blur-xl p-4 hover:border-emerald-500/35 transition-colors"
                >
                  <div className="h-8 w-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center mb-3">
                    {card.icon}
                  </div>
                  <p className="text-sm font-bold text-white">{card.title}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">{card.sub}</p>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            INTERACTIVE CROSS-MODULE RIPPLE SIMULATOR
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                  Shared State Fabric
                </p>
                <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white">
                  One action updates everything.
                </h2>
              </div>
              <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-3.5 py-1.5 self-start md:self-auto">
                Click an event to inspect sync
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 flex flex-col gap-3">
                {RIPPLE_SCENARIOS.map((scenario) => {
                  const active = scenario.id === activeScenario.id;
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      onClick={() => setSelectedScenarioId(scenario.id)}
                      className={`text-left rounded-2xl p-5 border transition-all cursor-pointer ${
                        active
                          ? "bg-white/[0.06] border-emerald-500/40 shadow-[0_12px_36px_rgba(16,185,129,0.08)]"
                          : "bg-white/[0.015] border-white/5 hover:border-white/15"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1.5">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                          {scenario.triggerSource}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {scenario.latency}
                        </span>
                      </div>
                      <p className="text-base md:text-lg font-bold text-white">
                        {scenario.triggerLabel}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-6 md:p-8 flex flex-col justify-between">
                <div className="flex items-center justify-between pb-5 mb-6 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-sm font-bold text-white">
                      Downstream Workspace Fan-Out
                    </span>
                  </div>
                  <span className="text-xs font-mono text-zinc-400">
                    {activeScenario.latency}
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeScenario.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    {activeScenario.outcomes.map((item) => (
                      <div
                        key={item.module}
                        className="rounded-2xl border border-white/10 bg-black/45 p-5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                            {item.module}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${item.accent}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="text-sm text-zinc-200 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            THE 4-MODULE APPLICATION SUITE
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#05070A]">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                The Application Suite
              </p>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                Built for depth, not bloat.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Geospatial Routing */}
              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col md:flex-row gap-8 items-center justify-between h-full">
                  <div className="flex-1">
                    <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                      <Compass className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      Geospatial Routing &amp; Weather
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Generate chronologically ordered routes via Gemini AI, drag-edit stops with your group, and verify 5-day Open-Meteo forecasts alongside live flight status.
                    </p>
                  </div>

                  <div className="w-full md:w-72 rounded-2xl border border-white/10 bg-black/55 p-4 space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> Route Locked
                      </span>
                      <span>18°C Clear</span>
                    </div>
                    {[
                      { time: "09:00", stop: "Sensoji Morning Walk" },
                      { time: "13:30", stop: "Tsukiji Market Lunch" },
                      { time: "18:00", stop: "Shibuya Sky Sunset" },
                    ].map((row) => (
                      <div
                        key={row.time}
                        className="flex items-center gap-3 rounded-xl bg-white/[0.04] border border-white/5 px-3 py-2 text-xs"
                      >
                        <span className="font-mono font-bold text-emerald-400">{row.time}</span>
                        <span className="text-zinc-200 truncate">{row.stop}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </SpotlightCard>

              {/* Ledger Sync */}
              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <div className="h-12 w-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6">
                      <ScanLine className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                      Ledger &amp; Receipt OCR
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                      Scan paper receipts with camera upload, convert currencies dynamically, and collapse multi-way group debts into clean single transfers.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Net Settlement</span>
                    <span className="font-mono font-bold text-emerald-400">2 Transfers Total</span>
                  </div>
                </div>
              </SpotlightCard>

              {/* Comms & Radar */}
              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <div className="h-12 w-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                      Comms Link &amp; Radar
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                      Trip-scoped group messaging paired with opt-in live GPS pins on Leaflet radar maps so no traveler gets separated.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">Active Beacons</span>
                    <span className="font-mono font-bold text-sky-400">Live Broadcast</span>
                  </div>
                </div>
              </SpotlightCard>

              {/* Hybrid Hospitality & Flights */}
              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col md:flex-row gap-8 items-center justify-between h-full">
                  <div className="flex-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-teal-500/25 bg-teal-500/10 mb-5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-teal-300">
                        Exclusive Network
                      </span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      B2B Hospitality &amp; Duffel Flights
                    </h3>
                    <p className="text-zinc-400 leading-relaxed mb-5">
                      Compare standard stays against verified AERO partner hotels with 0% commissions, vote together as a group, and book NDC flights with instant PDF boarding passes.
                    </p>
                    <Link
                      href="/partner/join"
                      className="inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:text-emerald-300 transition-colors"
                    >
                      Explore Partner Portal <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="w-full md:w-72 rounded-2xl border border-white/10 overflow-hidden relative h-48 shrink-0 bg-zinc-900">
                    <img
                      src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=900&q=80"
                      alt="Verified partner resort"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/bg-full.jpg";
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-zinc-950/80 backdrop-blur-md border border-white/15 px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white">Grand Resort</p>
                        <p className="text-[10px] text-emerald-400 font-mono">0% OTA Markup</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                        <ThumbsUp className="w-2.5 h-2.5 text-emerald-400" /> 4/4
                      </span>
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* ==========================================
            MULTIPLAYER / LIVE COLLABORATION STAGE
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#04060A]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-400 mb-6">
                <GitMerge className="h-3.5 w-3.5" />
                <span className="text-xs font-bold uppercase tracking-widest">
                  Multiplayer Native
                </span>
              </div>
              <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white leading-[1.05] mb-6">
                Total synchrony across every device.
              </h2>
              <p className="text-lg text-zinc-400 leading-relaxed mb-8">
                When one traveler adds an activity, casts a hotel vote, or uploads a receipt, every connected workspace updates live via Firestore listeners—zero manual refreshes required.
              </p>
              <div className="flex flex-wrap gap-3 text-xs font-semibold text-zinc-300">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 border border-white/10 px-3.5 py-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Instant Invite Codes
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 border border-white/10 px-3.5 py-2">
                  <Plane className="w-3.5 h-3.5 text-emerald-400" /> Auto-Archived History
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 h-[410px] rounded-[2.5rem] bg-[#090D14] border border-white/10 shadow-2xl relative overflow-hidden p-6 md:p-10 flex items-center justify-center">
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
                  backgroundSize: "36px 36px",
                }}
              />

              {/* Central Interactive Workspace Card */}
              <div className="relative z-10 w-full max-w-[380px] xl:max-w-md rounded-2xl border border-white/15 bg-black/85 backdrop-blur-xl p-5 shadow-2xl space-y-3.5">
                <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/10">
                  <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                    Kyoto Expedition · Day 3
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      <span className="h-5 w-5 rounded-full bg-rose-500 border border-black text-[9px] font-bold text-white flex items-center justify-center">
                        M
                      </span>
                      <span className="h-5 w-5 rounded-full bg-sky-400 border border-black text-[9px] font-bold text-zinc-950 flex items-center justify-center">
                        A
                      </span>
                      <span className="h-5 w-5 rounded-full bg-emerald-400 border border-black text-[9px] font-bold text-zinc-950 flex items-center justify-center">
                        Y
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-400">3 Live</span>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-500/35 bg-rose-500/[0.06] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">Fushimi Inari Dawn Hike</p>
                    <p className="text-xs text-zinc-300 mt-0.5">06:15 · Verified Transit Pass</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300">
                    Maya editing
                  </span>
                </div>

                <div className="rounded-xl border border-sky-500/30 bg-sky-500/[0.05] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">Arashiyama Ryokan Stay</p>
                    <p className="text-xs text-zinc-400 mt-0.5">Group Poll · 4/4 Voted Yes</p>
                  </div>
                  <span className="shrink-0 text-xs font-mono font-bold text-emerald-400">Locked</span>
                </div>

                <div className="pt-1 flex items-center justify-between text-[11px] font-mono text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Synced &lt;500ms
                  </span>
                  <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-zinc-300">
                    + Add Stop
                  </span>
                </div>
              </div>

              {/* Animated Multiplayer Cursors (Pinned to outer canvas margins so text stays unobstructed) */}
              <motion.div
                animate={{ x: [0, 14, 4, 0], y: [0, 10, -4, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                className="hidden sm:flex absolute top-7 left-7 z-20 flex-col items-start pointer-events-none"
              >
                <MousePointer2 className="h-4 w-4 text-rose-400 fill-rose-400" />
                <span className="bg-rose-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full ml-3 shadow-lg">
                  Maya
                </span>
              </motion.div>

              <motion.div
                animate={{ x: [0, -14, 4, 0], y: [0, 8, -4, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
                className="hidden sm:flex absolute top-7 right-7 z-20 flex-col items-start pointer-events-none"
              >
                <MousePointer2 className="h-4 w-4 text-emerald-400 fill-emerald-400" />
                <span className="bg-emerald-400 text-zinc-950 text-[10px] font-bold px-2.5 py-0.5 rounded-full ml-3 shadow-lg">
                  You
                </span>
              </motion.div>

              <motion.div
                animate={{ x: [0, -16, 4, 0], y: [0, -10, 4, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="hidden sm:flex absolute bottom-7 right-8 z-20 flex-col items-start pointer-events-none"
              >
                <MousePointer2 className="h-4 w-4 text-sky-400 fill-sky-400" />
                <span className="bg-sky-400 text-zinc-950 text-[10px] font-bold px-2.5 py-0.5 rounded-full ml-3 shadow-lg">
                  Arjun
                </span>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ==========================================
            COMPARISON: LEGACY VS AERO
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                Why Upgrade
              </p>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white">
                Built to replace tool sprawl.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8">
                <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-6">
                  Legacy Group Planning
                </p>
                <ul className="space-y-4">
                  {LEGACY_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-zinc-400">
                      <span className="mt-0.5 h-5 w-5 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
                        <X className="w-3 h-3 text-rose-400" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[2rem] border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-[#0A0E14] to-[#0A0E14] p-8">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-6">
                  AERO Travel Operating System
                </p>
                <ul className="space-y-4">
                  {AERO_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-zinc-200">
                      <span className="mt-0.5 h-5 w-5 rounded-full bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3 text-emerald-400" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            CLOSING CTA
        ========================================== */}
        <section className="py-28 px-6 border-t border-white/10 bg-[#04060A] text-center relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-[540px] h-[300px] rounded-full bg-emerald-500/15 blur-[130px]" />
          </div>
          <div className="relative z-10 max-w-3xl mx-auto">
            <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white mb-6">
              Ready to enter the ecosystem?
            </h2>
            <p className="text-lg text-zinc-400 mb-10">
              Create your free workspace and coordinate your next expedition in minutes.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/?auth=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 px-9 py-4 text-base font-extrabold transition-all shadow-[0_0_32px_rgba(255,255,255,0.18)]"
              >
                Start Planning Free <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/security"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-white/20 hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-colors"
              >
                Review Security Architecture
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
