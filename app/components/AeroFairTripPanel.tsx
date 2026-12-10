"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  BudgetCompatibilityResult,
  PrivateBudgetPreference,
} from "../lib/adaptiveTypes";
import {
  formatMinorUnits,
  fromMinorUnits,
  toMinorUnits,
} from "../lib/currency";
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  Loader2,
  Lock,
  MessageCircleHeart,
  Shield,
  Sliders,
  Sparkles,
} from "lucide-react";

interface OptionalActivityItem {
  id: string;
  title: string;
  date: string;
  time: string;
  isOptional?: boolean;
  estimatedCostMinor?: number;
  optOutUids?: string[];
}

interface AnonymousConcern {
  id: string;
  message: string;
  category: string;
  createdAt: string;
}

export default function AeroFairTripPanel({
  tripId,
  user,
  activities,
  currency = "INR",
}: {
  tripId: string;
  user: FirebaseUser;
  activities: OptionalActivityItem[];
  currency?: string;
}) {
  const [isLoadingPref, setIsLoadingPref] = useState(true);
  const [isSavingPref, setIsSavingPref] = useState(false);
  const [prefSavedBanner, setPrefSavedBanner] = useState(false);

  // Private budget fields (only stored in users/{uid}/private_budgets/{tripId})
  const [maxBudgetMajor, setMaxBudgetMajor] = useState("");
  const [prefMinMajor, setPrefMinMajor] = useState("");
  const [prefMaxMajor, setPrefMaxMajor] = useState("");
  const [accomMajor, setAccomMajor] = useState("");
  const [foodMajor, setFoodMajor] = useState("");
  const [transportMajor, setTransportMajor] = useState("");
  const [activityMajor, setActivityMajor] = useState("");
  const [reserveMajor, setReserveMajor] = useState("");
  const [comfortableExceeding, setComfortableExceeding] = useState(false);

  // Server compatibility evaluator
  const [simCostMajor, setSimCostMajor] = useState("18000");
  const [simHotelMajor, setSimHotelMajor] = useState("4500");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<BudgetCompatibilityResult | null>(null);

  // Anonymous budget concerns (written WITHOUT uid/displayName)
  const [concerns, setConcerns] = useState<AnonymousConcern[]>([]);
  const [concernDraft, setConcernDraft] = useState("");
  const [concernCategory, setConcernCategory] = useState("Accommodation");
  const [isSubmittingConcern, setIsSubmittingConcern] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPrivatePref = async () => {
      try {
        const snap = await getDoc(
          doc(db, "users", user.uid, "private_budgets", tripId)
        );
        if (!active) return;
        if (snap.exists()) {
          const d = snap.data() as PrivateBudgetPreference;
          if (d.maxBudgetMinor) setMaxBudgetMajor(String(fromMinorUnits(d.maxBudgetMinor, currency)));
          if (d.preferredMinMinor) setPrefMinMajor(String(fromMinorUnits(d.preferredMinMinor, currency)));
          if (d.preferredMaxMinor) setPrefMaxMajor(String(fromMinorUnits(d.preferredMaxMinor, currency)));
          if (d.accommodationMinor) setAccomMajor(String(fromMinorUnits(d.accommodationMinor, currency)));
          if (d.foodMinor) setFoodMajor(String(fromMinorUnits(d.foodMinor, currency)));
          if (d.transportMinor) setTransportMajor(String(fromMinorUnits(d.transportMinor, currency)));
          if (d.activityMinor) setActivityMajor(String(fromMinorUnits(d.activityMinor, currency)));
          if (d.emergencyReserveMinor) setReserveMajor(String(fromMinorUnits(d.emergencyReserveMinor, currency)));
          setComfortableExceeding(Boolean(d.comfortableExceeding));
        }
      } catch (err) {
        console.error("Failed loading private budget preference:", err);
      } finally {
        if (active) setIsLoadingPref(false);
      }
    };
    loadPrivatePref();

    const qConcerns = query(
      collection(db, "trips", tripId, "budget_concerns"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(qConcerns, (snap) => {
      setConcerns(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AnonymousConcern, "id">),
        }))
      );
    });
    return () => {
      active = false;
      unsub();
    };
  }, [tripId, user.uid, currency]);

  const optionalActivities = activities.filter((a) => a.isOptional);
  const optionalTotalMinor = optionalActivities.reduce(
    (sum, a) => sum + (a.estimatedCostMinor || 0),
    0
  );

  const handleSavePrivateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPref) return;
    setIsSavingPref(true);
    setPrefSavedBanner(false);
    try {
      const payload: PrivateBudgetPreference = {
        uid: user.uid,
        tripId,
        currency,
        maxBudgetMinor: toMinorUnits(Number(maxBudgetMajor) || 0, currency),
        preferredMinMinor: toMinorUnits(Number(prefMinMajor) || 0, currency),
        preferredMaxMinor: toMinorUnits(Number(prefMaxMajor) || 0, currency),
        accommodationMinor: toMinorUnits(Number(accomMajor) || 0, currency),
        foodMinor: toMinorUnits(Number(foodMajor) || 0, currency),
        transportMinor: toMinorUnits(Number(transportMajor) || 0, currency),
        activityMinor: toMinorUnits(Number(activityMajor) || 0, currency),
        emergencyReserveMinor: toMinorUnits(Number(reserveMajor) || 0, currency),
        optionalActivityMinor: optionalTotalMinor,
        comfortableExceeding,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, "users", user.uid, "private_budgets", tripId), payload, {
        merge: true,
      });
      setPrefSavedBanner(true);
    } catch (err) {
      console.error("Failed saving private budget:", err);
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleEvaluateGroup = async () => {
    if (isEvaluating) return;
    setIsEvaluating(true);
    setEvalError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/fairtrip/evaluate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tripId,
          proposedPerPersonMinor: toMinorUnits(Number(simCostMajor) || 0, currency),
          proposedAccommodationPerPersonMinor: simHotelMajor
            ? toMinorUnits(Number(simHotelMajor) || 0, currency)
            : undefined,
          optionalActivityTotalMinor: optionalTotalMinor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEvalError(data.error || "Unable to evaluate right now.");
      } else {
        setEvalResult(data as BudgetCompatibilityResult);
      }
    } catch {
      setEvalError("Network issue evaluating group budget compatibility.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleToggleOptOut = async (act: OptionalActivityItem) => {
    const isOptedOut = act.optOutUids?.includes(user.uid);
    try {
      await updateDoc(doc(db, "activities", act.id), {
        optOutUids: isOptedOut ? arrayRemove(user.uid) : arrayUnion(user.uid),
      });
    } catch (err) {
      console.error("Failed toggling optional activity:", err);
    }
  };

  const handleSubmitConcern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concernDraft.trim() || isSubmittingConcern) return;
    setIsSubmittingConcern(true);
    try {
      // Strictly omit uid/displayName to keep concern anonymous
      await addDoc(collection(db, "trips", tripId, "budget_concerns"), {
        message: concernDraft.trim(),
        category: concernCategory,
        createdAt: new Date().toISOString(),
      });
      setConcernDraft("");
    } catch (err) {
      console.error("Failed submitting anonymous concern:", err);
    } finally {
      setIsSubmittingConcern(false);
    }
  };

  const maxMinor = toMinorUnits(Number(maxBudgetMajor) || 0, currency);
  const simMinor = toMinorUnits(Number(simCostMajor) || 0, currency);
  const personalRemainingMinor = maxMinor > 0 ? maxMinor - simMinor : null;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Privacy Guarantee & Private Limits Form */}
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full mb-2">
              <Lock className="h-3.5 w-3.5" /> Strict Private Vault
            </div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              AERO FairTrip — Your Private Budget
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Stored in your personal account only. Neither the trip admin nor crew members can inspect your limits.
            </p>
          </div>

          {personalRemainingMinor !== null && (
            <div className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] px-4 py-3 text-right">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Personal Margin vs Scenario
              </p>
              <p
                className={`text-lg font-black ${
                  personalRemainingMinor >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-500"
                }`}
              >
                {personalRemainingMinor >= 0 ? "+" : "-"}
                {formatMinorUnits(Math.abs(personalRemainingMinor), currency)}
              </p>
            </div>
          )}
        </div>

        {isLoadingPref ? (
          <div className="flex items-center gap-2 text-sm text-zinc-500 py-6">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading private settings...
          </div>
        ) : (
          <form onSubmit={handleSavePrivateBudget} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Max Trip Budget ({currency}) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={maxBudgetMajor}
                  onChange={(e) => setMaxBudgetMajor(e.target.value)}
                  placeholder="e.g. 20000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-bold outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Preferred Min ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={prefMinMajor}
                  onChange={(e) => setPrefMinMajor(e.target.value)}
                  placeholder="12000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Preferred Max ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={prefMaxMajor}
                  onChange={(e) => setPrefMaxMajor(e.target.value)}
                  placeholder="17000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Stay Cap
                </label>
                <input
                  type="number"
                  min={0}
                  value={accomMajor}
                  onChange={(e) => setAccomMajor(e.target.value)}
                  placeholder="6000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Food Cap
                </label>
                <input
                  type="number"
                  min={0}
                  value={foodMajor}
                  onChange={(e) => setFoodMajor(e.target.value)}
                  placeholder="4000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Transport Cap
                </label>
                <input
                  type="number"
                  min={0}
                  value={transportMajor}
                  onChange={(e) => setTransportMajor(e.target.value)}
                  placeholder="5000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Activity Cap
                </label>
                <input
                  type="number"
                  min={0}
                  value={activityMajor}
                  onChange={(e) => setActivityMajor(e.target.value)}
                  placeholder="3000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Reserve
                </label>
                <input
                  type="number"
                  min={0}
                  value={reserveMajor}
                  onChange={(e) => setReserveMajor(e.target.value)}
                  placeholder="2000"
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={comfortableExceeding}
                  onChange={(e) => setComfortableExceeding(e.target.checked)}
                  className="rounded border-zinc-300 text-emerald-500 focus:ring-emerald-500"
                />
                Comfortable stretching up to ~12% above preferred budget for highlights
              </label>

              <button
                type="submit"
                disabled={isSavingPref}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-white transition-colors disabled:opacity-60"
              >
                {isSavingPref ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Shield className="h-3.5 w-3.5" />
                )}
                Save Private Budget
              </button>
            </div>

            {prefSavedBanner && (
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Saved privately — hidden from all other trip members.
              </div>
            )}
          </form>
        )}
      </div>

      {/* Group Compatibility Evaluator + Simulator */}
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h4 className="text-lg font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Sliders className="h-5 w-5 text-emerald-500" /> Group Affordability Simulator
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Runs privacy-preserving aggregation on the server. Small groups suppress detailed counts automatically.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-white/5 text-zinc-500">
            <EyeOff className="h-3 w-3" /> Zero Individual Leaks
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
              Proposed Total Per Person ({currency})
            </label>
            <input
              type="number"
              min={0}
              value={simCostMajor}
              onChange={(e) => setSimCostMajor(e.target.value)}
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-bold"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
              Proposed Hotel Per Person ({currency})
            </label>
            <input
              type="number"
              min={0}
              value={simHotelMajor}
              onChange={(e) => setSimHotelMajor(e.target.value)}
              className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={handleEvaluateGroup}
            disabled={isEvaluating}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-widest transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isEvaluating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Evaluate Compatibility
          </button>
        </div>

        {evalError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-semibold text-rose-500 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /> {evalError}
          </div>
        )}

        {evalResult && (
          <div
            className={`rounded-2xl border p-5 space-y-3 ${
              evalResult.status === "compatible"
                ? "bg-emerald-500/[0.08] border-emerald-500/30"
                : evalResult.status === "consider_lower_cost"
                ? "bg-rose-500/[0.07] border-rose-500/30"
                : "bg-amber-500/[0.07] border-amber-500/30"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-black text-base text-zinc-900 dark:text-white">
                {evalResult.headline}
              </p>
              <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-white/70 dark:bg-black/40 border border-zinc-200 dark:border-white/10">
                {evalResult.suppressedForSmallGroup
                  ? "Small-Group Privacy Mode"
                  : `${evalResult.respondentCount} Private Entries`}
              </span>
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              {evalResult.guidance}
            </p>
            {evalResult.alternatives.length > 0 && (
              <ul className="space-y-1.5 pt-2 border-t border-zinc-200/70 dark:border-white/10">
                {evalResult.alternatives.map((alt, i) => (
                  <li
                    key={i}
                    className="text-xs text-zinc-600 dark:text-zinc-300 flex items-start gap-2"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{alt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Optional Activity Controls + Anonymous Budget Concerns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-lg">
          <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-3">
            Optional Activities ({optionalActivities.length})
          </h4>
          {optionalActivities.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No itinerary events are marked optional yet. Toggle &ldquo;Optional activity&rdquo; when creating/editing any itinerary item.
            </p>
          ) : (
            <div className="space-y-2.5">
              {optionalActivities.map((act) => {
                const optedOut = act.optOutUids?.includes(user.uid);
                return (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-white/10 p-3 bg-zinc-50 dark:bg-white/[0.03]"
                  >
                    <div>
                      <p className="text-xs font-bold text-zinc-900 dark:text-white">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {act.date} • {act.time}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleOptOut(act)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-colors ${
                        optedOut
                          ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {optedOut ? "Opted Out" : "Joining"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-lg space-y-3">
          <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500 flex items-center gap-2">
            <MessageCircleHeart className="h-4 w-4 text-emerald-500" /> Anonymous Budget Notes
          </h4>
          <form onSubmit={handleSubmitConcern} className="space-y-2">
            <div className="flex gap-2">
              <select
                value={concernCategory}
                onChange={(e) => setConcernCategory(e.target.value)}
                aria-label="Concern category"
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-2 text-xs"
              >
                <option>Accommodation</option>
                <option>Transport</option>
                <option>Food</option>
                <option>Activities</option>
              </select>
              <input
                type="text"
                value={concernDraft}
                onChange={(e) => setConcernDraft(e.target.value)}
                placeholder="Share a cost suggestion anonymously..."
                className="flex-1 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmittingConcern || !concernDraft.trim()}
              className="w-full py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-widest disabled:opacity-50"
            >
              {isSubmittingConcern ? "Posting..." : "Post Anonymously"}
            </button>
          </form>

          {concerns.length > 0 && (
            <div className="space-y-2 max-h-40 overflow-y-auto pt-1">
              {concerns.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/5 p-2.5 text-xs"
                >
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mr-2">
                    {c.category}
                  </span>
                  <span className="text-zinc-700 dark:text-zinc-300">{c.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

