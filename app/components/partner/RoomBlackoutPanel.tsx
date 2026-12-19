"use client";

import { useState } from "react";
import { CalendarX2, Loader2, Plus, Trash2, X } from "lucide-react";
import { type BlockedDateRange } from "../../lib/hotelPricing";

interface RoomBlackoutModalProps {
  roomName: string;
  totalUnits: number;
  blockedDates: BlockedDateRange[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (next: BlockedDateRange[]) => Promise<void>;
}

export default function RoomBlackoutModal({
  roomName,
  totalUnits,
  blockedDates,
  isSaving,
  onClose,
  onSave,
}: RoomBlackoutModalProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("Maintenance / Walk-in");
  const [unitsBlocked, setUnitsBlocked] = useState(1);

  const safeMax = Math.max(1, totalUnits);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || endDate < startDate) return;
    const entry: BlockedDateRange = {
      id: `blk_${Date.now()}`,
      startDate,
      endDate,
      reason: reason.trim() || "Blocked by owner",
      unitsBlocked: Math.min(safeMax, Math.max(1, unitsBlocked)),
    };
    await onSave([...blockedDates, entry]);
    setStartDate("");
    setEndDate("");
    setUnitsBlocked(1);
  };

  const handleRemove = async (id: string) => {
    await onSave(blockedDates.filter((b) => b.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-zinc-800 bg-zinc-950 p-5 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="h-10 w-10 rounded-xl bg-rose-500/15 border border-rose-500/25 text-rose-400 flex items-center justify-center shrink-0">
              <CalendarX2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-black text-white tracking-tight truncate">
                Block Dates · {roomName}
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Prevent online bookings during maintenance, walk-ins, or offline stays. ({safeMax} total unit{safeMax === 1 ? "" : "s"})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                From Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500 [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                To Date
              </label>
              <input
                type="date"
                required
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500 [color-scheme:dark]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                Reason
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Maintenance, walk-in, renovation..."
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                Units (max {safeMax})
              </label>
              <input
                type="number"
                min={1}
                max={safeMax}
                value={unitsBlocked}
                onChange={(e) =>
                  setUnitsBlocked(Math.min(safeMax, Math.max(1, Number(e.target.value) || 1)))
                }
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving || !startDate || !endDate || endDate < startDate}
            className="w-full py-3 rounded-full bg-rose-500 hover:bg-rose-400 text-white text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Block Selected Dates
          </button>
        </form>

        <div className="space-y-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Active Blocked Ranges ({blockedDates.length})
          </p>
          {blockedDates.length === 0 ? (
            <p className="text-xs text-zinc-500 rounded-2xl border border-dashed border-zinc-800 p-5 text-center">
              No dates are blocked. All {safeMax} unit{safeMax === 1 ? "" : "s"} are open for booking.
            </p>
          ) : (
            blockedDates.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white font-mono">
                    {b.startDate} → {b.endDate}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {b.reason} · {b.unitsBlocked} unit{b.unitsBlocked === 1 ? "" : "s"} blocked
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleRemove(b.id)}
                  className="h-8 w-8 rounded-full bg-zinc-800 hover:bg-rose-500 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                  title="Unblock dates"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

