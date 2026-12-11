"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PitstopVectorIcon from "./PitstopVectorIcon";
import { PitstopCategory } from "../lib/adaptiveTypes";
import { PITSTOP_CATEGORY_META } from "../lib/pitstopMeta";
import {
  ArrowRight,
  CloudOff,
  GitBranch,
  HeartPulse,
  LifeBuoy,
  Radio,
  ShieldCheck,
  Wallet,
} from "lucide-react";

interface HubTrip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

const HERO_PITSTOP_TILES: Array<{ category: PitstopCategory; title: string }> = [
  { category: "toilet", title: "Restrooms" },
  { category: "pharmacy", title: "Pharmacies" },
  { category: "atm", title: "ATMs & Cash" },
  { category: "drinking_water", title: "Drinking Water" },
];

const SECONDARY_PITSTOP_ITEMS: Array<{
  category: PitstopCategory | "all";
  label: string;
}> = [
  { category: "accessible_toilet", label: "Accessible WC" },
  { category: "charging", label: "Phone Charging" },
  { category: "ev_charging", label: "EV Stations" },
  { category: "fuel", label: "Fuel Pumps" },
  { category: "hospital", label: "Hospitals" },
  { category: "luggage_storage", label: "Luggage Drop" },
  { category: "parking", label: "Parking" },
  { category: "wifi", label: "Public Wi-Fi" },
  { category: "rest_area", label: "Rest Lounges" },
  { category: "baby_changing", label: "Baby Care" },
  { category: "vehicle_repair", label: "Car Repair" },
  { category: "all", label: "All Stops Map" },
];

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

  const SIMPLE_TRIP_TOOLS = [
    {
      name: "Live Day View",
      desc: "Up-next schedule, weather, and who is ready to leave",
      tab: "now",
      icon: Radio,
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
    },
    {
      name: "Rescue My Plan",
      desc: "Rebalance schedules smoothly when trains or weather delay you",
      tab: "rescue",
      icon: LifeBuoy,
      color: "text-rose-500 bg-rose-500/10",
    },
    {
      name: "Trip Health & Comfort",
      desc: "Check transfer buffers, venue hours, and walking comfort",
      tab: "reality",
      icon: HeartPulse,
      color: "text-sky-500 bg-sky-500/10",
    },
    {
      name: "Budgets & Free Cancels",
      desc: "Private spending caps, refund deadlines, and split agreements",
      tab: "fairtrip",
      icon: Wallet,
      color: "text-amber-500 bg-amber-500/10",
    },
    {
      name: "Split Into Subgroups",
      desc: "Let crew explore separate spots and reunite cleanly for dinner",
      tab: "branches",
      icon: GitBranch,
      color: "text-violet-500 bg-violet-500/10",
    },
    {
      name: "Offline Travel Pack",
      desc: "Save tickets, queue offline expenses, and print emergency QR",
      tab: "offline",
      icon: CloudOff,
      color: "text-teal-500 bg-teal-500/10",
    },
  ];

  return (
    <section className="mb-14 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* 1. MakeMyTrip-Inspired Essential Stops Grid (AERO Pitstop) */}
      <div className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">
              Essential Stops Nearby
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Tap any essential stop to view verified pins and walking directions.
            </p>
          </div>
          <Link
            href="/pitstop"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 shrink-0"
          >
            Full Map <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 4 Prominent Top Category Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {HERO_PITSTOP_TILES.map((item) => {
            const meta = PITSTOP_CATEGORY_META[item.category];
            return (
              <Link
                key={item.category}
                href={`/pitstop?category=${item.category}`}
                className="group rounded-2xl bg-white dark:bg-zinc-950/85 border border-zinc-200/90 dark:border-white/10 p-5 flex flex-col items-center justify-center gap-2.5 shadow-sm hover:shadow-md hover:border-emerald-500/40 hover:-translate-y-0.5 transition-all text-center"
              >
                <PitstopVectorIcon
                  category={meta.id}
                  className="h-12 w-12 text-zinc-800 dark:text-zinc-100 group-hover:scale-105 transition-transform"
                />
                <span className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white tracking-tight">
                  {item.title}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Sleek Grouped 4-Column Secondary Stops Card */}
        <div className="rounded-3xl bg-white dark:bg-zinc-950/85 border border-zinc-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-y-5 gap-x-3">
            {SECONDARY_PITSTOP_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={`/pitstop?category=${item.category}`}
                className="group flex flex-col items-center text-center gap-2 rounded-2xl p-2 hover:bg-zinc-50 dark:hover:bg-white/5 transition-colors"
              >
                <PitstopVectorIcon
                  category={item.category}
                  className="h-10 w-10 text-zinc-800 dark:text-zinc-100 group-hover:scale-105 transition-transform"
                />
                <span className="text-xs sm:text-[13px] font-medium text-zinc-700 dark:text-zinc-300 leading-snug">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Prominent AERO Guardian Safety Card */}
      <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-r from-emerald-500/[0.08] via-white to-white dark:from-emerald-950/35 dark:via-zinc-950 dark:to-zinc-950 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white tracking-tight">
              AERO Guardian Safety Check-Ins
            </h3>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              Add trusted family contacts, tap to confirm safe arrival, or share a temporary status link you can revoke anytime.
            </p>
          </div>
        </div>

        <Link
          href="/guardian"
          className="px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold hover:bg-emerald-500 hover:text-zinc-950 transition-colors flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          Open Guardian <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 3. Simple, Plain-English Trip Tools */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white tracking-tight">
              Trip Planning &amp; Protection Tools
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Jump straight to what you need for your selected trip — no hunting through menus.
            </p>
          </div>

          {trips.length > 0 && (
            <select
              aria-label="Choose trip for quick tools"
              value={activeTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:border-emerald-500 self-start sm:self-auto"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  For: {t.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {SIMPLE_TRIP_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.name}
                type="button"
                onClick={() => openTripTool(tool.tab)}
                className="text-left rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/75 hover:border-emerald-500/40 hover:-translate-y-0.5 p-4 transition-all shadow-sm flex items-start gap-3.5 group"
              >
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${tool.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-zinc-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {tool.name}
                    </p>
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {tool.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
