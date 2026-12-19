"use client";

import { useMemo } from "react";
import {
  ArrowRight,
  BedDouble,
  BellRing,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  IndianRupee,
  LogIn,
  LogOut,
  Percent,
  Sparkles,
  Tag,
  TrendingUp,
} from "lucide-react";

export interface OverviewRoom {
  id: string;
  name: string;
  price: number;
  totalUnits?: number;
}

export interface OverviewBooking {
  id: string;
  roomId: string;
  roomName: string;
  customerName: string;
  customerEmail: string;
  checkIn: string;
  checkOut: string;
  arrivalTime?: string;
  departureTime?: string;
  guests: number;
  totalPriceBase: number;
  status: string;
  stayStatus?: "upcoming" | "checked_in" | "checked_out";
  createdAt?: { toMillis?: () => number; toDate?: () => Date } | Date | null;
  extensionRequest?: {
    requestedCheckOut: string;
    extraPriceBase: number;
    status: "Pending" | "Declined";
  };
}

interface OverviewPanelProps {
  rooms: OverviewRoom[];
  bookings: OverviewBooking[];
  symbol: string;
  convert: (val: number) => number;
  onNavigateTab: (tab: string) => void;
  onCheckIn: (bookingId: string) => void;
  onCheckOut: (bookingId: string) => void;
}

function bookingCreatedMs(createdAt: OverviewBooking["createdAt"]): number {
  if (!createdAt) return 0;
  if (createdAt instanceof Date) return createdAt.getTime();
  if (typeof createdAt.toMillis === "function") return createdAt.toMillis();
  if (typeof createdAt.toDate === "function") return createdAt.toDate().getTime();
  return 0;
}

export default function OverviewPanel({
  rooms,
  bookings,
  symbol,
  convert,
  onNavigateTab,
  onCheckIn,
  onCheckOut,
}: OverviewPanelProps) {
  const analytics = useMemo(() => {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const currentMonthKey = todayIso.slice(0, 7);

    const activePaid = bookings.filter(
      (b) => b.status === "Confirmed" || b.status === "Approved"
    );

    const totalRevenueBase = activePaid.reduce(
      (sum, b) => sum + (Number(b.totalPriceBase) || 0),
      0
    );

    const monthRevenueBase = activePaid
      .filter((b) => {
        const ms = bookingCreatedMs(b.createdAt);
        const createdIso = ms > 0 ? new Date(ms).toISOString().slice(0, 7) : b.checkIn.slice(0, 7);
        return createdIso === currentMonthKey || b.checkIn.slice(0, 7) === currentMonthKey;
      })
      .reduce((sum, b) => sum + (Number(b.totalPriceBase) || 0), 0);

    const todayRevenueBase = activePaid
      .filter((b) => {
        const ms = bookingCreatedMs(b.createdAt);
        const createdIso = ms > 0 ? new Date(ms).toISOString().slice(0, 10) : "";
        return createdIso === todayIso || b.checkIn === todayIso;
      })
      .reduce((sum, b) => sum + (Number(b.totalPriceBase) || 0), 0);

    const totalUnits = Math.max(
      1,
      rooms.reduce((sum, r) => sum + Math.max(1, Number(r.totalUnits) || 1), 0)
    );

    const occupiedToday = activePaid.filter((b) => {
      if (b.stayStatus === "checked_out") return false;
      if (b.stayStatus === "checked_in") return true;
      return b.checkIn <= todayIso && b.checkOut > todayIso;
    }).length;

    const occupancyPct =
      rooms.length === 0 ? 0 : Math.min(100, Math.round((occupiedToday / totalUnits) * 100));

    const checkInsToday = activePaid.filter(
      (b) => b.checkIn === todayIso && b.stayStatus !== "checked_out"
    );
    const checkOutsToday = activePaid.filter(
      (b) => b.checkOut === todayIso && b.stayStatus !== "checked_out"
    );

    const pendingApprovals = bookings.filter((b) => b.status === "Pending").length;
    const pendingExtensions = bookings.filter(
      (b) => b.extensionRequest?.status === "Pending"
    ).length;

    // Top room by revenue
    const roomRevenue = new Map<string, { name: string; revenue: number; count: number }>();
    for (const b of activePaid) {
      const prev = roomRevenue.get(b.roomId) || { name: b.roomName, revenue: 0, count: 0 };
      prev.revenue += Number(b.totalPriceBase) || 0;
      prev.count += 1;
      roomRevenue.set(b.roomId, prev);
    }
    const topRoom =
      Array.from(roomRevenue.values()).sort((a, b) => b.revenue - a.revenue)[0] || null;

    // 6-month revenue chart
    const months: Array<{ key: string; label: string; revenue: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const label = dt.toLocaleDateString("en-US", { month: "short" });
      const rev = activePaid
        .filter((b) => {
          const checkInKey = (b.checkIn || "").slice(0, 7);
          return checkInKey === key;
        })
        .reduce((sum, b) => sum + (Number(b.totalPriceBase) || 0), 0);
      months.push({ key, label, revenue: rev });
    }
    const maxMonthRev = Math.max(1, ...months.map((m) => m.revenue));

    return {
      totalRevenueBase,
      monthRevenueBase,
      todayRevenueBase,
      totalUnits,
      occupiedToday,
      occupancyPct,
      checkInsToday,
      checkOutsToday,
      pendingApprovals,
      pendingExtensions,
      topRoom,
      activePaidCount: activePaid.length,
      months,
      maxMonthRev,
    };
  }, [rooms, bookings]);

  const fmt = (base: number) =>
    `${symbol}${convert(base).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 min-w-0">
      {/* Pending Action Alert */}
      {(analytics.pendingApprovals > 0 || analytics.pendingExtensions > 0) && (
        <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-white">Action Needed</p>
              <p className="text-xs text-amber-200/80 mt-0.5 leading-relaxed">
                {analytics.pendingApprovals > 0 &&
                  `${analytics.pendingApprovals} pending reservation${
                    analytics.pendingApprovals === 1 ? "" : "s"
                  }`}
                {analytics.pendingApprovals > 0 && analytics.pendingExtensions > 0 ? " · " : ""}
                {analytics.pendingExtensions > 0 &&
                  `${analytics.pendingExtensions} stay extension request${
                    analytics.pendingExtensions === 1 ? "" : "s"
                  }`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigateTab(analytics.pendingApprovals > 0 ? "inbox" : "requests")
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[10px] uppercase tracking-widest px-5 py-3 transition-colors cursor-pointer shrink-0"
          >
            Review Now <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-zinc-900/50 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-zinc-800 hover:border-emerald-500/30 transition-colors min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <IndianRupee className="h-5 w-5" />
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            This Month Revenue
          </p>
          <p className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1 break-words">
            {fmt(analytics.monthRevenueBase)}
          </p>
          <p className="text-[11px] text-emerald-400 font-semibold mt-1">
            Today: {fmt(analytics.todayRevenueBase)}
          </p>
        </div>

        <div className="bg-zinc-900/50 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-zinc-800 hover:border-sky-500/30 transition-colors min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center text-sky-400">
              <Percent className="h-5 w-5" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Live
            </span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Occupancy Rate
          </p>
          <p className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1">
            {analytics.occupancyPct}%
          </p>
          <p className="text-[11px] text-zinc-400 font-semibold mt-1">
            {analytics.occupiedToday} of {analytics.totalUnits} unit
            {analytics.totalUnits === 1 ? "" : "s"} occupied
          </p>
        </div>

        <div className="bg-zinc-900/50 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-zinc-800 hover:border-zinc-700 transition-colors min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="h-10 w-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            </span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Total Revenue (0% Fee)
          </p>
          <p className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-1 break-words">
            {fmt(analytics.totalRevenueBase)}
          </p>
          <p className="text-[11px] text-zinc-400 font-semibold mt-1">
            {analytics.activePaidCount} confirmed booking
            {analytics.activePaidCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="bg-zinc-950 p-5 sm:p-6 rounded-3xl border border-zinc-800 relative overflow-hidden min-w-0">
          <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <span className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mb-3">
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Top Performing Room
            </p>
            <p className="text-lg font-black text-white tracking-tight mt-1 truncate">
              {analytics.topRoom ? analytics.topRoom.name : "No bookings yet"}
            </p>
            <p className="text-[11px] text-emerald-400 font-semibold mt-1">
              {analytics.topRoom
                ? `${fmt(analytics.topRoom.revenue)} · ${analytics.topRoom.count} stay${
                    analytics.topRoom.count === 1 ? "" : "s"
                  }`
                : `${rooms.length} room${rooms.length === 1 ? "" : "s"} listed`}
            </p>
          </div>
        </div>
      </div>

      {/* Revenue Chart + Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6">
        <div className="xl:col-span-8 bg-zinc-900/40 backdrop-blur-xl rounded-3xl border border-zinc-800 p-5 sm:p-7 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                6-Month Booking Revenue
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Confirmed stays grouped by check-in month
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              0% Commission
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-48 pt-4">
            {analytics.months.map((m) => {
              const pct = m.revenue > 0 ? Math.max(8, Math.round((m.revenue / analytics.maxMonthRev) * 100)) : 4;
              return (
                <div key={m.key} className="flex flex-col items-center h-full justify-end gap-2 min-w-0">
                  <span className="text-[9px] sm:text-[10px] font-mono font-bold text-zinc-400 truncate max-w-full">
                    {m.revenue > 0 ? fmt(m.revenue) : "—"}
                  </span>
                  <div className="w-full max-w-[52px] h-32 bg-zinc-950 rounded-xl border border-zinc-800/80 flex items-end overflow-hidden p-1">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${
                        m.revenue > 0
                          ? "bg-gradient-to-t from-emerald-600 to-emerald-400"
                          : "bg-zinc-800/60"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-4 bg-zinc-900/40 backdrop-blur-xl rounded-3xl border border-zinc-800 p-5 sm:p-7 flex flex-col justify-between gap-4 min-w-0">
          <div>
            <h3 className="text-lg font-black text-white tracking-tight mb-1">
              Quick Actions
            </h3>
            <p className="text-xs text-zinc-500">Jump straight into daily hotel ops.</p>
          </div>
          <div className="grid grid-cols-1 gap-2.5">
            {[
              { tab: "inventory", label: "Manage Rooms & Pricing", icon: BedDouble, accent: "text-emerald-400" },
              { tab: "status", label: "Block Dates / Blackout", icon: CalendarX2, accent: "text-rose-400" },
              { tab: "deals", label: "Promo Codes & Add-Ons", icon: Tag, accent: "text-amber-400" },
              { tab: "requests", label: "Check-In / Live Ops", icon: CalendarCheck2, accent: "text-sky-400" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onNavigateTab(item.tab)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 hover:border-emerald-500/40 text-left transition-all cursor-pointer group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${item.accent}`} />
                    <span className="text-xs font-bold text-white truncate">{item.label}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Today's Arrivals & Departures */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <div className="bg-zinc-900/40 backdrop-blur-xl rounded-3xl border border-zinc-800 p-5 sm:p-7 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <LogIn className="h-4 w-4 text-emerald-400" /> Today&apos;s Check-Ins
            </h3>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-400">
              {analytics.checkInsToday.length}
            </span>
          </div>
          {analytics.checkInsToday.length === 0 ? (
            <p className="text-xs text-zinc-500 bg-zinc-950/60 border border-dashed border-zinc-800 rounded-2xl p-6 text-center">
              No scheduled arrivals today.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.checkInsToday.map((b) => (
                <div
                  key={b.id}
                  className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{b.customerName}</p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {b.roomName} · {b.guests} guest{b.guests === 1 ? "" : "s"} · {b.arrivalTime || "14:00"}
                    </p>
                  </div>
                  {b.stayStatus === "checked_in" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-400 shrink-0 self-start sm:self-center">
                      <CheckCircle2 className="h-3 w-3" /> Checked In
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCheckIn(b.id)}
                      className="rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 px-4 py-2 text-[10px] font-black uppercase tracking-widest cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Check In
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-zinc-900/40 backdrop-blur-xl rounded-3xl border border-zinc-800 p-5 sm:p-7 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
              <LogOut className="h-4 w-4 text-rose-400" /> Today&apos;s Check-Outs
            </h3>
            <span className="rounded-full bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 text-[10px] font-black text-rose-400">
              {analytics.checkOutsToday.length}
            </span>
          </div>
          {analytics.checkOutsToday.length === 0 ? (
            <p className="text-xs text-zinc-500 bg-zinc-950/60 border border-dashed border-zinc-800 rounded-2xl p-6 text-center">
              No scheduled departures today.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.checkOutsToday.map((b) => (
                <div
                  key={b.id}
                  className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{b.customerName}</p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {b.roomName} · Checkout {b.departureTime || "11:00"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCheckOut(b.id)}
                    className="rounded-full bg-rose-500/15 hover:bg-rose-500 hover:text-white border border-rose-500/30 text-rose-400 px-4 py-2 text-[10px] font-black uppercase tracking-widest cursor-pointer transition-colors shrink-0 self-start sm:self-center"
                  >
                    Check Out
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

