"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import {
  type AddOnPricingType,
  type HotelAddOn,
  type HotelPromoCode,
  type HotelQuickReply,
  type PromoDiscountType,
} from "../../lib/hotelPricing";

interface DealsAndAddOnsPanelProps {
  addOns: HotelAddOn[];
  onAddOnsChange: (next: HotelAddOn[]) => void;
  promoCodes: HotelPromoCode[];
  onPromoCodesChange: (next: HotelPromoCode[]) => void;
  quickReplies: HotelQuickReply[];
  onQuickRepliesChange: (next: HotelQuickReply[]) => void;
  onSaveAll: () => void;
  isSaving: boolean;
}

export default function DealsAndAddOnsPanel({
  addOns,
  onAddOnsChange,
  promoCodes,
  onPromoCodesChange,
  quickReplies,
  onQuickRepliesChange,
  onSaveAll,
  isSaving,
}: DealsAndAddOnsPanelProps) {
  // Add-on form
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("");
  const [addonType, setAddonType] = useState<AddOnPricingType>("per_stay");
  const [addonDesc, setAddonDesc] = useState("");

  // Promo form
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<PromoDiscountType>("percent");
  const [promoVal, setPromoVal] = useState("");
  const [promoMinNights, setPromoMinNights] = useState("");
  const [promoMinGuests, setPromoMinGuests] = useState("");
  const [promoExpiry, setPromoExpiry] = useState("");

  // Quick reply form
  const [replyTitle, setReplyTitle] = useState("");
  const [replyBody, setReplyBody] = useState("");

  const addAddOn = () => {
    const price = Number(addonPrice);
    if (!addonName.trim() || !Number.isFinite(price) || price < 0) return;
    onAddOnsChange([
      ...addOns,
      {
        id: `addon_${Date.now()}`,
        name: addonName.trim(),
        price,
        pricingType: addonType,
        description: addonDesc.trim(),
        enabled: true,
      },
    ]);
    setAddonName("");
    setAddonPrice("");
    setAddonDesc("");
  };

  const addPromo = () => {
    const code = promoCode.trim().toUpperCase().replace(/\s+/g, "");
    const value = Number(promoVal);
    if (!code || !Number.isFinite(value) || value <= 0) return;
    const nextPromo: HotelPromoCode = {
      id: `promo_${Date.now()}`,
      code,
      discountType: promoType,
      discountValue: promoType === "percent" ? Math.min(90, value) : value,
      active: true,
      ...(promoMinNights ? { minNights: Math.max(1, Number(promoMinNights)) } : {}),
      ...(promoMinGuests ? { minGuests: Math.max(1, Number(promoMinGuests)) } : {}),
      ...(promoExpiry ? { expiresAt: promoExpiry } : {}),
    };
    onPromoCodesChange([
      ...promoCodes.filter((p) => p.code.toUpperCase() !== code),
      nextPromo,
    ]);
    setPromoCode("");
    setPromoVal("");
    setPromoMinNights("");
    setPromoMinGuests("");
    setPromoExpiry("");
  };

  const addQuickReply = () => {
    if (!replyTitle.trim() || !replyBody.trim()) return;
    onQuickRepliesChange([
      ...quickReplies,
      {
        id: `qr_${Date.now()}`,
        title: replyTitle.trim(),
        body: replyBody.trim(),
      },
    ]);
    setReplyTitle("");
    setReplyBody("");
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 min-w-0">
      {/* Header Save Bar */}
      <div className="bg-zinc-900/50 backdrop-blur-xl p-5 sm:p-6 rounded-3xl border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-xl font-black text-white tracking-tight">
            Deals, Add-Ons &amp; Quick Replies
          </h3>
          <p className="text-xs text-zinc-400 mt-1">
            Boost bookings with paid checkout extras, group promo codes, and one-tap chat replies.
          </p>
        </div>
        <button
          type="button"
          onClick={onSaveAll}
          disabled={isSaving}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-[11px] uppercase tracking-widest px-7 py-3.5 transition-all cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          {isSaving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* 1. Paid Add-Ons */}
      <div className="bg-zinc-900/40 backdrop-blur-xl p-5 sm:p-7 rounded-3xl border border-zinc-800 space-y-5 min-w-0">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-lg font-black text-white tracking-tight">Optional Paid Add-Ons</h4>
            <p className="text-xs text-zinc-400">
              Guests can tick extras during checkout (e.g. Airport Pickup, Early Check-In, Extra Bed).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4">
          <input
            type="text"
            value={addonName}
            onChange={(e) => setAddonName(e.target.value)}
            placeholder="Add-on name (e.g. Airport Pickup)"
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500"
          />
          <input
            type="number"
            min={0}
            value={addonPrice}
            onChange={(e) => setAddonPrice(e.target.value)}
            placeholder="Price (INR)"
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
          />
          <select
            value={addonType}
            onChange={(e) => setAddonType(e.target.value as AddOnPricingType)}
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="per_stay">Per Stay</option>
            <option value="per_night">Per Night</option>
            <option value="per_guest">Per Guest</option>
          </select>
          <button
            type="button"
            onClick={addAddOn}
            disabled={!addonName.trim() || addonPrice === ""}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Extra
          </button>
          <input
            type="text"
            value={addonDesc}
            onChange={(e) => setAddonDesc(e.target.value)}
            placeholder="Short note (optional, e.g. Private sedan pickup from station)"
            className="sm:col-span-2 lg:col-span-4 px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-medium text-white outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {addOns.length === 0 ? (
            <p className="md:col-span-2 text-xs text-zinc-500 rounded-2xl border border-dashed border-zinc-800 p-5 text-center">
              No paid add-ons created yet.
            </p>
          ) : (
            addOns.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{a.name}</p>
                  <p className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5">
                    ₹{a.price.toLocaleString()} · {a.pricingType.replace("_", " ")}
                  </p>
                  {a.description && (
                    <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{a.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onAddOnsChange(
                        addOns.map((item) =>
                          item.id === a.id ? { ...item, enabled: !item.enabled } : item
                        )
                      )
                    }
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border cursor-pointer ${
                      a.enabled
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                        : "bg-zinc-900 border-zinc-700 text-zinc-500"
                    }`}
                  >
                    {a.enabled ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddOnsChange(addOns.filter((item) => item.id !== a.id))}
                    className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-rose-500 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2. Promo Codes */}
      <div className="bg-zinc-900/40 backdrop-blur-xl p-5 sm:p-7 rounded-3xl border border-zinc-800 space-y-5 min-w-0">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-400 flex items-center justify-center shrink-0">
            <Tag className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-lg font-black text-white tracking-tight">Promo Codes &amp; Group Deals</h4>
            <p className="text-xs text-zinc-400">
              Create discount codes like GROUP10 or EARLY15 to win more AERO group bookings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4">
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. GROUP10)"
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono font-bold text-white uppercase outline-none focus:border-emerald-500"
          />
          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value as PromoDiscountType)}
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="percent">Percent Off (%)</option>
            <option value="flat">Flat Off (INR)</option>
          </select>
          <input
            type="number"
            min={1}
            value={promoVal}
            onChange={(e) => setPromoVal(e.target.value)}
            placeholder={promoType === "percent" ? "Discount %" : "Amount (INR)"}
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
          />
          <input
            type="number"
            min={1}
            value={promoMinNights}
            onChange={(e) => setPromoMinNights(e.target.value)}
            placeholder="Min nights (optional)"
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500"
          />
          <input
            type="number"
            min={1}
            value={promoMinGuests}
            onChange={(e) => setPromoMinGuests(e.target.value)}
            placeholder="Min guests (optional)"
            className="px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={promoExpiry}
              onChange={(e) => setPromoExpiry(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-white outline-none focus:border-emerald-500 [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={addPromo}
              disabled={!promoCode.trim() || !promoVal}
              className="px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-black uppercase tracking-widest cursor-pointer disabled:opacity-40 shrink-0"
            >
              Add
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {promoCodes.length === 0 ? (
            <p className="md:col-span-2 text-xs text-zinc-500 rounded-2xl border border-dashed border-zinc-800 p-5 text-center">
              No promo codes created yet.
            </p>
          ) : (
            promoCodes.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-mono font-black text-amber-400 truncate">{p.code}</p>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    {p.discountType === "percent"
                      ? `${p.discountValue}% off`
                      : `₹${p.discountValue.toLocaleString()} off`}
                    {p.minNights ? ` · ${p.minNights}+ nights` : ""}
                    {p.minGuests ? ` · ${p.minGuests}+ guests` : ""}
                    {p.expiresAt ? ` · exp ${p.expiresAt}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onPromoCodesChange(
                        promoCodes.map((item) =>
                          item.id === p.id ? { ...item, active: !item.active } : item
                        )
                      )
                    }
                    className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border cursor-pointer ${
                      p.active
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                        : "bg-zinc-900 border-zinc-700 text-zinc-500"
                    }`}
                  >
                    {p.active ? "Active" : "Off"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPromoCodesChange(promoCodes.filter((item) => item.id !== p.id))
                    }
                    className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-rose-500 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. Quick Replies for Guest Chat */}
      <div className="bg-zinc-900/40 backdrop-blur-xl p-5 sm:p-7 rounded-3xl border border-zinc-800 space-y-5 min-w-0">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/25 text-sky-400 flex items-center justify-center shrink-0">
            <MessageSquareQuote className="h-5 w-5" />
          </span>
          <div>
            <h4 className="text-lg font-black text-white tracking-tight">Guest Chat Quick Replies</h4>
            <p className="text-xs text-zinc-400">
              Saved templates appear as one-tap chips inside Guest Messages.
            </p>
          </div>
        </div>

        <div className="space-y-3 bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4">
          <input
            type="text"
            value={replyTitle}
            onChange={(e) => setReplyTitle(e.target.value)}
            placeholder="Template title (e.g. Late Arrival Note)"
            className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-white outline-none focus:border-emerald-500"
          />
          <textarea
            rows={2}
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Message body inserted into chat on tap..."
            className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-medium text-white outline-none focus:border-emerald-500 resize-y"
          />
          <button
            type="button"
            onClick={addQuickReply}
            disabled={!replyTitle.trim() || !replyBody.trim()}
            className="px-5 py-2.5 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 text-[11px] font-black uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Add Template
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {quickReplies.map((qr) => (
            <div
              key={qr.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-black text-white">{qr.title}</p>
                <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{qr.body}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onQuickRepliesChange(quickReplies.filter((item) => item.id !== qr.id))
                }
                className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-800 hover:bg-rose-500 text-zinc-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

