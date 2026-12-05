/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Compass, BedDouble, Wallet, Radio, Check } from "lucide-react";

interface ModuleItem {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  metricLabel: string;
  metricValue: string;
  image: string;
  icon: React.ReactNode;
}

const MODULES: ModuleItem[] = [
  {
    id: "ai-routing",
    step: "01",
    title: "AI Itinerary Architect",
    subtitle: "Geospatial day-by-day sequencing powered by Gemini",
    description:
      "Describe your trip style, dates, and interests in plain English. AERO plots an optimized route sequence, embeds live weather forecasts, and syncs packing lists automatically.",
    highlights: [
      "Chronological & distance-aware landmark routing",
      "Integrated Open-Meteo 5-day climate intelligence",
      "Real-time collaborative editing for every trip member",
    ],
    metricLabel: "Route Generation",
    metricValue: "< 2.5s",
    image: "https://images.unsplash.com/photo-1524661135-423995f22d0b?w=1200&q=80",
    icon: <Compass className="w-5 h-5 text-emerald-400" />,
  },
  {
    id: "hybrid-booking",
    step: "02",
    title: "Hybrid Flights & Partner Stays",
    subtitle: "Direct NDC airline inventory + 0% commission verified hotels",
    description:
      "Search live airline fares alongside verified AERO partner hotels. Let your group swipe-vote on stays, generate instant PDF e-tickets, and pay securely via Razorpay or direct UPI.",
    highlights: [
      "Live Duffel NDC flight search & instant PDF boarding passes",
      "Direct B2B hospitality portal bypassing OTA markups",
      "Tinder-style group voting polls for unanimous stay picks",
    ],
    metricLabel: "Partner Markup",
    metricValue: "0% Fee",
    image: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80",
    icon: <BedDouble className="w-5 h-5 text-emerald-400" />,
  },
  {
    id: "expense-ledger",
    step: "03",
    title: "Real-Time Split Ledger",
    subtitle: "AI receipt scanning & automatic debt simplification",
    description:
      "Snap a photo of any dinner bill or cab receipt. AERO parses items automatically, distributes splits across members, visualizes category burn, and simplifies repayments.",
    highlights: [
      "Instant AI Receipt OCR extraction from camera uploads",
      "Automatic debt-graph simplification into minimal transfers",
      "Multi-currency conversion with interactive Recharts insights",
    ],
    metricLabel: "Ledger Sync",
    metricValue: "< 500ms",
    image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=80",
    icon: <Wallet className="w-5 h-5 text-emerald-400" />,
  },
  {
    id: "live-radar",
    step: "04",
    title: "Live Group Radar & Comms",
    subtitle: "Shared GPS beacons and trip-scoped messaging",
    description:
      "Stay coordinated on the ground without juggling external chat threads. Broadcast live coordinates on the trip radar map, share polls, and wrap the trip with a custom recap.",
    highlights: [
      "Opt-in live member GPS radar pins on Leaflet maps",
      "Trip-scoped group chat with instant arrival notifications",
      "Shareable Trip Wrapped summary once you touch down",
    ],
    metricLabel: "Workspace Isolation",
    metricValue: "Zero-Trust",
    image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=1200&q=80",
    icon: <Radio className="w-5 h-5 text-emerald-400" />,
  },
];

/**
 * Interactive 4-pillar workflow showcase with auto-progression and manual tab selection.
 */
export default function FeatureShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % MODULES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const active = MODULES[activeIndex];

  return (
    <section
      id="capabilities"
      className="relative py-24 md:py-32 px-6 border-t border-white/5 bg-[#06090D]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-4">
            Core Architecture
          </p>
          <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white leading-[1.08]">
            Four integrated engines.
            <span className="block text-zinc-500">Zero fragmented tabs.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Selector Rail */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {MODULES.map((mod, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`relative text-left rounded-2xl p-5 border transition-all duration-300 cursor-pointer overflow-hidden ${
                    selected
                      ? "bg-white/[0.06] border-emerald-500/40 shadow-[0_12px_40px_rgba(16,185,129,0.08)]"
                      : "bg-white/[0.015] border-white/5 hover:border-white/15 hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                        selected
                          ? "bg-emerald-500/15 border-emerald-500/30"
                          : "bg-zinc-900 border-white/10"
                      }`}
                    >
                      {mod.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-[11px] font-bold text-emerald-400/80">
                          {mod.step}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500">
                          {mod.metricValue}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-white tracking-tight">
                        {mod.title}
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1 line-clamp-2">
                        {mod.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Progress Indicator */}
                  {selected && (
                    <div className="mt-4 h-0.5 w-full bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                        key={`progress-${activeIndex}-${isPaused ? "paused" : "run"}`}
                        initial={{ width: "0%" }}
                        animate={{ width: isPaused ? "100%" : "100%" }}
                        transition={{ duration: isPaused ? 0.2 : 6, ease: "linear" }}
                        className="h-full bg-gradient-to-r from-emerald-400 to-teal-300"
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Interactive Detail Stage */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28 }}
                className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] overflow-hidden flex flex-col justify-between shadow-2xl"
              >
                <div className="relative h-64 md:h-72 w-full overflow-hidden bg-zinc-900">
                  <img
                    src={active.image}
                    alt={active.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/bg-full.jpg";
                    }}
                    className="w-full h-full object-cover brightness-90 saturate-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-[#0A0E14]/35 to-transparent" />
                  <div className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Module {active.step}
                  </div>
                  <div className="absolute bottom-5 right-5 rounded-2xl bg-zinc-950/80 backdrop-blur-md border border-white/15 px-4 py-2.5 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      {active.metricLabel}
                    </p>
                    <p className="text-xl font-black text-emerald-400 font-mono">
                      {active.metricValue}
                    </p>
                  </div>
                </div>

                <div className="p-7 md:p-9 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-2xl md:text-3xl font-black text-white tracking-tight mb-3">
                      {active.title}
                    </h3>
                    <p className="text-zinc-300 text-base leading-relaxed mb-6">
                      {active.description}
                    </p>
                  </div>

                  <ul className="space-y-3 border-t border-white/10 pt-5">
                    {active.highlights.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-zinc-300">
                        <span className="mt-0.5 h-5 w-5 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-emerald-400" />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

