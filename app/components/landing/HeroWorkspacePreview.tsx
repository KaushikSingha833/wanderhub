"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Map,
  Plane,
  Receipt,
  Radio,
  Sparkles,
  Sun,
  CheckCircle2,
  Clock,
  BedDouble,
  ThumbsUp,
  ArrowRight,
  ShieldCheck,
  Users,
  ScanLine,
} from "lucide-react";

type TabId = "itinerary" | "bookings" | "ledger" | "radar";

const WORKSPACE_TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: "itinerary", label: "AI Itinerary", icon: <Map className="w-3.5 h-3.5" /> },
  { id: "bookings", label: "Flights & Stays", icon: <Plane className="w-3.5 h-3.5" /> },
  { id: "ledger", label: "Live Split", icon: <Receipt className="w-3.5 h-3.5" /> },
  { id: "radar", label: "Group Radar", icon: <Radio className="w-3.5 h-3.5" /> },
];

/**
 * Interactive tabbed console mockup giving visitors an immediate feel for AERO's workspace.
 */
export default function HeroWorkspacePreview() {
  const [activeTab, setActiveTab] = useState<TabId>("itinerary");

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      {/* Outer Glow */}
      <div className="pointer-events-none absolute -inset-1 rounded-[2.1rem] bg-gradient-to-b from-emerald-500/25 via-teal-500/10 to-transparent blur-xl opacity-70" />

      <div className="relative rounded-[2rem] border border-white/15 bg-[#090C10]/90 backdrop-blur-2xl shadow-[0_30px_100px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Top Window Chrome */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>
            <div className="h-4 w-px bg-white/10" />
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
              <span className="font-mono text-emerald-400">TRIP //</span>
              <span className="font-semibold text-white">Dolomites &amp; Venice</span>
              <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                <Users className="w-2.5 h-2.5" /> 4 Synced
              </span>
            </div>
          </div>

          {/* Interactive Tab Switcher */}
          <div className="flex items-center gap-1 rounded-full bg-black/50 p-1 border border-white/10 overflow-x-auto">
            {WORKSPACE_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive ? "text-zinc-950" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="hero-preview-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-emerald-400"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {tab.icon}
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Console Body */}
        <div className="p-5 md:p-7 min-h-[300px]">
          <AnimatePresence mode="wait">
            {activeTab === "itinerary" && (
              <motion.div
                key="itinerary"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-left"
              >
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                        <Sparkles className="w-3 h-3" /> Gemini Route Optimized
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">Saved 42 min transit</span>
                    </div>
                    <span className="text-xs font-mono text-zinc-400">Day 02 · Oct 14</span>
                  </div>

                  {[
                    {
                      time: "06:30",
                      title: "Passo Giau Sunrise Ridge",
                      meta: "2,236m Elevation · Scenic Stop",
                      badge: "Clear 9°C",
                    },
                    {
                      time: "11:15",
                      title: "Cortina d'Ampezzo Cable Ascent",
                      meta: "Group Pass Confirmed · 4 Tickets",
                      badge: "On Schedule",
                    },
                    {
                      time: "17:40",
                      title: "Venice Santa Lucia Express",
                      meta: "Direct Regional Rail · Platform 4",
                      badge: "Tracked",
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5 hover:border-emerald-500/30 transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg shrink-0">
                          {item.time}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                          <p className="text-xs text-zinc-400 truncate">{item.meta}</p>
                        </div>
                      </div>
                      <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-300">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {item.badge}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 via-zinc-900/60 to-zinc-950 p-5">
                  <div>
                    <div className="flex items-center justify-between text-xs text-zinc-400 mb-3">
                      <span className="uppercase tracking-wider font-semibold">Climate Intel</span>
                      <Sun className="w-4 h-4 text-amber-400" />
                    </div>
                    <p className="text-3xl font-bold text-white tracking-tight">16°C</p>
                    <p className="text-xs text-zinc-400 mt-1">Low wind · Ideal ridge visibility</p>
                  </div>

                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Auto-Synced Packing
                    </p>
                    <div className="flex items-center justify-between text-xs text-zinc-200">
                      <span>Thermal Windbreaker</span>
                      <span className="text-emerald-400 font-mono">4/4 Ready</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-200">
                      <span>Eurail QR Passes</span>
                      <span className="text-emerald-400 font-mono">Stored</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "bookings" && (
              <motion.div
                key="bookings"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left"
              >
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full">
                        Live NDC Feed
                      </span>
                      <span className="text-xs font-mono text-zinc-400">PNR #AER842</span>
                    </div>
                    <div className="flex items-center justify-between my-3">
                      <div>
                        <p className="text-2xl font-bold text-white">DEL</p>
                        <p className="text-xs text-zinc-400">02:15 IST</p>
                      </div>
                      <div className="flex-1 mx-4 flex flex-col items-center">
                        <span className="text-[11px] font-mono text-zinc-400 mb-1">8h 40m · Nonstop</span>
                        <div className="w-full h-px bg-gradient-to-r from-zinc-700 via-emerald-400 to-zinc-700 relative">
                          <Plane className="w-3.5 h-3.5 text-emerald-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#090C10]" />
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-white">VCE</p>
                        <p className="text-xs text-zinc-400">07:25 CET</p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-zinc-400">PDF E-Ticket emailed to 4 travelers</span>
                    <span className="text-emerald-400 font-semibold">Confirmed</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-white/[0.02] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full">
                        <BedDouble className="w-3 h-3" /> 0% Commission Partner
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
                        <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" /> 4/4 Voted Yes
                      </span>
                    </div>
                    <h4 className="text-lg font-bold text-white">Faloria Alpine Chalet</h4>
                    <p className="text-xs text-zinc-400 mt-0.5">Cortina d&apos;Ampezzo · Verified Direct UPI Checkout</p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-zinc-500 line-through mr-2">₹18,900</span>
                      <span className="text-lg font-bold text-white">₹14,200</span>
                      <span className="text-xs text-zinc-400"> / night</span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                      Saved 24% <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "ledger" && (
              <motion.div
                key="ledger"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-5 text-left"
              >
                <div className="md:col-span-7 space-y-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                      <ScanLine className="w-3 h-3" /> AI Receipt OCR Synced
                    </span>
                    <span className="text-xs text-zinc-500 font-mono">Instant WebSocket Ledger</span>
                  </div>
                  {[
                    { title: "Dolomites Mountain Hut Dinner", payer: "Paid by Arjun", amount: "₹6,400", split: "₹1,600 / ea" },
                    { title: "Car Rental + Toll Pass", payer: "Paid by Maya", amount: "₹11,200", split: "₹2,800 / ea" },
                    { title: "Cable Car Group Pass", payer: "Paid by You", amount: "₹8,800", split: "₹2,200 / ea" },
                  ].map((row, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{row.title}</p>
                        <p className="text-xs text-zinc-400">{row.payer}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-white font-mono">{row.amount}</p>
                        <p className="text-[11px] text-emerald-400 font-mono">{row.split}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="md:col-span-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-3">
                      Simplified Settlements
                    </p>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5">
                        <span className="text-xs font-medium text-white">Rohan → Maya</span>
                        <span className="text-xs font-mono font-bold text-emerald-400">₹2,800</span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                        <span className="text-xs font-medium text-white">Arjun → You</span>
                        <span className="text-xs font-mono font-bold text-white">₹600</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400 mt-4 pt-3 border-t border-white/10">
                    12 expenses reduced to <span className="text-white font-semibold">2 settlements</span> automatically.
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "radar" && (
              <motion.div
                key="radar"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="grid grid-cols-1 md:grid-cols-12 gap-5 text-left"
              >
                <div className="md:col-span-6 rounded-2xl border border-white/10 bg-[#05080D] p-5 relative overflow-hidden min-h-[210px] flex flex-col justify-between">
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        "radial-gradient(circle at center, rgba(16,185,129,0.25) 0, transparent 60%), linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
                      backgroundSize: "100% 100%, 28px 28px, 28px 28px",
                    }}
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                      Live Group Radar
                    </span>
                    <span className="text-xs font-mono text-zinc-400">4/4 Broadcasting</span>
                  </div>
                  <div className="relative z-10 flex items-center justify-around py-6">
                    {[
                      { name: "Maya", color: "bg-emerald-400 text-zinc-950" },
                      { name: "Arjun", color: "bg-sky-400 text-zinc-950" },
                      { name: "Rohan", color: "bg-amber-400 text-zinc-950" },
                    ].map((member, idx) => (
                      <div key={idx} className="flex flex-col items-center gap-1.5">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shadow-lg ${member.color}`}>
                          {member.name}
                        </span>
                        <span className="h-2 w-2 rounded-full bg-white/80" />
                      </div>
                    ))}
                  </div>
                  <div className="relative z-10 flex items-center gap-2 text-xs text-zinc-400">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    All members within 400m of Rifugio Lagazuoi
                  </div>
                </div>

                <div className="md:col-span-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" /> Workspace Comms
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">Zero-Trust Isolated</span>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-xl bg-white/5 px-3.5 py-2.5 text-zinc-200">
                      <span className="font-bold text-emerald-400">Maya:</span> Just uploaded train QR passes to Day 2 itinerary.
                    </div>
                    <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 text-zinc-100">
                      <span className="font-bold text-teal-300">Poll Update:</span> Faloria Alpine Chalet reached 100% group approval!
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400">
                    <span>Instant push alerts active</span>
                    <span className="text-emerald-400 font-mono">Connected</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

