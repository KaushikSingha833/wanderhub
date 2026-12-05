"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  Globe2,
  HardDrive,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import SpotlightCard from "../components/landing/SpotlightCard";
import { MarketingFooter, MarketingHeader } from "../components/landing/MarketingChrome";

interface EdgeRegion {
  id: string;
  code: string;
  city: string;
  latency: string;
  routes: string;
  services: string;
  cx: number;
  cy: number;
}

const EDGE_REGIONS: EdgeRegion[] = [
  {
    id: "iad",
    code: "IAD",
    city: "US East · Virginia",
    latency: "28ms",
    routes: "JFK ↔ LHR / CDG",
    services: "Auth Edge · Duffel US Corridor",
    cx: 265,
    cy: 165,
  },
  {
    id: "fra",
    code: "FRA",
    city: "Europe · Frankfurt",
    latency: "22ms",
    routes: "LHR ↔ VCE / ZRH",
    services: "Open-Meteo Sync · EU Cache",
    cx: 515,
    cy: 135,
  },
  {
    id: "dxb",
    code: "DXB",
    city: "Middle East · Dubai",
    latency: "31ms",
    routes: "DXB ↔ DEL / LHR",
    services: "NDC Transit Bridge · Partner Gateway",
    cx: 625,
    cy: 215,
  },
  {
    id: "bom",
    code: "BOM",
    city: "Asia South · Mumbai",
    latency: "19ms",
    routes: "DEL ↔ GOI / SIN",
    services: "Razorpay / UPI · Firestore Primary",
    cx: 685,
    cy: 235,
  },
  {
    id: "hnd",
    code: "HND",
    city: "Asia East · Tokyo",
    latency: "34ms",
    routes: "SIN ↔ HND / SYD",
    services: "Gemini Route Node · Radar Telemetry",
    cx: 840,
    cy: 175,
  },
];

interface PipelineStage {
  step: string;
  title: string;
  endpoint: string;
  protocol: string;
  summary: string;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    step: "01",
    title: "Edge Client Layer",
    endpoint: "Next.js 16 App Router",
    protocol: "React 19 + Turbopack",
    summary:
      "Hydrates minimal client shells while preserving instant navigation transitions and session persistence across routes.",
  },
  {
    step: "02",
    title: "API Route Gateways",
    endpoint: "/api/flights/* · /api/generate-itinerary",
    protocol: "Typed REST Handlers",
    summary:
      "Validates payloads, protects third-party API secrets on the server, and streams deterministic JSON responses.",
  },
  {
    step: "03",
    title: "Compute & Booking Nodes",
    endpoint: "Duffel · Gemini · Razorpay · Open-Meteo",
    protocol: "Parallel Provider Mesh",
    summary:
      "Executes live NDC fare queries, receipt OCR vision extraction, weather forecasting, and tokenized payment orders.",
  },
  {
    step: "04",
    title: "Realtime State Fan-Out",
    endpoint: "Firestore Snapshot Streams",
    protocol: "Persistent WSS:// Sync",
    summary:
      "Broadcasts itinerary stops, group poll tallies, radar GPS pins, and split ledger updates to every trip member in <500ms.",
  },
];

export default function InfrastructurePage() {
  const [activeRegionId, setActiveRegionId] = useState<string>("bom");
  const [activeStageStep, setActiveStageStep] = useState<string>("02");

  const activeRegion =
    EDGE_REGIONS.find((r) => r.id === activeRegionId) ?? EDGE_REGIONS[0];
  const activeStage =
    PIPELINE_STAGES.find((s) => s.step === activeStageStep) ?? PIPELINE_STAGES[0];

  return (
    <div className="min-h-screen bg-[#05070A] text-white font-sans selection:bg-emerald-500/30 selection:text-emerald-200 overflow-x-hidden relative">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[840px] h-[480px] rounded-full bg-emerald-500/12 blur-[150px]" />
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
              backgroundSize: "52px 52px",
            }}
          />

          <div className="relative z-10 max-w-5xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 backdrop-blur-md px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-400 mb-8"
            >
              <Server className="w-3.5 h-3.5" />
              Global Distributed Infrastructure
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white leading-[1.02]"
            >
              Planetary scale.
              <span className="block bg-gradient-to-r from-emerald-300 via-teal-400 to-sky-300 bg-clip-text text-transparent pb-1">
                Sub-second sync.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16 }}
              className="mt-6 text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed font-medium"
            >
              AERO pairs Next.js Turbopack edge delivery with persistent Firestore fan-out, Duffel NDC airline feeds, and Gemini AI compute nodes across global regions.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24 }}
              className="mt-9 flex flex-wrap items-center justify-center gap-3 text-xs font-mono"
            >
              {[
                "Next.js 16 Turbopack",
                "8 Dedicated API Engines",
                "Firestore Live Mesh",
                "Duffel NDC + Razorpay",
              ].map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0A0E14]/90 px-4 py-2 text-zinc-300"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  {pill}
                </span>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            INTERACTIVE GLOBAL EDGE MESH
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                  The Edge Mesh
                </p>
                <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                  Low-latency routing across 5 core corridors.
                </h2>
              </div>
              <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-3.5 py-1.5 self-start md:self-auto">
                Select a node to inspect telemetry
              </span>
            </div>

            {/* Regional PoP Tabs */}
            <div className="flex flex-wrap gap-2.5 mb-8">
              {EDGE_REGIONS.map((region) => {
                const selected = region.id === activeRegion.id;
                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => setActiveRegionId(region.id)}
                    className={`rounded-full px-4 py-2 text-xs font-mono font-bold border transition-all cursor-pointer flex items-center gap-2 ${
                      selected
                        ? "bg-emerald-400 text-zinc-950 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.3)]"
                        : "bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/25"
                    }`}
                  >
                    <span>{region.code}</span>
                    <span className={selected ? "text-zinc-900" : "text-zinc-500"}>
                      {region.latency}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Interactive World Map Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 relative h-[340px] md:h-[430px] rounded-[2rem] border border-white/10 bg-[#04080D] overflow-hidden shadow-2xl">
                <Image
                  src="/earth-night.jpg"
                  alt="Global infrastructure map"
                  fill
                  sizes="(max-width: 1024px) 100vw, 840px"
                  className="object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#04080D] via-transparent to-[#04080D]/60" />

                <svg
                  viewBox="0 0 1000 460"
                  className="relative z-10 w-full h-full"
                  preserveAspectRatio="xMidYMid slice"
                >
                  {/* Inter-Region Mesh Arcs */}
                  <path
                    d="M 265 165 Q 390 85 515 135"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                    opacity="0.7"
                  />
                  <path
                    d="M 515 135 Q 575 165 625 215"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2"
                    opacity="0.7"
                  />
                  <path
                    d="M 625 215 Q 655 225 685 235"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    opacity="0.85"
                  />
                  <path
                    d="M 685 235 Q 765 170 840 175"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2"
                    strokeDasharray="8 5"
                    opacity="0.75"
                  />
                  <path
                    d="M 265 165 Q 550 55 840 175"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    opacity="0.45"
                  />

                  {EDGE_REGIONS.map((node) => {
                    const isActive = node.id === activeRegion.id;
                    return (
                      <g
                        key={node.id}
                        onClick={() => setActiveRegionId(node.id)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={node.cx}
                          cy={node.cy}
                          r={isActive ? 18 : 10}
                          fill={isActive ? "rgba(16,185,129,0.28)" : "rgba(16,185,129,0.12)"}
                        />
                        <circle
                          cx={node.cx}
                          cy={node.cy}
                          r={isActive ? 6 : 4}
                          fill={isActive ? "#6ee7b7" : "#10b981"}
                        />
                        <text
                          x={node.cx}
                          y={node.cy - 14}
                          textAnchor="middle"
                          fill={isActive ? "#ffffff" : "#a1a1aa"}
                          fontSize="12"
                          fontWeight="700"
                          fontFamily="monospace"
                        >
                          {node.code}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Active Region Details Card */}
              <div className="lg:col-span-4 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-7 flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeRegion.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-mono font-bold text-emerald-400">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        {activeRegion.code} · Online
                      </span>
                      <span className="font-mono text-xs text-zinc-400">
                        {activeRegion.latency} RTT
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-1">
                        Regional Cluster
                      </p>
                      <h3 className="text-2xl font-black text-white">{activeRegion.city}</h3>
                    </div>

                    <div className="space-y-3 border-t border-white/10 pt-5 text-sm">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-zinc-500 font-semibold">
                          Primary Corridors
                        </p>
                        <p className="text-zinc-200 font-mono mt-1">{activeRegion.routes}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wider text-zinc-500 font-semibold">
                          Active Workloads
                        </p>
                        <p className="text-zinc-300 mt-1">{activeRegion.services}</p>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="pt-5 border-t border-white/10 flex items-center justify-between text-xs font-mono text-zinc-400">
                  <span>Auto-Failover Enabled</span>
                  <span className="text-emerald-400">99.99% SLA</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            THE ENGINE ROOM BENTO GRID
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#05070A]">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-14">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                The Engine Room
              </p>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                Modern primitives under the hood.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                  <Cpu className="w-6 h-6" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                  Next.js 16 + Turbopack Edge Runtime
                </h3>
                <p className="text-zinc-400 text-lg leading-relaxed max-w-xl">
                  App Router static shells deliver instant initial paint while isolating 8 server-side API route handlers for Duffel flight search, Gemini route planning, receipt vision OCR, and Razorpay checkout.
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                  <Database className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                  NoSQL Fan-Out Ledger
                </h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Firestore&apos;s document and snapshot architecture powers sub-500ms expense splits, hotel voting tallies, and trip updates.
                </p>
              </SpotlightCard>

              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-6">
                  <Network className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                  Persistent Socket Sync
                </h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Real-time listeners keep group chat threads, live GPS radar pins, and itinerary edits synchronized without polling overhead.
                </p>
              </SpotlightCard>

              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-6">
                  <HardDrive className="w-6 h-6" />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                  Hybrid Aggregation &amp; Ticketing Gateway
                </h3>
                <p className="text-zinc-400 text-lg leading-relaxed max-w-xl">
                  Gateway handlers merge direct B2B partner hotel inventory alongside live global stays, while generating downloadable PDF flight tickets delivered directly to traveler inboxes.
                </p>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* ==========================================
            INTERACTIVE 4-STAGE REQUEST PIPELINE
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#04060A]">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                Execution Pipeline
              </p>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight text-white">
                How every request flows.
              </h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              {PIPELINE_STAGES.map((stage) => {
                const selected = stage.step === activeStage.step;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => setActiveStageStep(stage.step)}
                    className={`rounded-2xl p-4 text-left border transition-all cursor-pointer ${
                      selected
                        ? "bg-emerald-500/10 border-emerald-500/40"
                        : "bg-white/[0.02] border-white/10 hover:border-white/20"
                    }`}
                  >
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      {stage.step}
                    </span>
                    <p className="text-sm md:text-base font-bold text-white mt-1">
                      {stage.title}
                    </p>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeStage.step}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="rounded-3xl border border-white/10 bg-[#0A0E14] p-7 md:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    {activeStage.protocol}
                  </div>
                  <h3 className="text-2xl font-bold text-white">{activeStage.title}</h3>
                  <p className="text-zinc-400 leading-relaxed">{activeStage.summary}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/50 px-5 py-4 shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                    Route Surface
                  </p>
                  <p className="font-mono text-xs text-emerald-300">{activeStage.endpoint}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* ==========================================
            SYSTEM TELEMETRY STRIP
        ========================================== */}
        <section className="py-16 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-px bg-white/10 rounded-3xl overflow-hidden border border-white/10">
            {[
              { value: "< 50ms", desc: "Edge Shell Paint" },
              { value: "99.99%", desc: "Core Availability" },
              { value: "8", desc: "Integrated API Engines" },
              { value: "< 500ms", desc: "Snapshot Fan-Out" },
            ].map((stat) => (
              <div
                key={stat.desc}
                className="bg-[#080B10] p-8 md:p-10 text-center hover:bg-[#0C1118] transition-colors"
              >
                <p className="text-3xl md:text-5xl font-black tracking-tight text-white font-mono mb-2">
                  {stat.value}
                </p>
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                  {stat.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ==========================================
            CLOSING CTA
        ========================================== */}
        <section className="py-28 px-6 border-t border-white/10 bg-[#04060A] text-center">
          <div className="max-w-3xl mx-auto">
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-6 text-emerald-400">
              <Globe2 className="w-6 h-6" />
            </div>
            <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white mb-6">
              Spin up your trip cluster.
            </h2>
            <p className="text-lg text-zinc-400 mb-10">
              Experience low-latency group planning, live flight discovery, and automated expense ledgers today.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/?auth=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 px-9 py-4 text-base font-extrabold transition-all shadow-[0_0_32px_rgba(255,255,255,0.18)]"
              >
                Initialize Workspace <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/security"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-white/20 hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Security Model
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
