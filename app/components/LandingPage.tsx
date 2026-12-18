/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  CreditCard,
  Globe2,
  Plane,
  Plus,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sun,
  ThumbsUp,
  Zap,
} from "lucide-react";
import SpotlightCard from "./landing/SpotlightCard";
import HeroWorkspacePreview from "./landing/HeroWorkspacePreview";
import FeatureShowcase from "./landing/FeatureShowcase";
import ScrollFlightStory from "./landing/ScrollFlightStory";
import LiquidGlassSurface from "./LiquidGlassSurface";
import { MarketingFooter, MarketingHeader } from "./landing/MarketingChrome";

const EarthGlobe = dynamic(() => import("./landing/EarthGlobe"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[380px] flex items-center justify-center rounded-3xl bg-[#04090D] border border-white/10">
      <div className="flex flex-col items-center gap-3">
        <div className="h-14 w-14 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
        <span className="text-xs font-mono uppercase tracking-widest text-zinc-500">
          Loading Global Mesh



          
        </span>
      </div>
    </div>
  ),
});

export interface LandingPageProps {
  /** Optional auth callback used when rendered on `/` so login opens inline without routing away. */
  onLogin?: (mode?: "login" | "signup") => void;
}

const TELEMETRY_METRICS = [
  { value: "< 500ms", label: "Real-Time Firestore Sync" },
  { value: "0%", label: "Partner Hotel Commission" },
  { value: "NDC", label: "Direct Airline Inventory" },
  { value: "AI OCR", label: "Instant Receipt Splitting" },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Create & Invite",
    desc: "Spin up a shared trip workspace in seconds and invite friends with a single 6-character code.",
    image: "https://images.unsplash.com/photo-1488085061387-422e29b40080?w=900&q=80",
  },
  {
    step: "02",
    title: "Route & Vote",
    desc: "Generate a Gemini-optimized itinerary, sync climate forecasts, and swipe-vote on group stays.",
    image: "https://images.unsplash.com/photo-1504150558240-0b4fd8946624?w=900&q=80",
  },
  {
    step: "03",
    title: "Book Direct",
    desc: "Lock in live NDC flights with instant PDF tickets alongside zero-commission partner hotels.",
    image: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=900&q=80",
  },
  {
    step: "04",
    title: "Settle & Wrap",
    desc: "Scan receipts on the go, auto-simplify debts down to the last rupee, and export Trip Wrapped.",
    image: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=900&q=80",
  },
];

const CURATED_DESTINATIONS = [
  {
    city: "Dolomites, Italy",
    tag: "Alpine · 6 Days",
    climate: "14°C Crisp",
    image: "/bg-full.jpg",
    isLocal: true,
  },
  {
    city: "Kyoto, Japan",
    tag: "Culture · 7 Days",
    climate: "19°C Clear",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=900&q=80",
  },
  {
    city: "Paris, France",
    tag: "City · 5 Days",
    climate: "17°C Mild",
    image: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=900&q=80",
  },
  {
    city: "Dubai, UAE",
    tag: "Skyline · 4 Days",
    climate: "26°C Sunny",
    image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=900&q=80",
  },
  {
    city: "Santorini, Greece",
    tag: "Coastal · 5 Days",
    climate: "23°C Breeze",
    image: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=900&q=80",
  },
  {
    city: "Lauterbrunnen, Alps",
    tag: "Scenic · 6 Days",
    climate: "11°C Alpine",
    image: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=900&q=80",
  },
];

const FAQS = [
  {
    q: "How does AERO's AI itinerary routing work?",
    a: "Enter your destination, dates, and travel style. Our Gemini-powered engine sequences landmarks geographically and chronologically, adds transit notes, and pairs every day with live Open-Meteo weather forecasts.",
  },
  {
    q: "How do zero-commission partner hotels work?",
    a: "Properties onboard directly through the AERO B2B Partner Portal with verified licenses, coordinates, and direct UPI / Razorpay settlement. You compare standard hotel listings side-by-side with exclusive partner inventory without OTA markups.",
  },
  {
    q: "Is expense splitting really automatic?",
    a: "Yes. Log expenses manually or scan any paper receipt with AI OCR. AERO syncs the ledger across every member's device in real time and simplifies multi-person balances into the fewest possible settlements.",
  },
  {
    q: "What is included in flight booking and Trip Wrapped?",
    a: "Search live flight offers via Duffel NDC, select cabin preferences, pay through Razorpay, and receive downloadable PDF e-tickets by email. When a trip finishes, AERO archives it into History and builds an interactive Trip Wrapped recap.",
  },
  {
    q: "How is group trip data secured?",
    a: "Workspaces use Firebase Auth with email OTP verification and strict zero-trust Firestore membership checks so only verified trip members can read or edit itineraries, live radar pins, and chats.",
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-white/10">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full py-6 md:py-7 flex items-center justify-between gap-6 text-left group cursor-pointer"
      >
        <span className="text-lg md:text-2xl font-bold tracking-tight text-white group-hover:text-emerald-400 transition-colors">
          {q}
        </span>
        <motion.span
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="h-9 w-9 rounded-full border border-white/10 bg-white/5 flex items-center justify-center shrink-0 text-zinc-400 group-hover:text-emerald-400 group-hover:border-emerald-500/30 transition-colors"
        >
          <Plus className="w-4 h-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <p className="pb-7 text-base md:text-lg text-zinc-400 leading-relaxed max-w-3xl">
              {a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const SCROLL_VIEWPORT = { once: true, amount: 0.2 } as const;

export default function LandingPage({ onLogin }: LandingPageProps) {
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress: pageProgress } = useScroll();
  const smoothPageProgress = useSpring(pageProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroBackdropY = useTransform(heroScroll, [0, 1], [0, 110]);
  const heroBackdropScale = useTransform(heroScroll, [0, 1], [1.03, 1.13]);
  const heroBackdropOpacity = useTransform(heroScroll, [0, 0.85], [0.42, 0.14]);
  const previewY = useTransform(heroScroll, [0, 1], [0, 36]);
  const previewScale = useTransform(heroScroll, [0, 0.6], [1, 0.97]);

  const triggerAuth = (mode: "login" | "signup") => {
    if (onLogin) {
      onLogin(mode);
    } else {
      router.push(`/?auth=${mode}`);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#05070A] text-white font-sans selection:bg-emerald-500/30 selection:text-emerald-200 overflow-x-clip relative">
        {/* Scroll Flight Progress Ribbon */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothPageProgress, transformOrigin: "0% 50%" }}
          className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 shadow-[0_0_16px_rgba(52,211,153,0.65)]"
        />

        {/* Subtle Architectural Noise & Ambient Orbs */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-emerald-500/10 blur-[150px]" />
          <div className="absolute top-[45%] -right-40 w-[520px] h-[520px] rounded-full bg-teal-500/5 blur-[140px]" />
        </div>

        <MarketingHeader onAuth={onLogin} />

        <main className="relative z-10">
          {/* ==========================================
              CINEMATIC HERO + LIVE WORKSPACE PREVIEW
          ========================================== */}
          <section ref={heroRef} className="relative pt-32 md:pt-40 pb-20 md:pb-28 px-6 overflow-hidden">
            {/* Layered Alpine Horizon Backdrop with Scroll Parallax */}
            <div className="pointer-events-none absolute inset-0 z-0">
              <motion.div
                style={{
                  y: heroBackdropY,
                  scale: heroBackdropScale,
                  opacity: heroBackdropOpacity,
                }}
                className="absolute inset-0 will-change-transform"
              >
                <Image
                  src="/bg-full.jpg"
                  alt="Dolomites alpine horizon"
                  fill
                  priority
                  sizes="100vw"
                  className="object-cover object-[center_52%] saturate-[0.95]"
                />
              </motion.div>
            <div className="absolute inset-0 bg-gradient-to-b from-[#05070A]/90 via-[#05070A]/55 to-[#05070A]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_62%)]" />
            <div
              className="absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
                backgroundSize: "64px 64px",
              }}
            />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="relative inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-zinc-100 mb-8"
            >
              <LiquidGlassSurface
                tone="dark"
                borderRadius={999}
                borderWidth={0.08}
                blur={9}
                distortionScale={-100}
                displace={0.45}
                className="!absolute inset-0 h-full w-full pointer-events-none"
              />
              <span className="relative z-10 inline-flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                AERO Travel OS · Live Group Sync
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-black tracking-tighter text-white leading-[1.02] max-w-4xl mx-auto"
            >
              Plan deeply.
              <span className="block bg-gradient-to-r from-emerald-300 via-teal-300 to-sky-300 bg-clip-text text-transparent pb-1">
                Travel as one.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16 }}
              className="mt-6 text-base sm:text-lg md:text-xl text-zinc-300 max-w-2xl mx-auto leading-relaxed font-medium"
            >
              The unified travel operating system. Architect Gemini AI itineraries, compare zero-commission partner stays alongside live NDC flights, and settle group expenses in real time.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24 }}
              className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => triggerAuth("signup")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-zinc-950 px-8 py-4 text-base font-extrabold shadow-[0_0_40px_rgba(16,185,129,0.35)] hover:scale-[1.02] transition-all cursor-pointer group active:scale-95"
              >
                Start Planning Free
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
              <Link
                href="/partner/join"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full border border-white/20 bg-zinc-950/60 backdrop-blur-md hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-all"
              >
                <Building2 className="w-4 h-4 text-emerald-400" />
                List Your Property
              </Link>
            </motion.div>

            {/* Trust Capabilities Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.34 }}
              className="mt-8 mb-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-zinc-400"
            >
              {[
                "Gemini AI Routing",
                "Duffel NDC Flights",
                "0% Commission Stays",
                "Razorpay & UPI Ready",
              ].map((badge) => (
                <span key={badge} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  {badge}
                </span>
              ))}
            </motion.div>

            {/* Interactive Live Product Preview */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.32 }}
              style={{ y: previewY, scale: previewScale }}
              className="will-change-transform"
            >
              <HeroWorkspacePreview />
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            TELEMETRY METRICS BAR
        ========================================== */}
        <section className="border-y border-white/10 bg-[#070A0F]">
          <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-2 lg:grid-cols-4 gap-8">
            {TELEMETRY_METRICS.map((item, idx) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: "easeOut" }}
                className="text-center lg:text-left"
              >
                <p className="text-3xl md:text-4xl font-black tracking-tight text-white font-mono">
                  {item.value}
                </p>
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400 mt-1.5">
                  {item.label}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ==========================================
            SCROLL-ANIMATED FLIGHT CHAPTER TOUR
        ========================================== */}
        <ScrollFlightStory onStartPlanning={() => triggerAuth("signup")} />

        {/* ==========================================
            INTERACTIVE CORE MODULES SHOWCASE
        ========================================== */}
        <FeatureShowcase />

        {/* ==========================================
            BENTO ECOSYSTEM WITH SPOTLIGHT CARDS
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#05070A]">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.55, ease: "easeOut" }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14"
            >
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-4">
                  Built For Real Expeditions
                </p>
                <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white leading-[1.08]">
                  Every tool on the journey,
                  <span className="block text-zinc-500">engineered to talk to each other.</span>
                </h2>
              </div>
              <Link
                href="/platform"
                className="inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:text-emerald-300 transition-colors shrink-0"
              >
                Explore full platform <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Card 1: AI Magic Plan */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="md:col-span-2"
              >
                <SpotlightCard className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10 group">
                <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between h-full">
                  <div className="max-w-md">
                    <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      AI Magic Plan
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Turn a short prompt into a geographically ordered, day-by-day route complete with transit slots and smart activity tags.
                    </p>
                  </div>

                  <div className="w-full lg:w-72 rounded-2xl border border-white/10 bg-black/50 p-4 space-y-2.5 shrink-0">
                    <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-zinc-300 font-mono">
                      &quot;4 days in Paris, art + cafés&quot;
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs">
                      <span className="font-semibold text-white">09:30 Louvre Wing</span>
                      <span className="text-emerald-400 font-mono">Day 1</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 text-xs">
                      <span className="text-zinc-300">13:15 Seine Café Stop</span>
                      <span className="text-zinc-500 font-mono">600m</span>
                    </div>
                  </div>
                </div>
              </SpotlightCard>
              </motion.div>

              {/* Card 2: AI Receipt Scanner */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.08, ease: "easeOut" }}
              >
              <SpotlightCard className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <div className="h-12 w-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6">
                      <ScanLine className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                      Receipt OCR
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                      Photograph paper receipts to auto-categorize totals and split across members immediately.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/50 p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
                        Parsed Total
                      </p>
                      <p className="text-lg font-black text-white font-mono">₹3,840</p>
                    </div>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-bold text-emerald-400">
                      ₹960 / person
                    </span>
                  </div>
                </div>
              </SpotlightCard>
              </motion.div>

              {/* Card 3: Stay Voting Polls */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.12, ease: "easeOut" }}
              >
              <SpotlightCard className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <div className="h-12 w-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                      <ThumbsUp className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                      Group Consensus
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                      Send shortlisted hotels directly into a trip voting stack so everyone picks together.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/50 p-4">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-white">Grand Basecamp</span>
                      <span className="text-emerald-400 font-mono">92% Match</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: "0%" }}
                        whileInView={{ width: "92%" }}
                        viewport={SCROLL_VIEWPORT}
                        transition={{ duration: 0.9, delay: 0.15, ease: "easeOut" }}
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                      />
                    </div>
                  </div>
                </div>
              </SpotlightCard>
              </motion.div>

              {/* Card 4: Hybrid Aggregator & Flights */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.16, ease: "easeOut" }}
                className="md:col-span-2"
              >
              <SpotlightCard className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between h-full">
                  <div className="max-w-md">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="h-12 w-12 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
                        <BedDouble className="w-6 h-6" />
                      </div>
                      <span className="rounded-full bg-teal-500/10 border border-teal-500/25 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-teal-300">
                        0% Commission
                      </span>
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      Hybrid Stays &amp; Live NDC Flights
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Compare standard listings right beside verified AERO partner rooms, book Duffel flights, and receive PDF e-tickets automatically.
                    </p>
                  </div>

                  <div className="w-full lg:w-72 rounded-2xl border border-white/10 bg-black/50 p-4 space-y-3 shrink-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-zinc-300">
                        <Plane className="w-3.5 h-3.5 text-emerald-400" /> PNR E-Ticket
                      </span>
                      <span className="text-emerald-400 font-mono">PDF Ready</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-zinc-300">
                        <CreditCard className="w-3.5 h-3.5 text-sky-400" /> Razorpay / UPI
                      </span>
                      <span className="text-zinc-400 font-mono">Tokenized</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-zinc-300">
                        <Zap className="w-3.5 h-3.5 text-amber-400" /> Trip Wrapped
                      </span>
                      <span className="text-zinc-400 font-mono">Post-Trip</span>
                    </div>
                  </div>
                </div>
              </SpotlightCard>
              </motion.div>

              {/* Card 5: Smart Climate */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
              >
              <SpotlightCard className="h-full rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <div className="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-6">
                      <Sun className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                      Smart Climate
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                      Live Open-Meteo forecasts embedded inside every trip itinerary so your packing list matches reality.
                    </p>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { day: "Mon", temp: "18°" },
                      { day: "Tue", temp: "15°" },
                      { day: "Wed", temp: "21°" },
                      { day: "Thu", temp: "19°" },
                    ].map((w) => (
                      <div key={w.day} className="rounded-xl bg-black/50 border border-white/10 py-2.5">
                        <p className="text-[10px] text-zinc-500 uppercase">{w.day}</p>
                        <p className="text-sm font-bold text-white font-mono">{w.temp}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </SpotlightCard>
              </motion.div>

              {/* Card 6: B2B Partner Network */}
              <motion.div
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.5, delay: 0.24, ease: "easeOut" }}
                className="md:col-span-2"
              >
              <SpotlightCard className="h-full rounded-[2rem] border border-emerald-500/25 bg-gradient-to-br from-emerald-950/35 via-[#0A0E14] to-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 h-full">
                  <div className="max-w-lg">
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300 mb-5">
                      <Building2 className="w-3.5 h-3.5" /> AERO Hospitality Mesh
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      Own or manage a boutique hotel?
                    </h3>
                    <p className="text-zinc-300 leading-relaxed">
                      Onboard your property with map pin verification, dynamic room inventory, and instant direct UPI settlements with zero intermediary commissions.
                    </p>
                  </div>
                  <Link
                    href="/partner/join"
                    className="inline-flex items-center gap-2 rounded-full bg-white text-zinc-950 px-7 py-3.5 text-sm font-bold hover:bg-emerald-400 transition-colors shrink-0 shadow-lg"
                  >
                    Open Partner Portal <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </SpotlightCard>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ==========================================
            INTERACTIVE 3D GLOBAL NETWORK SECTION
        ========================================== */}
        <section
          id="network"
          className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#04060A] relative overflow-hidden"
        >
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="lg:col-span-5 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
                <Globe2 className="w-3.5 h-3.5" /> Global Infrastructure
              </div>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white leading-[1.08]">
                Plan across continents.
                <span className="block text-zinc-500">Sync at the edge.</span>
              </h2>
              <p className="text-zinc-400 text-lg leading-relaxed">
                From live Duffel flight routing across international hubs to instant Firestore synchronization between travelers on different time zones, AERO keeps your entire group aligned.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="text-2xl font-black text-white font-mono">150+</p>
                  <p className="text-xs text-zinc-400 mt-1">Countries &amp; Airports Indexed</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="text-2xl font-black text-emerald-400 font-mono">Zero-Trust</p>
                  <p className="text-xs text-zinc-400 mt-1">Workspace Access Rules</p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-4">
                <Link
                  href="/infrastructure"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 px-6 py-3 text-sm font-bold text-white transition-colors"
                >
                  Inspect Edge Mesh <ArrowRight className="w-4 h-4 text-emerald-400" />
                </Link>
                <Link
                  href="/security"
                  className="inline-flex items-center gap-2 rounded-full border border-transparent hover:border-white/15 px-5 py-3 text-sm font-semibold text-zinc-400 hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Security Model
                </Link>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="lg:col-span-7 h-[400px] md:h-[500px] rounded-[2rem] border border-white/10 bg-[#05080D] overflow-hidden shadow-2xl"
            >
              <EarthGlobe />
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            4-STEP JOURNEY WORKFLOW
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.55 }}
              className="text-center max-w-2xl mx-auto mb-16"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-4">
                End-to-End Lifecycle
              </p>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                From spark to touchdown.
              </h2>
            </motion.div>

            <div className="relative">
              {/* Desktop flight-path timeline connector */}
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.9, ease: "easeOut" }}
                style={{ transformOrigin: "0% 50%" }}
                className="hidden lg:block absolute top-22 left-[12%] right-[12%] h-px border-t border-dashed border-emerald-500/40 z-0"
              />

              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {JOURNEY_STEPS.map((item, idx) => (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={SCROLL_VIEWPORT}
                    transition={{ duration: 0.5, delay: idx * 0.1, ease: "easeOut" }}
                    className="group rounded-[1.75rem] border border-white/10 bg-[#0A0E14] overflow-hidden flex flex-col hover:border-emerald-500/35 transition-all duration-300"
                  >
                    <div className="relative h-44 overflow-hidden bg-zinc-900">
                      <img
                        src={item.image}
                        alt={item.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/bg-full.jpg";
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E14] via-black/30 to-transparent" />
                      <span className="absolute top-4 left-4 rounded-full bg-zinc-950/80 backdrop-blur-md border border-white/15 px-3 py-1 font-mono text-xs font-bold text-emerald-400">
                        {item.step}
                      </span>
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <h3 className="text-xl font-bold text-white tracking-tight mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-zinc-400 leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            CURATED DESTINATIONS GALLERY
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#05070A]">
          <div className="max-w-7xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.55 }}
              className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-4">
                  Ready-to-Launch Blueprints
                </p>
                <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                  Where is the crew heading next?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => triggerAuth("signup")}
                className="inline-flex items-center gap-2 text-sm font-bold text-white hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
              >
                Create custom route <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {CURATED_DESTINATIONS.map((dest, idx) => (
                <motion.button
                  key={dest.city}
                  type="button"
                  initial={{ opacity: 0, y: 24, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={SCROLL_VIEWPORT}
                  transition={{ duration: 0.45, delay: idx * 0.06, ease: "easeOut" }}
                  onClick={() => triggerAuth("signup")}
                  className="group relative block w-full h-72 rounded-[1.75rem] overflow-hidden border border-white/10 text-left cursor-pointer bg-zinc-900"
                >
                  {dest.isLocal ? (
                    <Image
                      src={dest.image}
                      alt={dest.city}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : (
                    <img
                      src={dest.image}
                      alt={dest.city}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/bg-full.jpg";
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                    <span className="rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-semibold text-zinc-200">
                      {dest.tag}
                    </span>
                    <span className="rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/15 px-3 py-1 text-[11px] font-mono text-emerald-400">
                      {dest.climate}
                    </span>
                  </div>

                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between">
                    <div>
                      <h3 className="text-2xl font-bold text-white tracking-tight">
                        {dest.city}
                      </h3>
                      <p className="text-xs font-medium text-emerald-400 mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        Plan this route <ArrowRight className="w-3.5 h-3.5" />
                      </p>
                    </div>
                    <span className="h-10 w-10 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white group-hover:bg-emerald-400 group-hover:text-zinc-950 group-hover:border-emerald-400 transition-colors">
                      <Calendar className="w-4 h-4" />
                    </span>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </section>

        {/* ==========================================
            ARCHITECTURE & PRODUCT FAQS
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.5 }}
              className="text-center mb-14"
            >
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-4">
                Questions &amp; Architecture
              </p>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                Built for clarity.
              </h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ duration: 0.55 }}
              className="border-t border-white/10"
            >
              {FAQS.map((faq) => (
                <FaqItem key={faq.q} q={faq.q} a={faq.a} />
              ))}
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            CLOSING CTA BANNER
        ========================================== */}
        <section className="relative py-28 md:py-36 px-6 border-t border-white/10 bg-[#04060A] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-[620px] h-[340px] rounded-full bg-emerald-500/20 blur-[140px]" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={SCROLL_VIEWPORT}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="relative z-10 max-w-4xl mx-auto text-center"
          >
            <motion.div
              initial={{ scale: 0.8, rotate: -18 }}
              whileInView={{ scale: 1, rotate: 0 }}
              viewport={SCROLL_VIEWPORT}
              transition={{ type: "spring", stiffness: 200, damping: 18 }}
              className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-8 text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.2)]"
            >
              <Compass className="w-7 h-7" />
            </motion.div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-[1.06] mb-6">
              Your next expedition belongs in one workspace.
            </h2>
            <p className="text-lg text-zinc-400 max-w-xl mx-auto mb-10">
              Launch a trip in under 30 seconds, invite your group, and leave messy spreadsheets behind.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => triggerAuth("signup")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 px-9 py-4 text-base font-extrabold transition-all shadow-[0_0_36px_rgba(255,255,255,0.2)] cursor-pointer active:scale-95"
              >
                Create Free Account
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => triggerAuth("login")}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-white/20 hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </motion.div>
        </section>
        </main>

        <MarketingFooter onAuth={onLogin} />
      </div>
    </MotionConfig>
  );
}
