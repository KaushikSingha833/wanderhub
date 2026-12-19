"use client";

import {
  AlignLeft,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  CANCELLATION_POLICY_OPTIONS,
  HOTEL_AMENITIES,
  type HotelBookingPolicy,
} from "../../lib/hotelFeatures";
import FeatureCheckboxGrid from "./FeatureCheckboxGrid";

interface HotelDetailsPanelProps {
  description: string;
  onDescriptionChange: (val: string) => void;
  amenities: string[];
  onAmenitiesChange: (next: string[]) => void;
  bookingPolicy: HotelBookingPolicy;
  onBookingPolicyChange: (next: HotelBookingPolicy) => void;
  onSave: () => void;
  isSaving: boolean;
  savedNotice?: string;
}

const POLICY_TOGGLES: Array<{
  key: keyof Pick<
    HotelBookingPolicy,
    | "idProofRequired"
    | "unmarriedCouplesAllowed"
    | "petsAllowed"
    | "smokingAllowed"
    | "childrenAllowed"
  >;
  label: string;
  hint: string;
}> = [
  {
    key: "idProofRequired",
    label: "Govt. ID Required",
    hint: "Aadhaar / Passport / DL needed at check-in",
  },
  {
    key: "unmarriedCouplesAllowed",
    label: "Unmarried Couples Allowed",
    hint: "Adults with valid ID welcome",
  },
  {
    key: "childrenAllowed",
    label: "Children Welcome",
    hint: "Family-friendly stay",
  },
  {
    key: "petsAllowed",
    label: "Pets Allowed",
    hint: "Guests may bring pets",
  },
  {
    key: "smokingAllowed",
    label: "Smoking Allowed",
    hint: "Designated rooms or zones",
  },
];

export default function HotelDetailsPanel({
  description,
  onDescriptionChange,
  amenities,
  onAmenitiesChange,
  bookingPolicy,
  onBookingPolicyChange,
  onSave,
  isSaving,
  savedNotice,
}: HotelDetailsPanelProps) {
  const toggleRule = (
    key: (typeof POLICY_TOGGLES)[number]["key"]
  ) => {
    onBookingPolicyChange({
      ...bookingPolicy,
      [key]: !bookingPolicy[key],
    });
  };

  return (
    <div className="bg-zinc-900/50 backdrop-blur-xl p-4 sm:p-6 md:p-8 rounded-3xl sm:rounded-[2.25rem] border border-zinc-800 shadow-2xl mb-8 sm:mb-10 space-y-6 sm:space-y-8 min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-zinc-800">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-white tracking-tight leading-tight">
              Property Details, Amenities &amp; Booking Policy
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed max-w-2xl">
              Tell travelers what makes your hotel special. Your description, selected facilities, and booking policies appear directly on your public hotel page.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] uppercase tracking-widest px-6 sm:px-7 py-3.5 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] disabled:opacity-50 cursor-pointer shrink-0 active:scale-95"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {isSaving ? "Saving..." : "Save Hotel Details"}
        </button>
      </div>

      {savedNotice && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          {savedNotice}
        </div>
      )}

      {/* 1. Hotel Description Paragraph */}
      <div className="space-y-2.5">
        <label className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-zinc-400 ml-1">
          <AlignLeft className="h-3.5 w-3.5 text-emerald-400" /> About Your Hotel (Shown to Customers)
        </label>
        <textarea
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          rows={4}
          placeholder="Write a welcoming paragraph describing your property, neighborhood, atmosphere, nearby landmarks, dining, and why travelers love staying here..."
          className="w-full px-5 py-4 bg-zinc-950 border border-zinc-800 rounded-2xl focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-medium text-white placeholder-zinc-600 leading-relaxed resize-y shadow-inner"
        />
        <p className="text-[11px] text-zinc-500 ml-1">
          {description.trim().length} characters
        </p>
      </div>

      {/* 2. Whole-Hotel Amenities Checkboxes */}
      <div className="pt-5 sm:pt-6 border-t border-zinc-800">
        <FeatureCheckboxGrid
          title="Whole-Hotel Amenities & Facilities"
          subtitle="Select every facility available across your property."
          options={HOTEL_AMENITIES}
          selected={amenities}
          onChange={onAmenitiesChange}
          columnsClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          searchable
        />
      </div>

      {/* 3. Booking Policy & House Rules */}
      <div className="pt-5 sm:pt-6 border-t border-zinc-800 space-y-5 sm:space-y-6">
        <div className="flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-emerald-400" />
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Booking Policy &amp; House Rules
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 ml-1">
              <Clock className="h-3 w-3 text-emerald-400" /> Check-in Time
            </label>
            <input
              type="text"
              value={bookingPolicy.checkInTime}
              onChange={(e) =>
                onBookingPolicyChange({ ...bookingPolicy, checkInTime: e.target.value })
              }
              placeholder="12:00 PM"
              className="w-full px-4 py-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-bold text-white"
            />
          </div>

          <div className="min-w-0">
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 ml-1">
              <Clock className="h-3 w-3 text-amber-400" /> Check-out Time
            </label>
            <input
              type="text"
              value={bookingPolicy.checkOutTime}
              onChange={(e) =>
                onBookingPolicyChange({ ...bookingPolicy, checkOutTime: e.target.value })
              }
              placeholder="11:00 AM"
              className="w-full px-4 py-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-bold text-white"
            />
          </div>

          <div className="min-w-0 sm:col-span-2">
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 ml-1">
              <ShieldCheck className="h-3 w-3 text-emerald-400" /> Cancellation Policy
            </label>
            <select
              value={bookingPolicy.cancellationPolicy}
              onChange={(e) =>
                onBookingPolicyChange({
                  ...bookingPolicy,
                  cancellationPolicy: e.target.value,
                })
              }
              className="w-full px-4 py-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-bold text-white cursor-pointer"
            >
              {CANCELLATION_POLICY_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-zinc-950 text-white">
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {POLICY_TOGGLES.map((rule) => {
            const active = Boolean(bookingPolicy[rule.key]);
            return (
              <button
                key={rule.key}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggleRule(rule.key)}
                className={`w-full min-w-0 flex items-start gap-3 p-3 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                  active
                    ? "bg-emerald-500/12 border-emerald-500/50 text-white"
                    : "bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                }`}
              >
                <div
                  className={`mt-0.5 h-5 w-5 rounded-md flex items-center justify-center shrink-0 border transition-all ${
                    active
                      ? "bg-emerald-500 border-emerald-400 text-zinc-950"
                      : "bg-zinc-900 border-zinc-700 text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-snug break-words">{rule.label}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5 break-words">{rule.hint}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 ml-1">
            Additional House Rules / Booking Notes (Optional)
          </label>
          <textarea
            value={bookingPolicy.extraNotes}
            onChange={(e) =>
              onBookingPolicyChange({ ...bookingPolicy, extraNotes: e.target.value })
            }
            rows={3}
            placeholder="e.g. Early check-in subject to room availability. Local ID accepted. Quiet hours after 10:30 PM..."
            className="w-full px-5 py-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl focus:border-emerald-500 outline-none text-sm font-medium text-white placeholder-zinc-600 leading-relaxed resize-y"
          />
        </div>
      </div>
    </div>
  );
}

