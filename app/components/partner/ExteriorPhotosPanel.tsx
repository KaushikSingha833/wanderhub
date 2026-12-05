/* eslint-disable @next/next/no-img-element */
"use client";

import React from "react";
import { Building2, CheckCircle2, Image as ImageIcon, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";

interface ExteriorPhotosPanelProps {
  images: string[];
  onChange: (next: string[]) => void;
  onSave: () => void;
  isSaving: boolean;
  savedNotice?: string;
}

/**
 * B2B partner panel for configuring outdoor/facade photos shown on the traveler hotel hero & search cards.
 */
export default function ExteriorPhotosPanel({
  images,
  onChange,
  onSave,
  isSaving,
  savedNotice,
}: ExteriorPhotosPanelProps) {
  const previewUrls = images.map((u) => u.trim()).filter(Boolean);

  return (
    <div className="bg-zinc-900/50 backdrop-blur-xl p-6 md:p-8 rounded-[2.25rem] border border-zinc-800 shadow-2xl mb-10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-6 border-b border-zinc-800">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-xl font-black text-white tracking-tight">
                Hotel Exterior &amp; Outdoor Gallery
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                <Sparkles className="h-3 w-3" /> Public Hero Cover
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed max-w-2xl">
              Upload outside views of your building, entrance, pool, or grounds. These appear on your property hero banner and search card instead of indoor room photos.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] uppercase tracking-widest px-7 py-3.5 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] disabled:opacity-50 cursor-pointer shrink-0 active:scale-95"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {isSaving ? "Saving..." : "Save Exterior Gallery"}
        </button>
      </div>

      {savedNotice && (
        <div className="mb-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* URL Inputs */}
        <div className="lg:col-span-7 space-y-3">
          {images.map((url, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <div className="h-12 w-14 rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden shrink-0 flex items-center justify-center">
                {url.trim() ? (
                  <img
                    src={url.trim()}
                    alt={`Exterior ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-4 w-4 text-zinc-600" />
                )}
              </div>

              <div className="relative flex-1">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => {
                    const updated = [...images];
                    updated[idx] = e.target.value;
                    onChange(updated);
                  }}
                  placeholder={
                    idx === 0
                      ? "Primary Exterior Photo URL (Facade / Entrance)"
                      : `Outdoor Photo URL #${idx + 1} (Pool / Grounds / Night View)`
                  }
                  className="w-full px-4 py-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-medium text-white placeholder-zinc-600"
                />
              </div>

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange(images.filter((_, i) => i !== idx))}
                  className="h-12 w-12 flex items-center justify-center bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-zinc-950 border border-rose-500/20 rounded-2xl transition-colors shrink-0 cursor-pointer"
                  title="Remove photo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => onChange([...images, ""])}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-400 hover:text-emerald-300 pt-1 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Another Outdoor Photo
          </button>
        </div>

        {/* Live Preview Mosaic */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Live Hero Preview
            </span>
            <span className="text-[10px] font-mono text-emerald-400">
              {previewUrls.length} {previewUrls.length === 1 ? "photo" : "photos"} set
            </span>
          </div>

          {previewUrls.length === 0 ? (
            <div className="h-36 rounded-xl border border-dashed border-zinc-800 flex flex-col items-center justify-center text-center px-4">
              <ImageIcon className="h-6 w-6 text-zinc-600 mb-2" />
              <p className="text-xs font-semibold text-zinc-400">
                No outdoor photos added yet
              </p>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                Paste a URL on the left to preview your exterior banner.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {previewUrls.slice(0, 3).map((src, i) => (
                <div
                  key={src + i}
                  className={`relative rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 ${
                    i === 0 ? "col-span-2 h-36" : "h-36"
                  }`}
                >
                  <img src={src} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 rounded-full bg-black/75 border border-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                    {i === 0 ? "Main Cover" : `#${i + 1}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

