"use client";

import { useEffect, useState } from "react";
import { CloudSun, Loader2, Plus, Sparkles, X } from "lucide-react";

export interface SuggestedPackingItem {
  name: string;
  category: string;
  reason: string;
}

export default function PackingSuggestionsModal({
  isOpen,
  tripTitle,
  startDate,
  endDate,
  existingItemNames,
  onAddItems,
  onClose,
}: {
  isOpen: boolean;
  tripTitle: string;
  startDate: string;
  endDate: string;
  existingItemNames: string[];
  onAddItems: (items: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [weatherSummary, setWeatherSummary] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestedPackingItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const fetchSuggestions = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/packing-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripTitle,
          startDate,
          endDate,
          existingItems: existingItemNames,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not generate packing suggestions.");
        return;
      }
      const list: SuggestedPackingItem[] = Array.isArray(data.items)
        ? data.items
        : [];
      setWeatherSummary(data.weatherSummary || "");
      setSuggestions(list);
      setSelected(new Set(list.map((i) => i.name)));
    } catch {
      setErrorMsg("Failed to fetch packing suggestions.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSuggestions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleItem = (name: string) => {
    const next = new Set(selected);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelected(next);
  };

  const handleConfirmAdd = async () => {
    if (selected.size === 0 || isAdding) return;
    setIsAdding(true);
    try {
      await onAddItems(Array.from(selected));
      onClose();
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-zinc-900/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={() => {
        if (!isAdding) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-zinc-950 rounded-[2.5rem] p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 animate-in zoom-in-95 duration-200 relative max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isAdding}
          className="absolute top-6 right-6 p-2 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-8 mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-widest mb-2.5">
            <Sparkles className="h-3 w-3" /> Smart Weather Packing
          </div>
          <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
            Pack for {tripTitle}
          </h3>
          {weatherSummary && (
            <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1.5 flex items-center gap-1.5">
              <CloudSun className="h-4 w-4 text-emerald-500 shrink-0" />
              {weatherSummary}
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-2 my-2">
          {isLoading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-7 w-7 text-emerald-500 animate-spin" />
              <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                Checking weather & crafting list...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm font-semibold text-rose-500">{errorMsg}</p>
              <button
                type="button"
                onClick={fetchSuggestions}
                className="px-5 py-2 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest"
              >
                Retry
              </button>
            </div>
          ) : suggestions.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              Your checklist already covers the recommended essentials!
            </p>
          ) : (
            suggestions.map((item) => {
              const isChecked = selected.has(item.name);
              return (
                <div
                  key={item.name}
                  onClick={() => toggleItem(item.name)}
                  className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                    isChecked
                      ? "bg-emerald-500/[0.08] border-emerald-500/30"
                      : "bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="mt-1 h-4 w-4 accent-emerald-500 rounded cursor-pointer shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {item.name}
                      </p>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {item.reason}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!isLoading && !errorMsg && suggestions.length > 0 && (
          <div className="pt-4 mt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                if (selected.size === suggestions.length) setSelected(new Set());
                else setSelected(new Set(suggestions.map((s) => s.name)));
              }}
              className="text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              {selected.size === suggestions.length ? "Deselect All" : "Select All"}
            </button>

            <button
              type="button"
              onClick={handleConfirmAdd}
              disabled={selected.size === 0 || isAdding}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 shadow-[0_0_15px_rgba(16,185,129,0.25)]"
            >
              {isAdding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add Selected ({selected.size})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

