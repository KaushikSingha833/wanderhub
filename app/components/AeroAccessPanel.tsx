"use client";

import { useEffect, useMemo, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  ItinerarySnapshotActivity,
  PersonalAccessibilityProfile,
} from "../lib/adaptiveTypes";
import { evaluateAccessibilityFit } from "../lib/accessEval";
import {
  Accessibility,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldAlert,
  Trash2,
} from "lucide-react";

const DEFAULT_PROFILE = (
  uid: string,
  tripId: string
): PersonalAccessibilityProfile => ({
  uid,
  tripId,
  wheelchairAccess: false,
  stepFreeAccess: false,
  maxDailyWalkMins: 150,
  maxContinuousWalkMins: 45,
  restFrequencyMins: 60,
  avoidSteepTerrain: false,
  accessibleTransportRequired: false,
  accessibleToiletRequired: false,
  sensorySensitivity: false,
  crowdPreference: "moderate",
  dietaryRequirements: [],
  foodAllergies: [],
  strollerFriendly: false,
  preferredIntensity: "balanced",
  shareWithGroupConsent: false,
  sharedComfortSummary: [],
  updatedAt: new Date().toISOString(),
});

export default function AeroAccessPanel({
  tripId,
  user,
  activities,
  onProfileChange,
}: {
  tripId: string;
  user: FirebaseUser;
  activities: ItinerarySnapshotActivity[];
  onProfileChange?: (profile: PersonalAccessibilityProfile | null) => void;
}) {
  const [profile, setProfile] = useState<PersonalAccessibilityProfile>(
    DEFAULT_PROFILE(user.uid, tripId)
  );
  const [dietaryDraft, setDietaryDraft] = useState("");
  const [allergyDraft, setAllergyDraft] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const snap = await getDoc(
          doc(db, "users", user.uid, "private_accessibility", tripId)
        );
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data() as PersonalAccessibilityProfile;
          setProfile(data);
          setDietaryDraft((data.dietaryRequirements || []).join(", "));
          setAllergyDraft((data.foodAllergies || []).join(", "));
          onProfileChange?.(data);
        }
      } catch (err) {
        console.error("Failed loading accessibility profile:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, user.uid]);

  const evalReport = useMemo(
    () => evaluateAccessibilityFit(activities, profile),
    [activities, profile]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setSavedBanner(false);

    const dietaryList = dietaryDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allergyList = allergyDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const sharedSummary: string[] = [];
    if (profile.stepFreeAccess || profile.wheelchairAccess) {
      sharedSummary.push("Prefers step-free access");
    }
    if (profile.maxDailyWalkMins > 0) {
      sharedSummary.push(`Target <=${profile.maxDailyWalkMins}m daily walking`);
    }
    if (dietaryList.length > 0) {
      sharedSummary.push(`Dietary: ${dietaryList.join(", ")}`);
    }

    const updated: PersonalAccessibilityProfile = {
      ...profile,
      dietaryRequirements: dietaryList,
      foodAllergies: allergyList,
      sharedComfortSummary: sharedSummary,
      updatedAt: new Date().toISOString(),
    };

    try {
      await setDoc(
        doc(db, "users", user.uid, "private_accessibility", tripId),
        updated
      );

      // Consent-based shared comfort summary only (never shares raw health/allergy fields unless explicitly allowed)
      if (tripId && tripId !== "global") {
        const sharedRef = doc(db, "trips", tripId, "shared_access", user.uid);
        if (updated.shareWithGroupConsent) {
          await setDoc(sharedRef, {
            uid: user.uid,
            firstName: user.displayName?.split(" ")[0] || "Traveler",
            comfortNotes: sharedSummary,
            updatedAt: updated.updatedAt,
          });
        } else {
          await deleteDoc(sharedRef).catch(() => {});
        }
      }

      setProfile(updated);
      onProfileChange?.(updated);
      setSavedBanner(true);
    } catch (err) {
      console.error("Failed saving private accessibility profile:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    try {
      await deleteDoc(
        doc(db, "users", user.uid, "private_accessibility", tripId)
      );
      if (tripId && tripId !== "global") {
        await deleteDoc(doc(db, "trips", tripId, "shared_access", user.uid)).catch(
          () => {}
        );
      }
      const reset = DEFAULT_PROFILE(user.uid, tripId);
      setProfile(reset);
      setDietaryDraft("");
      setAllergyDraft("");
      onProfileChange?.(null);
    } catch (err) {
      console.error("Failed deleting accessibility preferences:", err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-sky-600 dark:text-sky-400 bg-sky-500/10 border border-sky-500/20 px-3 py-1 rounded-full mb-2">
              <Lock className="h-3.5 w-3.5" /> Private Comfort &amp; Access Profile
            </div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight flex items-center gap-2">
              <Accessibility className="h-6 w-6 text-emerald-500" /> AERO Access
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Stored privately on your account; only shared with group organizers if you opt in.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDeleteProfile}
            className="px-3.5 py-2 rounded-xl text-rose-500 hover:bg-rose-500/10 text-xs font-bold flex items-center gap-1.5 self-start"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete Preferences
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-xs text-zinc-500 py-4">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading comfort profile...
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {[
                { key: "wheelchairAccess", label: "Wheelchair Accessible" },
                { key: "stepFreeAccess", label: "Step-Free Entrances Only" },
                { key: "avoidSteepTerrain", label: "Avoid Steep Terrain / Stairs" },
                { key: "accessibleToiletRequired", label: "Accessible Toilets Needed" },
                { key: "strollerFriendly", label: "Stroller / Child Friendly" },
                { key: "sensorySensitivity", label: "Sensory / Noise Sensitivity" },
              ].map((toggle) => {
                const k = toggle.key as keyof PersonalAccessibilityProfile;
                return (
                  <label
                    key={toggle.key}
                    className="flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] px-3.5 py-2.5 cursor-pointer font-semibold"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(profile[k])}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, [k]: e.target.checked }))
                      }
                      className="rounded text-emerald-500"
                    />
                    {toggle.label}
                  </label>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Max Daily Walk (min)
                </label>
                <input
                  type="number"
                  min={10}
                  value={profile.maxDailyWalkMins}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      maxDailyWalkMins: Number(e.target.value) || 60,
                    }))
                  }
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Max Continuous Walk (min)
                </label>
                <input
                  type="number"
                  min={5}
                  value={profile.maxContinuousWalkMins}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      maxContinuousWalkMins: Number(e.target.value) || 20,
                    }))
                  }
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Dietary Preferences
                </label>
                <input
                  type="text"
                  placeholder="Vegetarian, Halal, Vegan..."
                  value={dietaryDraft}
                  onChange={(e) => setDietaryDraft(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 block mb-1">
                  Food Allergies (Private)
                </label>
                <input
                  type="text"
                  placeholder="Peanuts, Shellfish..."
                  value={allergyDraft}
                  onChange={(e) => setAllergyDraft(e.target.value)}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.shareWithGroupConsent}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      shareWithGroupConsent: e.target.checked,
                    }))
                  }
                  className="rounded text-emerald-500"
                />
                Consent to share step-free &amp; walking pace summary with trip group
              </label>

              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest"
              >
                {isSaving ? "Saving..." : "Save Comfort Profile"}
              </button>
            </div>

            {savedBanner && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Accessibility profile saved privately.
              </p>
            )}
          </form>
        )}
      </div>

      {/* Accessibility Itinerary Evaluation & Unknown Info Disclosure */}
      {activities.length > 0 && (
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-base font-black text-zinc-900 dark:text-white">
            Daily Physical Effort &amp; Venue Access Evaluation
          </h4>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
            {evalReport.unknownVenueCount} Unknown Accessibility Venues
          </span>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{evalReport.allergenDisclaimer}</span>
        </div>

        {evalReport.dailyEffort.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {evalReport.dailyEffort.map((day) => (
              <div
                key={day.date}
                className={`rounded-2xl border p-3.5 text-xs ${
                  day.exceedsDailyCap
                    ? "border-rose-500/35 bg-rose-500/[0.06]"
                    : "border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02]"
                }`}
              >
                <p className="font-black text-zinc-900 dark:text-white">{day.date}</p>
                <p className="text-zinc-500 mt-0.5">
                  Recorded walking: {day.totalWalkMins} / {profile.maxDailyWalkMins} min
                </p>
                {day.exceedsDailyCap && (
                  <p className="text-rose-500 font-bold mt-1 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" /> Exceeds daily walking cap
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {evalReport.items.length > 0 && (
          <div className="space-y-2">
            {evalReport.items.map((item) => (
              <div
                key={item.activityId}
                className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.02] p-3.5 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-zinc-900 dark:text-white">
                    {item.title} ({item.date})
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                    Access Data: {item.infoQuality}
                  </span>
                </div>
                {item.conflicts.map((c, idx) => (
                  <p key={idx} className="text-rose-500 font-semibold">
                    • {c}
                  </p>
                ))}
                {item.suggestions.map((s, idx) => (
                  <p key={idx} className="text-emerald-600 dark:text-emerald-400">
                    ↳ {s}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  );
}

