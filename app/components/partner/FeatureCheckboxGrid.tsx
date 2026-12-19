"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { type FeatureOption } from "../../lib/hotelFeatures";
import AmenityIcon from "./AmenityIcon";

interface FeatureCheckboxGridProps {
  options: FeatureOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  title?: string;
  subtitle?: string;
  columnsClass?: string;
  searchable?: boolean;
}

export default function FeatureCheckboxGrid({
  options,
  selected,
  onChange,
  title,
  subtitle,
  columnsClass = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  searchable = false,
}: FeatureCheckboxGridProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const toggle = (label: string) => {
    if (selected.includes(label)) {
      onChange(selected.filter((item) => item !== label));
    } else {
      onChange([...selected, label]);
    }
  };

  const selectAllVisible = () => {
    const merged = new Set([...selected, ...filtered.map((o) => o.label)]);
    onChange(Array.from(merged));
  };

  const clearAll = () => {
    onChange([]);
  };

  return (
    <div className="space-y-3.5 min-w-0">
      {(title || searchable || selected.length > 0) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
          <div className="min-w-0">
            {title && (
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                  {title}
                </h4>
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-black text-emerald-400">
                  {selected.length} selected
                </span>
              </div>
            )}
            {subtitle && (
              <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {searchable && (
              <div className="relative flex-1 sm:flex-initial min-w-[140px]">
                <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter..."
                  className="pl-8 pr-3 py-1.5 w-full sm:w-44 bg-zinc-950 border border-zinc-800 rounded-full text-xs text-white placeholder-zinc-600 focus:border-emerald-500 outline-none"
                />
              </div>
            )}
            <button
              type="button"
              onClick={selectAllVisible}
              className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 hover:text-emerald-300 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 cursor-pointer whitespace-nowrap"
            >
              Select All
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:text-white px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-700 cursor-pointer whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      <div className={`grid w-full min-w-0 ${columnsClass} gap-2 sm:gap-2.5`}>
        {filtered.map((opt) => {
          const isChecked = selected.includes(opt.label);
          return (
            <button
              key={opt.id}
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() => toggle(opt.label)}
              className={`group w-full min-w-0 flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                isChecked
                  ? "bg-emerald-500/12 border-emerald-500/50 text-white shadow-[0_0_16px_rgba(16,185,129,0.12)]"
                  : "bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-900"
              }`}
            >
              <div
                className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                  isChecked
                    ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 group-hover:text-zinc-200"
                }`}
              >
                <AmenityIcon iconKey={opt.icon} className="h-4 w-4" />
              </div>

              <span className="text-xs font-bold leading-snug flex-1 min-w-0 break-words">
                {opt.label}
              </span>

              <div
                className={`h-5 w-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                  isChecked
                    ? "bg-emerald-500 border-emerald-400 text-zinc-950"
                    : "bg-zinc-900 border-zinc-700 text-transparent"
                }`}
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

