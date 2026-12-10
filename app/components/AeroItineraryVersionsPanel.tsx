"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  ItinerarySnapshotActivity,
  ItineraryVersion,
} from "../lib/adaptiveTypes";
import { emitAeroEvent } from "../lib/events";
import { History, Loader2, RotateCcw, Save } from "lucide-react";

export default function AeroItineraryVersionsPanel({
  tripId,
  user,
  currentActivities,
}: {
  tripId: string;
  user: FirebaseUser;
  currentActivities: ItinerarySnapshotActivity[];
}) {
  const [versions, setVersions] = useState<ItineraryVersion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [labelDraft, setLabelDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "itinerary_versions"),
      orderBy("versionNumber", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setVersions(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ItineraryVersion, "id">),
        }))
      );
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const handleSaveSnapshot = async (customLabel?: string) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const nextNum = versions[0] ? versions[0].versionNumber + 1 : 1;
      await addDoc(collection(db, "trips", tripId, "itinerary_versions"), {
        tripId,
        versionNumber: nextNum,
        label: (customLabel || labelDraft).trim() || `Checkpoint v${nextNum}`,
        createdBy: user.uid,
        createdByName: user.displayName || user.email?.split("@")[0] || "Traveler",
        createdAt: new Date().toISOString(),
        snapshotActivities: currentActivities.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          date: a.date,
          time: a.time,
          location: a.location || "",
          notes: a.notes || "",
          trackingNumber: a.trackingNumber || "",
          dependsOnActivityIds: a.dependsOnActivityIds || [],
          openingTime: a.openingTime || "",
          closingTime: a.closingTime || "",
          estimatedWalkMins: a.estimatedWalkMins || 0,
          estimatedTransitMins: a.estimatedTransitMins || 0,
          requiresPermit: Boolean(a.requiresPermit),
          hasPermit: Boolean(a.hasPermit),
          isOptional: Boolean(a.isOptional),
        })),
      });
      setLabelDraft("");
    } catch (err) {
      console.error("Failed saving itinerary snapshot:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreSnapshot = async (ver: ItineraryVersion) => {
    if (restoringId) return;
    setRestoringId(ver.id);
    try {
      // Preserve current itinerary state automatically before atomic restore
      await handleSaveSnapshot(`Pre-rollback backup (before restoring v${ver.versionNumber})`);

      const batch = writeBatch(db);
      for (const act of currentActivities) {
        batch.delete(doc(db, "activities", act.id));
      }
      for (const snapAct of ver.snapshotActivities) {
        const newRef = doc(collection(db, "activities"));
        batch.set(newRef, {
          ...snapAct,
          id: newRef.id,
          tripId,
          restoredFromVersion: ver.versionNumber,
        });
      }
      await batch.commit();
      emitAeroEvent(
        "itinerary.updated",
        { restoredVersion: ver.versionNumber },
        { tripId, actorUid: user.uid }
      );
    } catch (err) {
      console.error("Failed restoring snapshot:", err);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-500" /> Itinerary Version History &amp; Rollback
          </h4>
          <p className="text-xs text-zinc-500 mt-0.5">
            Save immutable checkpoints before major edits; rollback automatically preserves your current plan first.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={labelDraft}
            onChange={(e) => setLabelDraft(e.target.value)}
            placeholder="Snapshot label..."
            className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => handleSaveSnapshot()}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save Snapshot
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-xs text-zinc-500 flex items-center gap-2 py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading version history...
        </div>
      ) : versions.length === 0 ? (
        <p className="text-xs text-zinc-500">
          No snapshots saved yet. Save a version checkpoint whenever your group locks in a plan.
        </p>
      ) : (
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {versions.map((ver) => (
            <div
              key={ver.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] px-4 py-3 text-xs"
            >
              <div>
                <p className="font-bold text-zinc-900 dark:text-white">
                  v{ver.versionNumber} — {ver.label}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {ver.snapshotActivities.length} events • by {ver.createdByName} on{" "}
                  {new Date(ver.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(restoringId)}
                onClick={() => handleRestoreSnapshot(ver)}
                className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-bold text-[11px] flex items-center gap-1.5 self-start sm:self-auto"
              >
                {restoringId === ver.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

