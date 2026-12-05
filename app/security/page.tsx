"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Fingerprint,
  Key,
  KeyRound,
  Lock,
  Network,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
} from "lucide-react";
import SpotlightCard from "../components/landing/SpotlightCard";
import { MarketingFooter, MarketingHeader } from "../components/landing/MarketingChrome";

interface ActorSimulation {
  id: string;
  label: string;
  uid: string;
  role: string;
  summary: string;
  checks: {
    resource: string;
    verdict: "ALLOW" | "DENY";
    reason: string;
  }[];
}

const ACTOR_SIMULATIONS: ActorSimulation[] = [
  {
    id: "member",
    label: "Verified Trip Member",
    uid: "uid_9f2a4c",
    role: "traveler · in resource.data.members",
    summary: "Authenticated traveler whose UID exists inside the trip's members array.",
    checks: [
      {
        resource: "GET /trips/dolomites_26",
        verdict: "ALLOW",
        reason: "request.auth.uid in resource.data.members == true",
      },
      {
        resource: "POST /expenses (tripId: dolomites_26)",
        verdict: "ALLOW",
        reason: "Membership verified on parent trip document",
      },
      {
        resource: "PATCH /partner_rooms/chalet_01",
        verdict: "DENY",
        reason: "Requires role == 'hotel_partner' & owner match",
      },
    ],
  },
  {
    id: "outsider",
    label: "Authenticated Non-Member",
    uid: "uid_3e81b0",
    role: "traveler · not in members",
    summary: "Signed-in user attempting to query another group's private itinerary or chat.",
    checks: [
      {
        resource: "GET /trips/dolomites_26",
        verdict: "DENY",
        reason: "UID missing from resource.data.members",
      },
      {
        resource: "READ /messages (tripId: dolomites_26)",
        verdict: "DENY",
        reason: "Cross-workspace read blocked at database layer",
      },
      {
        resource: "JOIN via 6-char inviteCode",
        verdict: "ALLOW",
        reason: "Scoped query validates invite code before arrayUnion",
      },
    ],
  },
  {
    id: "partner",
    label: "B2B Hotel Partner",
    uid: "uid_h7701d",
    role: "hotel_partner · GST & license verified",
    summary: "Hospitality manager operating inside the isolated B2B partner portal.",
    checks: [
      {
        resource: "GET /partner/dashboard",
        verdict: "ALLOW",
        reason: "users/{uid}.role == 'hotel_partner' verified",
      },
      {
        resource: "WRITE /rooms/chalet_01",
        verdict: "ALLOW",
        reason: "request.auth.uid == resource.data.hotelOwnerId",
      },
      {
        resource: "ACCESS /trips/* (Traveler App)",
        verdict: "DENY",
        reason: "Role guard isolates partner sessions from consumer routes",
      },
    ],
  },
];

export default function SecurityPage() {
  const [selectedActorId, setSelectedActorId] = useState<string>("member");
  const activeActor =
    ACTOR_SIMULATIONS.find((a) => a.id === selectedActorId) ?? ACTOR_SIMULATIONS[0];

  return (
    <div className="min-h-screen bg-[#05070A] text-white font-sans selection:bg-emerald-500/30 selection:text-emerald-200 overflow-x-hidden relative">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[800px] h-[480px] rounded-full bg-emerald-500/10 blur-[150px]" />
      </div>

      <MarketingHeader />

      <main className="relative z-10">
        {/* ==========================================
            HERO SECTION
        ========================================== */}
        <section className="relative pt-36 md:pt-44 pb-24 px-6 overflow-hidden">
          {/* Concentric Cryptographic Halo */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-45">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
              className="w-[460px] h-[460px] md:w-[640px] md:h-[640px] rounded-full border border-dashed border-emerald-500/20"
            />
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 45, repeat: Infinity, ease: "linear" }}
              className="absolute w-[320px] h-[320px] md:w-[460px] md:h-[460px] rounded-full border border-white/10"
            />
          </div>

          <div className="relative z-10 max-w-5xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 backdrop-blur-md px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-400 mb-8"
            >
              <Lock className="w-3.5 h-3.5" />
              Enterprise Security &amp; Zero-Trust
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white leading-[1.02]"
            >
              Zero compromise.
              <span className="block bg-gradient-to-r from-zinc-100 via-emerald-300 to-zinc-400 bg-clip-text text-transparent pb-1">
                Every workspace sealed.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.16 }}
              className="mt-6 text-lg md:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed font-medium"
            >
              Hermetically isolated group workspaces, rate-limited 6-digit email OTP verification, tokenized Razorpay settlements, and zero-trust database rule enforcement.
            </motion.p>

            {/* Security Posture Strip */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24 }}
              className="mt-10 flex flex-wrap items-center justify-center gap-3 text-xs font-mono"
            >
              {[
                "AES-256 At Rest",
                "TLS 1.3 + WSS://",
                "OTP Brute-Force Lockout",
                "PCI-DSS Tokenized",
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0A0E14]/90 px-4 py-2 text-zinc-300"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {badge}
                </span>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            DEFENSE IN DEPTH BENTO GRID
        ========================================== */}
        <section className="py-24 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-14">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400 mb-3">
                Defense in Depth
              </p>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">
                Layered verification from login to ledger.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* OTP & Brute Force Protection */}
              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between h-full">
                  <div className="flex-1">
                    <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                      <KeyRound className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      OTP Gate &amp; Brute-Force Lockout
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Every email authentication dispatches a short-lived 6-digit verification code (10-minute TTL, single-use deletion) backed by a 5-attempt / 15-minute rate-limit lock.
                    </p>
                  </div>

                  <div className="w-full lg:w-72 rounded-2xl border border-white/10 bg-black/55 p-4 space-y-2.5 shrink-0 font-mono text-xs">
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>temp_otps TTL</span>
                      <span className="text-emerald-400">10m · 1-use</span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Max Failed Tries</span>
                      <span className="text-amber-400">5 attempts</span>
                    </div>
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Cooldown Window</span>
                      <span className="text-rose-400">15m lock</span>
                    </div>
                  </div>
                </div>
              </SpotlightCard>

              {/* Auth Tokens */}
              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                  <Fingerprint className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                  Role-Isolated Sessions
                </h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Stateless Firebase JWT tokens enforce strict separation between traveler accounts and verified B2B hotel partner sessions.
                </p>
              </SpotlightCard>

              {/* Transport & Storage */}
              <SpotlightCard className="rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="h-12 w-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-6">
                  <Server className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-white tracking-tight mb-3">
                  Encrypted At Rest &amp; Transit
                </h3>
                <p className="text-zinc-400 text-sm leading-relaxed">
                  Real-time snapshot streams, itineraries, and chat payloads travel over TLS 1.3 / WSS:// and persist on AES-256 encrypted storage.
                </p>
              </SpotlightCard>

              {/* PCI-DSS Payments */}
              <SpotlightCard className="md:col-span-2 rounded-[2rem] border border-white/10 bg-[#0A0E14] p-8 md:p-10">
                <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between h-full">
                  <div className="flex-1">
                    <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                      <Key className="w-6 h-6" />
                    </div>
                    <h3 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-3">
                      PCI-DSS Tokenized Checkout
                    </h3>
                    <p className="text-zinc-400 leading-relaxed">
                      Flight bookings and hotel reservations execute via Razorpay checkout tokens and verified partner UPI deep links—AERO never stores raw card numbers or CVVs.
                    </p>
                  </div>

                  <div className="w-full lg:w-72 rounded-2xl border border-white/10 bg-black/55 p-4 space-y-2.5 shrink-0 text-xs">
                    <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" /> Razorpay Order Verification
                    </div>
                    <div className="flex items-center gap-2 text-zinc-300">
                      <Network className="w-4 h-4 text-sky-400 shrink-0" /> Verified Partner UPI Routing
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                      <EyeOff className="w-4 h-4 text-zinc-500 shrink-0" /> Zero Card Data Persisted
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* ==========================================
            INTERACTIVE ZERO-TRUST RULES SIMULATOR
        ========================================== */}
        <section className="py-24 md:py-32 px-6 border-t border-white/5 bg-[#04060A]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/10 bg-white/5 text-emerald-400">
                <Terminal className="w-3.5 h-3.5" />
                <span className="text-xs font-bold uppercase tracking-widest">
                  Zero-Trust Rules Engine
                </span>
              </div>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white leading-[1.06]">
                Granular document isolation.
              </h2>
              <p className="text-zinc-400 text-lg leading-relaxed">
                Even after authentication, database rules evaluate workspace membership and account role on every read and write before returning a single byte.
              </p>

              {/* Actor Selector */}
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">
                  Simulate Request Context
                </p>
                {ACTOR_SIMULATIONS.map((actor) => {
                  const selected = actor.id === activeActor.id;
                  return (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => setSelectedActorId(actor.id)}
                      className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                        selected
                          ? "bg-emerald-500/10 border-emerald-500/40"
                          : "bg-white/[0.02] border-white/10 hover:border-white/20"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-emerald-400" />
                          {actor.label}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400">{actor.uid}</span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">{actor.role}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              {/* Firestore Rules Snippet */}
              <div className="rounded-3xl border border-white/10 bg-[#0A0E14] shadow-2xl overflow-hidden">
                <div className="bg-white/[0.03] px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                    <span className="ml-2 text-xs font-mono text-zinc-400">
                      firestore.rules
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400">
                    Active Policy
                  </span>
                </div>
                <pre className="p-6 font-mono text-xs sm:text-sm text-zinc-300 overflow-x-auto leading-relaxed">
                  <code>
                    <span className="text-rose-400">match</span> /trips/&#123;tripId&#125; &#123;{"\n"}
                    {"  "}<span className="text-sky-400">allow</span> read, write:{" "}
                    <span className="text-amber-300">if</span> request.auth != null{"\n"}
                    {"    "}&amp;&amp; request.auth.uid <span className="text-rose-400">in</span> resource.data.members;{"\n"}
                    &#125;{"\n\n"}
                    <span className="text-rose-400">match</span> /rooms/&#123;roomId&#125; &#123;{"\n"}
                    {"  "}<span className="text-sky-400">allow</span> write:{" "}
                    <span className="text-amber-300">if</span> getUserRole() == <span className="text-emerald-400">&quot;hotel_partner&quot;</span>{"\n"}
                    {"    "}&amp;&amp; request.auth.uid == resource.data.hotelOwnerId;{"\n"}
                    &#125;
                  </code>
                </pre>
              </div>

              {/* Live Evaluation Output */}
              <div className="rounded-3xl border border-white/10 bg-[#0A0E14] p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-white/10">
                  <div>
                    <p className="text-sm font-bold text-white">{activeActor.label}</p>
                    <p className="text-xs text-zinc-400">{activeActor.summary}</p>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    Evaluation Trace
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeActor.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3"
                  >
                    {activeActor.checks.map((check) => (
                      <div
                        key={check.resource}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/45 px-4 py-3.5"
                      >
                        <div>
                          <p className="font-mono text-xs font-bold text-white">
                            {check.resource}
                          </p>
                          <p className="text-xs text-zinc-400 mt-0.5">{check.reason}</p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 self-start sm:self-center rounded-full px-3 py-1 font-mono text-[11px] font-bold border shrink-0 ${
                            check.verdict === "ALLOW"
                              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-400 border-rose-500/30"
                          }`}
                        >
                          {check.verdict === "ALLOW" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <ShieldAlert className="w-3 h-3" />
                          )}
                          {check.verdict}
                        </span>
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            TRUST & PRIVACY COMMITMENTS
        ========================================== */}
        <section className="py-20 px-6 border-t border-white/5 bg-[#06090D]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: <KeyRound className="w-5 h-5 text-emerald-400" />,
                title: "Cryptographic Invite Codes",
                desc: "Trips stay hidden behind randomly generated 6-character invite keys—no public directory or indexing.",
              },
              {
                icon: <AlertTriangle className="w-5 h-5 text-amber-400" />,
                title: "Opt-In Live Radar",
                desc: "Location broadcasting on trip radar maps is strictly manual and scoped solely to active trip members.",
              },
              {
                icon: <ShieldCheck className="w-5 h-5 text-sky-400" />,
                title: "Verified B2B Onboarding",
                desc: "Every partner hotel supplies business license, GST registration, and verified map coordinates before listing.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-3xl border border-white/10 bg-[#0A0E14] p-7 space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                  {item.icon}
                </div>
                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ==========================================
            CLOSING CTA
        ========================================== */}
        <section className="py-28 px-6 border-t border-white/10 bg-[#04060A] text-center">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white mb-6">
              Travel with confidence.
            </h2>
            <p className="text-lg text-zinc-400 mb-10">
              Start planning in an isolated, verified workspace built from the ground up for group trust.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/?auth=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white text-zinc-950 hover:bg-emerald-400 px-9 py-4 text-base font-extrabold transition-all shadow-[0_0_32px_rgba(255,255,255,0.18)]"
              >
                Deploy Workspace <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/infrastructure"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-white/20 hover:bg-white/10 text-white px-8 py-4 text-base font-semibold transition-colors"
              >
                View Infrastructure
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
