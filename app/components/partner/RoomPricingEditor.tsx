"use client";

import { useState } from "react";
import { CalendarRange, Layers, Percent, Plus, Trash2, TrendingUp } from "lucide-react";
import { type PeakRateRange, type RoomPricingRules } from "../../lib/hotelPricing";

interface RoomPricingEditorProps {
  totalUnits: number;
  onTotalUnitsChange: (val: number) => void;
  pricingRules: RoomPricingRules;
  onPricingRulesChange: (next: RoomPricingRules) => void;
}

export default function RoomPricingEditor({
  totalUnits,
  onTotalUnitsChange,
  pricingRules,
  onPricingRulesChange,
}: RoomPricingEditorProps) {
  const [peakLabel, setPeakLabel] = useState("");
  const [peakStart, setPeakStart] = useState("");
  const [peakEnd, setPeakEnd] = useState("");
  const [peakPrice, setPeakPrice] = useState("");

  const peakRates = Array.isArray(pricingRules.peakRates) ? pricingRules.peakRates : [];

  const updateField = <K extends keyof RoomPricingRules>(
    key: K,
    raw: string
  ) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      const next = { ...pricingRules };
      delete next[key];
      onPricingRulesChange(next);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) return;
    onPricingRulesChange({ ...pricingRules, [key]: num });
  };

  const addPeakRate = () => {
    const price = Number(peakPrice);
    if (!peakStart || !peakEnd || !Number.isFinite(price) || price <= 0) return;
    if (peakEnd < peakStart) return;
    const item: PeakRateRange = {
      id: `${Date.now()}`,
      label: peakLabel.trim() || "Peak / Festival Rate",
      startDate: peakStart,
      endDate: peakEnd,
      price,
    };
    onPricingRulesChange({
      ...pricingRules,
      peakRates: [...peakRates, item],
    });
    setPeakLabel("");
    setPeakStart("");
    setPeakEnd("");
    setPeakPrice("");
  };

  const removePeakRate = (id: string) => {
    onPricingRulesChange({
      ...pricingRules,
      peakRates: peakRates.filter((p) => p.id !== id),
    });
  };

  return (
    <div className="space-y-5 pt-4 border-t border-zinc-800/80">
      <div className="flex items-center gap-2">
        <TrendingUp className="h-4 w-4 text-emerald-400" />
        <h4 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
          Units, Weekend Pricing &amp; Discounts
        </h4>
      </div>

      {/* Total Units + Weekend Price */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">
            <Layers className="h-3 w-3 text-sky-400" /> Total Identical Units
          </label>
          <input
            type="number"
            min={1}
            max={200}
            value={totalUnits}
            onChange={(e) => onTotalUnitsChange(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-bold text-white"
          />
          <p className="text-[10px] text-zinc-500 mt-1 ml-1">
            e.g. 5 identical Deluxe Rooms
          </p>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">
            <TrendingUp className="h-3 w-3 text-amber-400" /> Weekend Rate (Fri–Sun, INR)
          </label>
          <input
            type="number"
            min={0}
            value={pricingRules.weekendPrice ?? ""}
            onChange={(e) => updateField("weekendPrice", e.target.value)}
            placeholder="Optional (same as base)"
            className="w-full px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-bold text-white placeholder-zinc-600"
          />
        </div>
      </div>

      {/* Long-stay & Group Discounts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <Percent className="h-3 w-3" /> Long-Stay Discount
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[9px] text-zinc-500 font-bold uppercase mb-1">
                Min Nights
              </label>
              <input
                type="number"
                min={2}
                value={pricingRules.longStayMinNights ?? ""}
                onChange={(e) => updateField("longStayMinNights", e.target.value)}
                placeholder="3"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[9px] text-zinc-500 font-bold uppercase mb-1">
                Discount %
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={pricingRules.longStayDiscountPct ?? ""}
                onChange={(e) => updateField("longStayDiscountPct", e.target.value)}
                placeholder="10"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-2.5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-sky-400 flex items-center gap-1.5">
            <Percent className="h-3 w-3" /> Group Discount
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[9px] text-zinc-500 font-bold uppercase mb-1">
                Min Guests
              </label>
              <input
                type="number"
                min={2}
                value={pricingRules.groupMinGuests ?? ""}
                onChange={(e) => updateField("groupMinGuests", e.target.value)}
                placeholder="4"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[9px] text-zinc-500 font-bold uppercase mb-1">
                Discount %
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={pricingRules.groupDiscountPct ?? ""}
                onChange={(e) => updateField("groupDiscountPct", e.target.value)}
                placeholder="10"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Seasonal / Peak Dates */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3.5 space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
          <CalendarRange className="h-3.5 w-3.5" /> Seasonal / Peak Date Rates
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={peakLabel}
            onChange={(e) => setPeakLabel(e.target.value)}
            placeholder="Label (e.g. New Year Eve)"
            className="px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white placeholder-zinc-600 outline-none focus:border-emerald-500"
          />
          <input
            type="number"
            min={1}
            value={peakPrice}
            onChange={(e) => setPeakPrice(e.target.value)}
            placeholder="Rate / night (INR)"
            className="px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white placeholder-zinc-600 outline-none focus:border-emerald-500"
          />
          <input
            type="date"
            value={peakStart}
            onChange={(e) => setPeakStart(e.target.value)}
            className="px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500 [color-scheme:dark]"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={peakEnd}
              onChange={(e) => setPeakEnd(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500 [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={addPeakRate}
              disabled={!peakStart || !peakEnd || !peakPrice || peakEnd < peakStart}
              className="px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {peakRates.length > 0 && (
          <div className="space-y-2 pt-1">
            {peakRates.map((pr) => (
              <div
                key={pr.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-white">{pr.label}</span>
                  <span className="text-zinc-500 ml-2 font-mono text-[11px]">
                    {pr.startDate} → {pr.endDate}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-black text-amber-400">
                    ₹{pr.price.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePeakRate(pr.id)}
                    className="h-7 w-7 rounded-lg bg-zinc-800 hover:bg-rose-500 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                    title="Remove peak rate"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

