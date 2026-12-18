"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useTravelerAuth } from "../lib/useTravelerAuth";
import { uploadFileToCloudinary } from "../lib/cloudinaryClient";
import { isTripExpired } from "../lib/tripCleanup";
import Sidebar from "../components/Sidebar";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import LoadingWidget from "../components/LoadingWidget";
import ConfirmDialog from "../components/ConfirmDialog";
import TopBarUserPill from "../components/TopBarUserPill";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderLock,
  Globe,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Loader2,
  Lock,
  Menu,
  PlaneTakeoff,
  Plus,
  Search,
  Send,
  ShieldCheck,
  StickyNote,
  Trash2,
  UploadCloud,
  Users,
  X,
} from "lucide-react";

interface SharedTripRef {
  tripId: string;
  tripTitle: string;
  tripVaultDocId: string;
  visibility?: string;
}

interface PersonalVaultDoc {
  id: string;
  title: string;
  category: string;
  kind?: "file" | "note";
  noteText?: string;
  url?: string;
  publicId?: string;
  resourceType?: string;
  fileName?: string;
  mimeType?: string;
  bytes?: number;
  sharedTrips?: SharedTripRef[];
  createdAt?: unknown;
}

interface TripOption {
  id: string;
  title: string;
  startDate?: string;
  endDate?: string;
}

const CATEGORIES = [
  "Passport / ID",
  "Visa / Permit",
  "Flight / Boarding",
  "Hotel Voucher",
  "Insurance",
  "Receipt / Invoice",
  "Other Document",
];

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function PersonalVaultPage() {
  const { user, isAuthLoading } = useTravelerAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [docs, setDocs] = useState<PersonalVaultDoc[]>([]);
  const [trips, setTrips] = useState<TripOption[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Upload / Note state
  const [showAddForm, setShowAddForm] = useState(false);
  const [entryMode, setEntryMode] = useState<"file" | "note">("file");
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState(CATEGORIES[0]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [noteText, setNoteText] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Share to Trip modal state
  const [shareDocTarget, setShareDocTarget] = useState<PersonalVaultDoc | null>(null);
  const [targetTripId, setTargetTripId] = useState("");
  const [shareVisibility, setShareVisibility] = useState<"private" | "group">("private");
  const [isSharingToTrip, setIsSharingToTrip] = useState(false);

  // Delete state
  const [docToDelete, setDocToDelete] = useState<PersonalVaultDoc | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPersonalDocsServer = useCallback(async () => {
    if (!user) return false;
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/vault/personal", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 503) return false;
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Failed loading personal vault.");
      }
      const data = await res.json();
      setDocs(Array.isArray(data?.docs) ? data.docs : []);
      return true;
    } catch (err) {
      console.error("Server personal vault fetch error:", err);
      return false;
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let unsubVault: (() => void) | null = null;
    let cancelled = false;

    const initVault = async () => {
      const loadedFromServer = await fetchPersonalDocsServer();
      if (cancelled || loadedFromServer) return;

      const qVault = query(
        collection(db, "users", user.uid, "personal_vault"),
        orderBy("createdAt", "desc")
      );
      unsubVault = onSnapshot(
        qVault,
        (snap) => {
          setDocs(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PersonalVaultDoc, "id">),
            }))
          );
        },
        (err) => {
          console.error("Failed loading personal vault:", err);
          setErrorMsg("Unable to load Personal Vault. Please check permissions or refresh.");
        }
      );
    };

    void initVault();

    const qTrips = query(
      collection(db, "trips"),
      where("members", "array-contains", user.uid)
    );
    const unsubTrips = onSnapshot(qTrips, (snap) => {
      const available = snap.docs
        .map((d) => ({
          id: d.id,
          title: String(d.data().title || "Trip"),
          startDate: d.data().startDate ? String(d.data().startDate) : undefined,
          endDate: d.data().endDate ? String(d.data().endDate) : undefined,
        }))
        .filter((t) => !isTripExpired(t.endDate))
        .sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""));

      setTrips(available);
      setTargetTripId((prev) =>
        prev && available.some((t) => t.id === prev) ? prev : available[0]?.id || ""
      );
    });

    return () => {
      cancelled = true;
      unsubVault?.();
      unsubTrips();
    };
  }, [user, fetchPersonalDocsServer]);

  const filteredDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return docs.filter((item) => {
      const catOk = categoryFilter === "All" || item.category === categoryFilter;
      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.fileName || "").toLowerCase().includes(q) ||
        (item.noteText || "").toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [docs, categoryFilter, searchTerm]);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isUploading) return;

    setErrorMsg(null);
    setStatusBanner(null);

    if (entryMode === "file" && !selectedFile) {
      setErrorMsg("Please choose a file (image, PDF, or document) to store.");
      return;
    }

    if (entryMode === "note" && !noteText.trim()) {
      setErrorMsg("Please enter the details or data you want to store.");
      return;
    }

    setIsUploading(true);
    try {
      let payload: Record<string, unknown>;

      if (entryMode === "file" && selectedFile) {
        if (selectedFile.size > 10 * 1024 * 1024) {
          throw new Error("File size exceeds 10 MB limit.");
        }
        const uploaded = await uploadFileToCloudinary(
          selectedFile,
          `aero-travel/personal/${user.uid}`
        );

        payload = {
          kind: "file",
          title: docTitle.trim() || selectedFile.name,
          category: docCategory,
          url: uploaded.url,
          publicId: uploaded.publicId,
          resourceType: uploaded.resourceType,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          bytes: uploaded.bytes,
        };
      } else {
        payload = {
          kind: "note",
          title: docTitle.trim() || "Saved Travel Info",
          category: docCategory,
          noteText: noteText.trim(),
        };
      }

      let token = await user.getIdToken();
      let saveRes = await fetch("/api/vault/personal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (saveRes.status === 401) {
        token = await user.getIdToken(true);
        saveRes = await fetch("/api/vault/personal", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
      }

      if (saveRes.status === 503 || saveRes.status >= 500) {
        await addDoc(collection(db, "users", user.uid, "personal_vault"), {
          ...payload,
          sharedTrips: [],
          createdAtMs: Date.now(),
          createdAt: serverTimestamp(),
        });
      } else {
        const saveData = await saveRes.json().catch(() => ({}));
        if (!saveRes.ok) {
          throw new Error(saveData?.error || "Failed saving document record to Firebase.");
        }
        if (saveData?.doc) {
          setDocs((prev) => [saveData.doc as PersonalVaultDoc, ...prev]);
        } else {
          await fetchPersonalDocsServer();
        }
      }

      setDocTitle("");
      setSelectedFile(null);
      setNoteText("");
      setShowAddForm(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setStatusBanner("Saved to your permanent Personal Vault.");
    } catch (err) {
      console.error("Personal vault upload failed:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed saving document.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleShareToTrip = async () => {
    if (!user || !shareDocTarget || !targetTripId || isSharingToTrip) return;

    setIsSharingToTrip(true);
    setErrorMsg(null);
    try {
      const selectedTrip = trips.find((t) => t.id === targetTripId);
      const uploaderName = user.displayName || user.email?.split("@")[0] || "Traveler";

      let sharePayload: Record<string, unknown>;

      if (shareDocTarget.kind === "note" || !shareDocTarget.url) {
        const blob = new Blob(
          [`${shareDocTarget.title}\nCategory: ${shareDocTarget.category}\n\n${shareDocTarget.noteText || ""}`],
          { type: "text/plain" }
        );
        const noteFile = new File(
          [blob],
          `${shareDocTarget.title.replace(/[^a-z0-9-_]/gi, "_")}.txt`,
          { type: "text/plain" }
        );
        const uploaded = await uploadFileToCloudinary(
          noteFile,
          `aero-travel/trips/${targetTripId}/vault`
        );
        sharePayload = {
          tripId: targetTripId,
          personalDocId: shareDocTarget.id,
          title: shareDocTarget.title,
          category: shareDocTarget.category,
          visibility: shareVisibility,
          url: uploaded.url,
          publicId: uploaded.publicId,
          resourceType: uploaded.resourceType,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          bytes: uploaded.bytes,
          uploadedByName: uploaderName,
        };
      } else {
        sharePayload = {
          tripId: targetTripId,
          personalDocId: shareDocTarget.id,
          title: shareDocTarget.title,
          category: shareDocTarget.category,
          visibility: shareVisibility,
          url: shareDocTarget.url,
          publicId: shareDocTarget.publicId || "",
          resourceType: shareDocTarget.resourceType || "image",
          fileName: shareDocTarget.fileName || shareDocTarget.title,
          mimeType: shareDocTarget.mimeType || "application/octet-stream",
          bytes: shareDocTarget.bytes || 0,
          uploadedByName: uploaderName,
        };
      }

      const token = await user.getIdToken();
      const res = await fetch("/api/vault/share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sharePayload),
      });

      if (res.status === 503) {
        await addDoc(collection(db, "trips", targetTripId, "vault"), {
          title: sharePayload.title,
          category: sharePayload.category,
          visibility: sharePayload.visibility,
          url: sharePayload.url,
          publicId: sharePayload.publicId,
          resourceType: sharePayload.resourceType,
          fileName: sharePayload.fileName,
          mimeType: sharePayload.mimeType,
          bytes: sharePayload.bytes,
          uploadedBy: user.uid,
          uploadedByName: uploaderName,
          fromPersonalVault: true,
          personalDocId: shareDocTarget.id,
          createdAt: serverTimestamp(),
        });
      } else {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || "Could not add document to that trip's vault.");
        }
        if (data?.sharedEntry) {
          setDocs((prev) =>
            prev.map((d) =>
              d.id === shareDocTarget.id
                ? {
                    ...d,
                    sharedTrips: [...(d.sharedTrips || []), data.sharedEntry as SharedTripRef],
                  }
                : d
            )
          );
        }
      }

      setStatusBanner(
        `Added "${shareDocTarget.title}" to ${selectedTrip?.title || "Trip"} Vault (${
          shareVisibility === "group" ? "Public to Group" : "Private — Only You"
        }).`
      );
      setShareDocTarget(null);
    } catch (err) {
      console.error("Failed sharing to trip vault:", err);
      setErrorMsg(
        err instanceof Error ? err.message : "Could not add document to that trip's vault."
      );
    } finally {
      setIsSharingToTrip(false);
    }
  };

  const handleDeleteConfirm = async (scope: "personal" | "both") => {
    if (!user || !docToDelete || isDeleting) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const token = await user.getIdToken();
      const delRes = await fetch(
        `/api/vault/personal?id=${encodeURIComponent(docToDelete.id)}&scope=${scope}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      let shouldDestroyAsset = scope === "both" || !(docToDelete.sharedTrips?.length);

      if (delRes.status === 503) {
        if (scope === "both" && docToDelete.sharedTrips?.length) {
          await Promise.all(
            docToDelete.sharedTrips.map((st) =>
              deleteDoc(doc(db, "trips", st.tripId, "vault", st.tripVaultDocId)).catch(() => {})
            )
          );
        }
        await deleteDoc(doc(db, "users", user.uid, "personal_vault", docToDelete.id));
      } else {
        const delData = await delRes.json().catch(() => ({}));
        if (!delRes.ok) {
          throw new Error(delData?.error || "Could not delete document.");
        }
        if (typeof delData?.shouldDestroyAsset === "boolean") {
          shouldDestroyAsset = delData.shouldDestroyAsset;
        }
      }

      if (shouldDestroyAsset && docToDelete.publicId) {
        await fetch("/api/cloudinary/upload", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assets: [
              {
                publicId: docToDelete.publicId,
                resourceType: docToDelete.resourceType || "image",
              },
            ],
          }),
        }).catch(() => {});
      }

      setDocs((prev) => prev.filter((d) => d.id !== docToDelete.id));
      const deletedTitle = docToDelete.title;
      setDocToDelete(null);
      setStatusBanner(
        scope === "both"
          ? `Deleted "${deletedTitle}" from both Personal Vault and Trip Vaults.`
          : docToDelete.sharedTrips?.length
          ? `Removed "${deletedTitle}" from Personal Vault (kept in Trip Vault until the trip ends).`
          : `Deleted "${deletedTitle}" from Personal Vault.`
      );
    } catch (err) {
      console.error("Failed deleting personal vault doc:", err);
      setErrorMsg(err instanceof Error ? err.message : "Could not delete document.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isAuthLoading || !user) {
    return <LoadingWidget fullScreen />;
  }

  const activeSharedTripsForDelete = (docToDelete?.sharedTrips || []).filter((st) =>
    trips.some((t) => t.id === st.tripId)
  );
  const hasSharedCopiesToChoose = activeSharedTripsForDelete.length > 0;

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      <Sidebar
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 md:h-20 px-4 md:px-10 border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl flex items-center justify-between shrink-0 z-40 sticky top-0">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
            </div>
            <AeroBrandWordmark className="md:hidden h-[16px] w-auto text-zinc-900 dark:text-white" />
            <div className="hidden md:block">
              <h2 className="text-xl font-black tracking-tighter text-zinc-900 dark:text-white">Personal Vault</h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Encrypted permanent document storage</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <TopBarUserPill />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-2 rounded-xl border border-zinc-200/70 dark:border-white/15"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-8 lg:p-12 pb-28 md:pb-12 custom-scrollbar">
          <div className="max-w-5xl mx-auto space-y-6">
            {/* Page Title + Primary CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold mb-2">
                  <InfinityIcon className="h-3.5 w-3.5" />
                  Permanent Storage • Never Auto-Expires
                </div>
                <h1 className="text-3xl font-black tracking-tight flex items-center gap-2.5">
                  <FolderLock className="h-7 w-7 text-emerald-500" /> Personal Document Vault
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  Keep your passport, visas, tickets, PDFs, and notes forever — send any item privately or publicly to an upcoming trip whenever you want.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setErrorMsg(null);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider shadow-sm transition-colors self-start sm:self-auto shrink-0"
              >
                {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showAddForm ? "Close" : "Add Document / Data"}
              </button>
            </div>

            {statusBanner && (
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {statusBanner}
                </span>
                <button type="button" onClick={() => setStatusBanner(null)} aria-label="Dismiss">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg(null)} aria-label="Dismiss">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Add Document or Note Form */}
            {showAddForm && (
              <form
                onSubmit={handleSaveEntry}
                className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/70 p-6 shadow-sm space-y-5 animate-in fade-in slide-in-from-top-2"
              >
                <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-950 p-1 border border-zinc-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setEntryMode("file")}
                    className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      entryMode === "file"
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
                        : "text-zinc-500"
                    }`}
                  >
                    <UploadCloud className="h-3.5 w-3.5" /> File / Image / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMode("note")}
                    className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      entryMode === "note"
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm"
                        : "text-zinc-500"
                    }`}
                  >
                    <StickyNote className="h-3.5 w-3.5" /> Secure Data / Note
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Title
                    </label>
                    <input
                      type="text"
                      placeholder={entryMode === "file" ? "e.g. Indian Passport, Aadhaar, Visa PDF" : "e.g. Insurance Policy Number"}
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Category
                    </label>
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-sm font-medium focus:outline-none focus:border-emerald-500"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {entryMode === "file" ? (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setSelectedFile(file);
                        if (file && !docTitle.trim()) {
                          setDocTitle(file.name.replace(/\.[^.]+$/, ""));
                        }
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full rounded-2xl border-2 border-dashed border-zinc-300 dark:border-white/15 hover:border-emerald-500/60 p-7 text-center transition-colors bg-zinc-50/70 dark:bg-zinc-950/40"
                    >
                      <UploadCloud className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                      {selectedFile ? (
                        <p className="text-sm font-bold text-zinc-900 dark:text-white">
                          {selectedFile.name}{" "}
                          <span className="text-zinc-500 font-medium">
                            ({formatBytes(selectedFile.size)})
                          </span>
                        </p>
                      ) : (
                        <>
                          <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                            Click to pick any Image, PDF, or Document
                          </p>
                          <p className="text-xs text-zinc-500 mt-1">
                            Stored securely in Cloudinary up to 10 MB • Never deleted unless you remove it
                          </p>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                      Stored Data / Reference Info
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Paste confirmation codes, emergency numbers, policy IDs, or notes..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="w-full rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 p-4 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    Private to your account until you share it to a trip.
                  </p>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="px-6 py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
                  >
                    {isUploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {isUploading ? "Saving..." : "Save to Vault"}
                  </button>
                </div>
              </form>
            )}

            {/* Search + Category Filter */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search documents, passes, notes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200 dark:border-white/10 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
                {["All", ...CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                      categoryFilter === cat
                        ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                        : "bg-white dark:bg-zinc-900/70 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Documents Grid */}
            {filteredDocs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-white/10 p-12 text-center space-y-3 bg-white/40 dark:bg-zinc-900/30">
                <FolderLock className="h-10 w-10 text-emerald-500 mx-auto" />
                <h2 className="text-lg font-black">
                  {docs.length === 0 ? "Your Personal Vault is empty" : "No matching documents"}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 max-w-md mx-auto">
                  Upload IDs, visas, flight tickets, medical cards, or quick travel notes once — keep them safe permanently and attach them to any trip in one click.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDocs.map((item) => {
                  const isImage = item.mimeType?.startsWith("image/");
                  const isNote = item.kind === "note" || !item.url;
                  const activeLinks = (item.sharedTrips || []).filter((st) =>
                    trips.some((t) => t.id === st.tripId)
                  );

                  return (
                    <div
                      key={item.id}
                      className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-11 w-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                              {isNote ? (
                                <StickyNote className="h-5 w-5" />
                              ) : isImage ? (
                                <ImageIcon className="h-5 w-5" />
                              ) : (
                                <FileText className="h-5 w-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                {item.category}
                              </span>
                              <h3 className="font-bold text-base text-zinc-900 dark:text-white truncate">
                                {item.title}
                              </h3>
                              <p className="text-xs text-zinc-500 truncate">
                                {isNote
                                  ? "Saved Note / Reference"
                                  : `${item.fileName || "Document"}${
                                      item.bytes ? ` • ${formatBytes(item.bytes)}` : ""
                                    }`}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDocToDelete(item)}
                            title="Delete permanently"
                            className="p-2 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {activeLinks.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {activeLinks.map((st, idx) => (
                              <span
                                key={`${st.tripId}-${idx}`}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-white/10"
                              >
                                {st.visibility === "group" ? (
                                  <Users className="h-2.5 w-2.5 text-emerald-500" />
                                ) : (
                                  <Lock className="h-2.5 w-2.5 text-amber-500" />
                                )}
                                In {st.tripTitle}
                              </span>
                            ))}
                          </div>
                        )}

                        {isNote && item.noteText && (
                          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-white/5 p-3.5 text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap max-h-28 overflow-y-auto">
                            {item.noteText}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-white/5">
                        <div className="flex items-center gap-2">
                          {item.url && (
                            <>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                              >
                                <ExternalLink className="h-3.5 w-3.5" /> Open
                              </a>
                              <a
                                href={`/api/cloudinary/download?url=${encodeURIComponent(
                                  item.url
                                )}&name=${encodeURIComponent(item.fileName || item.title)}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" /> Download
                              </a>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setShareDocTarget(item);
                            setShareVisibility("private");
                            if (!targetTripId && trips[0]) setTargetTripId(trips[0].id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
                        >
                          <Send className="h-3.5 w-3.5" /> Add to Trip
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add to Trip Vault Modal (only shows non-expired trips) */}
      {shareDocTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-zinc-900 dark:text-white">
                  Add to Trip Vault
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-xs">
                  Sharing &ldquo;{shareDocTarget.title}&rdquo; to an active or upcoming trip.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareDocTarget(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {trips.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-white/10 p-5 text-center space-y-2">
                <p className="text-xs font-semibold text-zinc-500">
                  No active or upcoming trips available. Create or join a trip first.
                </p>
                <Link
                  href="/"
                  className="inline-block px-4 py-2 rounded-full bg-emerald-500 text-zinc-950 text-xs font-black"
                >
                  Go to Dashboard
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                    Select Available Trip
                  </label>
                  <select
                    value={targetTripId}
                    onChange={(e) => setTargetTripId(e.target.value)}
                    className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-emerald-500"
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                    Visibility in Trip Vault
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShareVisibility("private")}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        shareVisibility === "private"
                          ? "border-emerald-500 bg-emerald-500/10"
                          : "border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-white">
                        <Lock className="h-3.5 w-3.5 text-emerald-500" /> Private
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Only you can see this in the trip.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShareVisibility("group")}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        shareVisibility === "group"
                          ? "border-emerald-500 bg-emerald-500/10"
                          : "border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black text-zinc-900 dark:text-white">
                        <Users className="h-3.5 w-3.5 text-emerald-500" /> Public
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Shared with all trip members.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShareDocTarget(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSharingToTrip}
                    onClick={handleShareToTrip}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isSharingToTrip ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Globe className="h-3.5 w-3.5" />
                    )}
                    {isSharingToTrip ? "Adding..." : "Add to Trip Vault"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Two-Option Delete Modal when shared to active Trip Vault(s) */}
      {docToDelete && hasSharedCopiesToChoose && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-black text-zinc-900 dark:text-white">
                  Where do you want to delete this?
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  &ldquo;{docToDelete.title}&rdquo; was also added to:{" "}
                  <strong className="text-zinc-800 dark:text-zinc-200">
                    {Array.from(new Set(activeSharedTripsForDelete.map((s) => s.tripTitle))).join(", ")}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => handleDeleteConfirm("personal")}
                className="w-full text-left p-4 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-zinc-950/60 hover:border-emerald-500/50 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-black text-zinc-900 dark:text-white">
                  Delete from Personal Vault Only
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Keeps the copy inside your trip(s). It will automatically expire and delete when the trip ends.
                </p>
              </button>

              <button
                type="button"
                disabled={isDeleting}
                onClick={() => handleDeleteConfirm("both")}
                className="w-full text-left p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/15 transition-colors disabled:opacity-50"
              >
                <p className="text-xs font-black text-rose-600 dark:text-rose-400">
                  Delete from Both (Personal &amp; Trip Vaults)
                </p>
                <p className="text-[11px] text-rose-500/80 mt-0.5">
                  Removes it immediately from Personal Vault and from all linked Trip Vaults.
                </p>
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDocToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standard Confirm Dialog when NOT shared to any active trip */}
      <ConfirmDialog
        isOpen={Boolean(docToDelete && !hasSharedCopiesToChoose)}
        title="Delete from Personal Vault?"
        message={
          docToDelete
            ? `Permanently delete "${docToDelete.title}"? This removes it from your permanent Vault.`
            : ""
        }
        confirmText="Delete Permanently"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={() => handleDeleteConfirm("personal")}
        onCancel={() => {
          if (!isDeleting) setDocToDelete(null);
        }}
      />
    </div>
  );
}
