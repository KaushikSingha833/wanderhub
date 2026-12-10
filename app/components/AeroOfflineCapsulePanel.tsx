"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import QRCode from "qrcode";
import { db } from "../lib/firebase";
import {
  ItinerarySnapshotActivity,
  OfflineCapsuleCategory,
  OfflineQueuedOperation,
  OfflineTripCapsule,
} from "../lib/adaptiveTypes";
import {
  deleteOfflineCapsule,
  deleteOfflineOperation,
  enqueueOfflineOperation,
  estimateJsonBytes,
  getOfflineCapsule,
  listOfflineOperations,
  saveOfflineCapsule,
} from "../lib/offlineDb";
import { syncOfflineOperations } from "../lib/offlineSync";
import {
  CheckCircle2,
  CloudOff,
  Download,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";

const CATEGORY_OPTIONS: Array<{ id: OfflineCapsuleCategory; label: string }> = [
  { id: "itinerary", label: "Complete Itinerary" },
  { id: "vault_metadata", label: "Travel Vault Doc Links" },
  { id: "checklist", label: "Preparation Checklist" },
  { id: "crew_contacts", label: "Approved Crew Contacts" },
  { id: "expenses", label: "Recent Expenses" },
  { id: "emergency", label: "Emergency Card & Phrases" },
];

export default function AeroOfflineCapsulePanel({
  tripId,
  tripTitle,
  startDate,
  endDate,
  user,
  activities,
  checklist,
  crewContacts,
  isOnline,
}: {
  tripId: string;
  tripTitle: string;
  startDate: string;
  endDate: string;
  user: FirebaseUser;
  activities: ItinerarySnapshotActivity[];
  checklist: Array<{ id: string; name: string; isChecked: boolean }>;
  crewContacts: Array<{ uid: string; name: string; phone?: string; homeCity?: string }>;
  isOnline: boolean;
}) {
  const [capsule, setCapsule] = useState<OfflineTripCapsule | null>(null);
  const [queuedOps, setQueuedOps] = useState<OfflineQueuedOperation[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<
    OfflineCapsuleCategory[]
  >([
    "itinerary",
    "vault_metadata",
    "checklist",
    "crew_contacts",
    "expenses",
    "emergency",
  ]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSummaryMsg, setSyncSummaryMsg] = useState<string | null>(null);

  // Offline action forms
  const [offExpTitle, setOffExpTitle] = useState("");
  const [offExpAmount, setOffExpAmount] = useState("");
  const [offExpCategory, setOffExpCategory] = useState("Food");
  const [offNoteText, setOffNoteText] = useState("");

  // Emergency Card + QR
  const [emergencyNumbers, setEmergencyNumbers] = useState("Police 100 / Ambulance 108 / 112");
  const [hotelAddress, setHotelAddress] = useState("");
  const [trustedContact, setTrustedContact] = useState("");
  const [localPhrases, setLocalPhrases] = useState("Hello / Help / Hospital / Station");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const reloadLocal = async () => {
    const [cap, ops] = await Promise.all([
      getOfflineCapsule(user.uid, tripId),
      listOfflineOperations(user.uid, tripId),
    ]);
    setCapsule(cap);
    setQueuedOps(ops);
    if (cap?.emergencyCard) {
      setEmergencyNumbers(cap.emergencyCard.emergencyNumbers);
      setHotelAddress(cap.emergencyCard.hotelAddress);
      setTrustedContact(cap.emergencyCard.trustedContact);
      setLocalPhrases(cap.emergencyCard.localPhrases);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    void reloadLocal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, user.uid]);

  // Generate QR code only with explicitly non-sensitive emergency info
  useEffect(() => {
    const safePayload = [
      `AERO EMERGENCY CARD (${tripTitle})`,
      `Traveler: ${user.displayName || "Traveler"}`,
      hotelAddress ? `Stay: ${hotelAddress}` : "",
      trustedContact ? `Emergency Contact: ${trustedContact}` : "",
      `Emergency Lines: ${emergencyNumbers}`,
    ]
      .filter(Boolean)
      .join("\n");

    QRCode.toDataURL(safePayload, { width: 160, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [tripTitle, user.displayName, hotelAddress, trustedContact, emergencyNumbers]);

  const toggleCategory = (cat: OfflineCapsuleCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleDownloadCapsule = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const vaultSnap = selectedCategories.includes("vault_metadata")
        ? await getDocs(collection(db, "trips", tripId, "vault")).catch(() => null)
        : null;

      const vaultDocs = vaultSnap
        ? vaultSnap.docs.map((d) => ({
            id: d.id,
            name: String(d.data().name || "Document"),
            category: String(d.data().category || "doc"),
            fileUrl: String(d.data().fileUrl || ""),
          }))
        : [];

      const draft: OfflineTripCapsule = {
        schemaVersion: 1,
        uid: user.uid,
        tripId,
        tripTitle,
        startDate,
        endDate,
        downloadedAt: new Date().toISOString(),
        categories: selectedCategories,
        estimatedBytes: 0,
        activities: selectedCategories.includes("itinerary") ? activities : [],
        checklist: selectedCategories.includes("checklist") ? checklist : [],
        expenses: capsule?.expenses || [],
        crewContacts: selectedCategories.includes("crew_contacts")
          ? crewContacts
          : [],
        vaultDocs,
        emergencyCard: {
          emergencyNumbers,
          hotelAddress,
          trustedContact,
          localPhrases,
        },
        offlineNotes: capsule?.offlineNotes || [],
      };
      draft.estimatedBytes = estimateJsonBytes(draft);
      await saveOfflineCapsule(draft);
      setCapsule(draft);
      setSyncSummaryMsg("Offline Capsule saved locally inside IndexedDB.");
    } catch (err) {
      console.error("Failed downloading Offline Capsule:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleQueueOfflineExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(offExpAmount);
    if (!offExpTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;

    const idKey = `offexp_${user.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const op: OfflineQueuedOperation = {
      id: idKey,
      idempotencyKey: idKey,
      uid: user.uid,
      tripId,
      opType: "add_expense",
      payload: {
        title: offExpTitle.trim(),
        amount: amt,
        category: offExpCategory,
        payerName: user.displayName?.split(" ")[0] || "Me",
      },
      status: "saved_locally",
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    await enqueueOfflineOperation(op);
    setOffExpTitle("");
    setOffExpAmount("");
    await reloadLocal();
  };

  const handleQueueOfflineNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offNoteText.trim()) return;
    const idKey = `offnote_${user.uid}_${Date.now()}`;
    await enqueueOfflineOperation({
      id: idKey,
      idempotencyKey: idKey,
      uid: user.uid,
      tripId,
      opType: "add_note",
      payload: { text: offNoteText.trim() },
      status: "saved_locally",
      attempts: 0,
      createdAt: new Date().toISOString(),
    });
    setOffNoteText("");
    await reloadLocal();
  };

  const handleSyncNow = async () => {
    if (isSyncing || !isOnline) return;
    setIsSyncing(true);
    setSyncSummaryMsg(null);
    try {
      const res = await syncOfflineOperations(user.uid, tripId);
      await reloadLocal();
      setSyncSummaryMsg(
        `Sync complete: ${res.synced} synced, ${res.failed} failed, ${res.conflicts} conflicts.`
      );
    } catch {
      setSyncSummaryMsg("Synchronization could not complete. Local drafts preserved.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteCapsule = async () => {
    await deleteOfflineCapsule(user.uid, tripId);
    setCapsule(null);
  };

  const pendingCount = queuedOps.filter((o) => o.status !== "synced").length;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Status Banner */}
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${
                  isOnline
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {isOnline ? "Online Ready" : "Offline Mode — Local Storage Active"}
              </span>
              {pendingCount > 0 && (
                <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-sky-500/15 text-sky-500">
                  {pendingCount} Pending Sync
                </span>
              )}
            </div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              AERO Offline Capsule
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Download your itinerary, emergency numbers, and crew contacts to IndexedDB; queue expenses offline and sync exactly once on reconnect.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!isOnline || isSyncing || pendingCount === 0}
              onClick={handleSyncNow}
              className="px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-black uppercase tracking-widest disabled:opacity-40 flex items-center gap-1.5"
            >
              {isSyncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Sync Queue ({pendingCount})
            </button>

            <button
              type="button"
              onClick={handleDownloadCapsule}
              disabled={isDownloading}
              className="px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5"
            >
              {isDownloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {capsule ? "Refresh Capsule" : "Download Capsule"}
            </button>
          </div>
        </div>

        {/* Category toggles */}
        <div className="flex flex-wrap gap-2">
          {CATEGORY_OPTIONS.map((cat) => {
            const active = selectedCategories.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                  active
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                    : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-white/10 text-zinc-500"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {capsule && (
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Capsule Downloaded (Schema v{capsule.schemaVersion})
              </p>
              <p className="text-zinc-500">
                {(capsule.estimatedBytes / 1024).toFixed(1)} KB • {capsule.activities.length} events •{" "}
                {capsule.vaultDocs.length} vault docs • Updated{" "}
                {new Date(capsule.downloadedAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDeleteCapsule}
              className="px-3 py-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10 text-[11px] font-bold flex items-center gap-1 self-start sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Local Data
            </button>
          </div>
        )}

        {syncSummaryMsg && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {syncSummaryMsg}
          </p>
        )}
      </div>

      {/* Offline Queue Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
          <h4 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
            <CloudOff className="h-4 w-4 text-emerald-500" /> Record Offline Changes
          </h4>
          <p className="text-[11px] text-zinc-500">
            Items logged here stay marked &ldquo;Saved locally&rdquo; until verified online sync — never misreported as delivered to crew.
          </p>

          <form onSubmit={handleQueueOfflineExpense} className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Expense title"
                value={offExpTitle}
                onChange={(e) => setOffExpTitle(e.target.value)}
                className="col-span-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={1}
                placeholder="Amount"
                value={offExpAmount}
                onChange={(e) => setOffExpAmount(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={offExpCategory}
                onChange={(e) => setOffExpCategory(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              >
                <option>Food</option>
                <option>Transport</option>
                <option>Stay</option>
                <option>Activities</option>
              </select>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-wider"
              >
                Queue Expense Locally
              </button>
            </div>
          </form>

          <form onSubmit={handleQueueOfflineNote} className="flex gap-2 pt-2 border-t border-zinc-200 dark:border-white/10">
            <input
              type="text"
              placeholder="Field / meeting note..."
              value={offNoteText}
              onChange={(e) => setOffNoteText(e.target.value)}
              className="flex-1 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[11px] font-black uppercase"
            >
              Save Note
            </button>
          </form>

          {queuedOps.length > 0 && (
            <div className="space-y-2 pt-2 max-h-52 overflow-y-auto">
              {queuedOps.map((op) => (
                <div
                  key={op.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-zinc-900 dark:text-white">
                      {op.opType === "add_expense"
                        ? `${String(op.payload.title)} (${String(op.payload.amount)})`
                        : String(op.payload.text || op.opType)}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Status:{" "}
                      <span
                        className={
                          op.status === "synced"
                            ? "text-emerald-500 font-bold"
                            : op.status === "failed" || op.status === "conflict_review"
                            ? "text-rose-500 font-bold"
                            : "text-amber-500 font-bold"
                        }
                      >
                        {op.status.replace("_", " ")}
                      </span>
                      {op.errorMessage ? ` • ${op.errorMessage}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteOfflineOperation(op.id);
                      await reloadLocal();
                    }}
                    className="p-1.5 text-zinc-400 hover:text-rose-500"
                    title="Discard queued item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Printable Offline Emergency Card + Non-Sensitive QR */}
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <QrCode className="h-4 w-4 text-emerald-500" /> Offline Emergency Card
            </h4>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-[11px] font-bold flex items-center gap-1"
            >
              <Printer className="h-3.5 w-3.5" /> Print Card
            </button>
          </div>

          <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-2.5 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Public QR encodes only non-sensitive help info (stay address &amp; emergency numbers). Never enter passport IDs or private medical notes here.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            <div className="sm:col-span-2 space-y-2">
              <input
                type="text"
                placeholder="Accommodation address"
                value={hotelAddress}
                onChange={(e) => setHotelAddress(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Trusted emergency contact phone"
                value={trustedContact}
                onChange={(e) => setTrustedContact(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Destination emergency lines"
                value={emergencyNumbers}
                onChange={(e) => setEmergencyNumbers(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Essential translated phrases"
                value={localPhrases}
                onChange={(e) => setLocalPhrases(e.target.value)}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 dark:border-white/10 bg-white p-3">
              {qrDataUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="Emergency card QR code"
                    className="w-32 h-32 object-contain"
                  />
                  <span className="text-[10px] font-bold text-zinc-500 mt-1">
                    Scan Offline Card
                  </span>
                </>
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

