"use client";

import React, { useRef, useState } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useMotionValueEvent,
} from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  CloudSun,
  Compass,
  Heart,
  MapPin,
  Plane,
  Radio,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import LiquidGlassSurface from "../LiquidGlassSurface";

interface StoryChapter {
  id: string;
  code: string;
  kicker: string;
  title: string;
  highlight: string;
  description: string;
  waypoint: string;
  eta: string;
}

const CHAPTERS: StoryChapter[] = [
  {
    id: "itinerary",
    code: "01",
    kicker: "Adaptive Route Architect",
    title: "Plot the route.",
    highlight: "Sync the weather.",
    description:
      "Turn rough trip ideas into a realistic day-by-day sequence backed by Open-Meteo climate forecasts and realistic transit buffers.",
    waypoint: "DEL → VCE",
    eta: "Departure Window",
  },
  {
    id: "bookings",
    code: "02",
    kicker: "Group Consensus & Stays",
    title: "Vote together.",
    highlight: "Lock direct stays.",
    description:
      "Compare Duffel NDC flights beside zero-commission verified partner hotels while your whole crew swipe-votes inside one live poll stack.",
    waypoint: "Venice Lagoon",
    eta: "Check-In · 14:00",
  },
  {
    id: "expenses",
    code: "03",
    kicker: "Smart Split Ledger",
    title: "Scan receipts.",
    highlight: "Settle in seconds.",
    description:
      "Capture dinner bills on the move with AI OCR, split fairly across participants or branches, and collapse multi-person debts cleanly.",
    waypoint: "Cortina d'Ampezzo",
    eta: "Live Split Sync",
  },
  {
    id: "safety",
    code: "04",
    kicker: "Guardian & Live Radar",
    title: "Stay connected.",
    highlight: "Even off-grid.",
    description:
      "Share encrypted group chats, temporary trusted-contact safety check-ins, and essential Pitstop stops whenever connectivity drops.",
    waypoint: "Dolomites Crest",
    eta: "Crew Ready · 4/4",
  },
];

function ChapterVisualCard({
  activeIdx,
  voted,
  onToggleVote,
}: {
  activeIdx: number;
  voted: boolean;
  onToggleVote: () => void;
}) {
  if (activeIdx === 0) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/60 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <CloudSun className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Dolomites Forecast</p>
              <p className="text-[11px] text-zinc-400">14°C · Clear Alpine Horizon</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-1 text-[10px] font-mono font-bold text-emerald-300">
            OPEN-METEO
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/65 p-4 space-y-2.5 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
              <Sparkles className="w-3.5 h-3.5" /> DAY 01 ROUTE
            </span>
            <span>OPTIMIZED BUFFER</span>
          </div>
          {[
            { t: "08:45", place: "Marco Polo Arrival", tag: "Flight AZ 769" },
            { t: "11:30", place: "Grand Canal Transfer", tag: "45m Waterbus" },
            { t: "16:15", place: "Cortina Trailhead", tag: "Check-in Ready" },
          ].map((stop) => (
            <div
              key={stop.t}
              className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-emerald-400 font-bold">{stop.t}</span>
                <span className="font-semibold text-white">{stop.place}</span>
              </div>
              <span className="text-[11px] text-zinc-400">{stop.tag}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeIdx === 1) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-white/15 bg-gradient-to-br from-zinc-900/95 to-black/90 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-3">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
              <Plane className="w-3.5 h-3.5" /> BOARDING PASS · 14A
            </span>
            <span className="text-white">CONFIRMED</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-black text-white tracking-tight">DEL</p>
              <p className="text-[11px] text-zinc-400">New Delhi</p>
            </div>
            <div className="flex-1 mx-4 flex items-center gap-2">
              <div className="h-px flex-1 border-t border-dashed border-emerald-500/40" />
              <Plane className="w-4 h-4 text-emerald-400" />
              <div className="h-px flex-1 border-t border-dashed border-emerald-500/40" />
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-white tracking-tight">VCE</p>
              <p className="text-[11px] text-zinc-400">Venice</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleVote}
          className="w-full text-left flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 px-4 py-3.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-300">
              <BedDouble className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Alpine Ridge Lodge</p>
              <p className="text-[11px] text-emerald-300">
                0% Partner Fee · {voted ? "4/4 Approved (Tap to undo)" : "3/4 Voted (Tap to vote)"}
              </p>
            </div>
          </div>
          <Heart
            className={`w-5 h-5 transition-transform ${
              voted ? "text-rose-400 fill-rose-400 scale-110" : "text-zinc-300"
            }`}
          />
        </button>
      </div>
    );
  }

  if (activeIdx === 2) {
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-white/10 bg-black/65 p-4 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Osteria Mountain Dinner</p>
                <p className="text-[11px] text-zinc-400">AI Receipt Scan · Split 4 Ways</p>
              </div>
            </div>
            <span className="font-mono text-sm font-black text-emerald-400">€148.00</span>
          </div>

          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              initial={{ width: "20%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
            <span>Per Member Share</span>
            <span className="text-white font-bold">€37.00 · Balanced</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { name: "You", status: "Settled Up", accent: "text-emerald-400" },
            { name: "Crew Pool", status: "1 Transfer Left", accent: "text-amber-300" },
          ].map((pill) => (
            <div
              key={pill.name}
              className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
            >
              <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                {pill.name}
              </p>
              <p className={`text-xs font-bold mt-0.5 ${pill.accent}`}>{pill.status}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/30 p-4 backdrop-blur-md space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-300">
            <Radio className="w-4 h-4 animate-pulse" /> Group Radar Active
          </span>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-mono font-bold text-emerald-300">
            E2EE ENCRYPTED
          </span>
        </div>

        <div className="space-y-2">
          {[
            { name: "Aarav", note: "At Lago di Braies Pier", badge: "Ready" },
            { name: "Meera", note: "350m away · Pitstop Fuel", badge: "En route" },
          ].map((m) => (
            <div
              key={m.name}
              className="flex items-center justify-between rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-semibold text-white">{m.name}</span>
                <span className="text-zinc-400 hidden sm:inline">· {m.note}</span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-400">{m.badge}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/60 px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-2 text-zinc-200 font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Guardian Safety Check-In
        </span>
        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
        </span>
      </div>
    </div>
  );
}

export interface ScrollFlightStoryProps {
  onStartPlanning: () => void;
}

/**
 * Scroll-driven narrative section pairing a live curved flight-arc SVG scrubber
 * with interactive AERO OS chapter previews.
 */
export default function ScrollFlightStory({ onStartPlanning }: ScrollFlightStoryProps) {
  const railRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [voted, setVoted] = useState(false);

  const { scrollYProgress } = useScroll({
    target: railRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 26,
    restDelta: 0.001,
  });

  const planeX = useTransform(smoothProgress, [0, 0.33, 0.66, 1], [34, 155, 290, 412]);
  const planeY = useTransform(smoothProgress, [0, 0.33, 0.66, 1], [118, 56, 76, 30]);
  const planeRotate = useTransform(smoothProgress, [0, 0.33, 0.66, 1], [-18, -6, 8, -14]);
  const glowParallax = useTransform(smoothProgress, [0, 1], [-30, 50]);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const idx = Math.min(
      CHAPTERS.length - 1,
      Math.max(0, Math.round(latest * (CHAPTERS.length - 1)))
    );
    setActiveIndex(idx);
  });

  const jumpToChapter = (idx: number) => {
    setActiveIndex(idx);
    const el = railRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scrollTop = window.scrollY + rect.top;
    const maxScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetTop = scrollTop + (idx / (CHAPTERS.length - 1)) * maxScrollable;
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  const chapter = CHAPTERS[activeIndex];

  return (
    <section
      ref={railRef}
      aria-label="Scroll-animated travel lifecycle tour"
      className="relative border-t border-white/5 bg-[#05080D] md:h-[260vh]"
    >
      <div className="md:sticky md:top-0 md:h-screen md:flex md:items-center overflow-hidden py-20 md:py-0 px-6">
        {/* Scroll-parallax ambient horizon glow */}
        <motion.div
          style={{ y: glowParallax }}
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[360px] rounded-full bg-emerald-500/[0.12] blur-[140px]"
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT: Scroll Chapter Narrative */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              <Compass className="w-3.5 h-3.5" /> Scroll Flight Tour · {chapter.code} / 04
            </div>

            {/* Chapter quick selector strip (also works as tactile nav on mobile) */}
            <div className="flex flex-wrap gap-2">
              {CHAPTERS.map((item, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToChapter(idx)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                      isCurrent
                        ? "bg-emerald-400 text-zinc-950 border-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.3)]"
                        : "bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white hover:border-white/25"
                    }`}
                  >
                    {item.code} · {item.id.charAt(0).toUpperCase() + item.id.slice(1)}
                  </button>
                );
              })}
            </div>

            <motion.div
              key={chapter.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="space-y-4"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-zinc-400">
                {chapter.kicker}
              </p>
              <h2 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-[1.04]">
                {chapter.title}
                <span className="block bg-gradient-to-r from-emerald-300 via-teal-300 to-sky-300 bg-clip-text text-transparent">
                  {chapter.highlight}
                </span>
              </h2>
              <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-xl">
                {chapter.description}
              </p>
            </motion.div>

            {/* Progress Track & CTA */}
            <div className="pt-2 space-y-5">
              <div className="h-1.5 w-full max-w-md rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartPlanning}
                  className="inline-flex items-center gap-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 px-6 py-3 text-sm font-extrabold transition-colors cursor-pointer active:scale-95"
                >
                  Launch Workspace <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-zinc-500 font-mono hidden md:inline">
                  Scroll down to pilot chapter {Math.min(4, activeIndex + 2)}
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Scroll-Driven Flight Path + Interactive Module Stage */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[2rem] p-5 sm:p-7 overflow-hidden">
              <LiquidGlassSurface
                tone="dark"
                borderRadius={32}
                borderWidth={0.06}
                blur={12}
                distortionScale={-140}
                displace={0.5}
                className="!absolute inset-0 h-full w-full pointer-events-none !bg-[#090D14]/75"
              />
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)",
                  backgroundSize: "24px 24px",
                }}
              />

              {/* Top Telemetry Header & Curved Flight Arc Scrubber */}
              <div className="relative z-10 mb-5 rounded-2xl border border-white/10 bg-black/55 p-4">
                <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                  <span className="text-emerald-400 font-bold">{chapter.waypoint}</span>
                  <span className="text-zinc-400">{chapter.eta}</span>
                </div>

                <svg
                  viewBox="0 0 440 140"
                  className="w-full h-28 overflow-visible"
                  aria-hidden="true"
                >
                  {/* Base faint arc */}
                  <path
                    d="M 28 118 Q 160 28 290 76 T 414 28"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="2"
                    strokeDasharray="5 6"
                  />
                  {/* Scroll-drawn glowing arc */}
                  <motion.path
                    d="M 28 118 Q 160 28 290 76 T 414 28"
                    fill="none"
                    stroke="url(#aeroFlightGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    style={{ pathLength: smoothProgress }}
                  />
                  <defs>
                    <linearGradient id="aeroFlightGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#34d399" />
                      <stop offset="55%" stopColor="#2dd4bf" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>

                  {/* 4 Waypoint Beacons */}
                  {[
                    [34, 118],
                    [155, 56],
                    [290, 76],
                    [412, 30],
                  ].map(([cx, cy], idx) => (
                    <g key={cx}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={activeIndex === idx ? 9 : 6}
                        fill={activeIndex >= idx ? "rgba(52,211,153,0.22)" : "rgba(255,255,255,0.06)"}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={3.5}
                        fill={activeIndex >= idx ? "#34d399" : "#52525b"}
                      />
                    </g>
                  ))}

                  {/* Animated Scroll-Tracked Aircraft Marker */}
                  <motion.g style={{ x: planeX, y: planeY, rotate: planeRotate }}>
                    <circle r="13" fill="rgba(52,211,153,0.2)" />
                    <path
                      d="M -7 2 L 8 -2 L -2 -7 L -1 -2 L -7 2 Z"
                      fill="#70ffce"
                      stroke="#05080D"
                      strokeWidth="0.7"
                    />
                  </motion.g>
                </svg>
              </div>

              {/* Active Chapter Interactive Preview Card */}
              <motion.div
                key={`card-${chapter.id}`}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                className="relative z-10"
              >
                <ChapterVisualCard
                  activeIdx={activeIndex}
                  voted={voted}
                  onToggleVote={() => setVoted((v) => !v)}
                />
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
