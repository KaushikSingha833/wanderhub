"use client";

import { useEffect, useRef, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { deleteCloudinaryAssetIfUnused } from "../lib/tripCleanup";
import { uploadFileToCloudinary } from "../lib/cloudinaryClient";
import {
  EncryptedTextPayload,
  ensureIdentityKeyPair,
  getOrProvisionTripRoomKey,
  unwrapTripRoomKey,
} from "../lib/e2ee";
import ConfirmDialog from "./ConfirmDialog";
import EncryptedChatAttachmentView from "./EncryptedChatAttachment";
import {
  Download,
  ExternalLink,
  FileText,
  FolderLock,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";

interface VaultDoc {
  id: string;
  title: string;
  category: string;
  visibility: "group" | "private";
  url: string;
  publicId: string;
  resourceType: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  uploadedBy: string;
  uploadedByName: string;
  encrypted?: boolean;
  fileIv?: string;
  encMeta?: EncryptedTextPayload;
  createdAt?: any;
}

const VAULT_CATEGORIES = [
  "Flight / Boarding",
  "Hotel Voucher",
  "Visa / ID",
  "Insurance",
  "Ticket / Photo",
  "Document",
];

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function TravelVault({
  tripId,
  user,
  isExpired = false,
}: {
  tripId: string;
  user: FirebaseUser;
  isExpired?: boolean;
}) {
  const [docs, setDocs] = useState<VaultDoc[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [showUploadForm, setShowUploadForm] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState(VAULT_CATEGORIES[0]);
  const [docVisibility, setDocVisibility] = useState<"group" | "private">("group");
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [docToDelete, setDocToDelete] = useState<VaultDoc | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [tripRoomKey, setTripRoomKey] = useState<CryptoKey | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    // Resolve cached room key immediately (<2ms on repeat visits), falling back to legacy ECDH key doc
    const resolveKey = async () => {
      try {
        const fastKey = await getOrProvisionTripRoomKey(tripId);
        if (fastKey && active) {
          setTripRoomKey(fastKey);
          return;
        }
      } catch {
        // Fall through to legacy wrapped key lookup
      }
      try {
        await ensureIdentityKeyPair(user.uid);
        const snap = await getDoc(doc(db, "trips", tripId, "e2ee_keys", user.uid));
        if (!active || !snap.exists()) return;
        const legacyKey = await unwrapTripRoomKey(tripId, user.uid, snap.data());
        if (active && legacyKey) setTripRoomKey(legacyKey);
      } catch {
        // Ignore key resolution errors
      }
    };

    void resolveKey();
    return () => {
      active = false;
    };
  }, [tripId, user.uid]);

  useEffect(() => {
    const q = query(
      collection(db, "trips", tripId, "vault"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as VaultDoc[];
      setDocs(items);
      setIsLoading(false);
    });
    return () => unsub();
  }, [tripId]);

  const visibleDocs = docs.filter(
    (d) =>
      (d.visibility === "group" || d.uploadedBy === user.uid) &&
      (activeCategory === "All" || d.category === activeCategory)
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("File exceeds 10 MB limit.");
      e.target.value = "";
      return;
    }
    setSelectedFile(file);
    if (!docTitle.trim()) {
      setDocTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || isUploading) return;

    setIsUploading(true);
    setErrorMsg(null);

    try {
      const uploadData = await uploadFileToCloudinary(
        selectedFile,
        `aero-travel/trips/${tripId}/vault`
      );

      const shortName = user.displayName?.split(" ")[0] || "Someone";
      await addDoc(collection(db, "trips", tripId, "vault"), {
        title: docTitle.trim() || uploadData.fileName,
        category: docCategory,
        visibility: docVisibility,
        url: uploadData.url,
        publicId: uploadData.publicId,
        resourceType: uploadData.resourceType,
        fileName: uploadData.fileName,
        mimeType: uploadData.mimeType,
        bytes: uploadData.bytes,
        uploadedBy: user.uid,
        uploadedByName: shortName,
        createdAt: serverTimestamp(),
      });

      setSelectedFile(null);
      setDocTitle("");
      setDocVisibility("group");
      setShowUploadForm(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Vault upload error:", err);
      setErrorMsg("Failed to upload document.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!docToDelete || isDeleting) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteCloudinaryAssetIfUnused(
        tripId,
        docToDelete.publicId,
        docToDelete.resourceType || "image",
        { collection: "vault", docId: docToDelete.id }
      );
      await deleteDoc(doc(db, "trips", tripId, "vault", docToDelete.id));
      setDocToDelete(null);
    } catch (err) {
      console.error("Error deleting vault doc:", err);
      setErrorMsg("Could not delete document.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
            Travel Vault
          </h2>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm font-medium mt-1">
            Store boarding passes, hotel vouchers, visas, and insurance docs in one place.
          </p>
        </div>

        {!isExpired && (
          <button
            type="button"
            onClick={() => {
              setShowUploadForm(!showUploadForm);
              setErrorMsg(null);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-emerald-500 text-white dark:text-zinc-950 font-bold text-xs uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] active:scale-95 shrink-0"
          >
            <Plus className="h-4 w-4" />
            {showUploadForm ? "Close" : "Upload Doc"}
          </button>
        )}
      </div>

      {isExpired && (
        <div className="mb-6 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-600 dark:text-amber-400">
          This trip has ended — all uploaded documents and chat attachments are automatically cleared to protect your privacy and storage space.
        </div>
      )}

      {showUploadForm && (
        <form
          onSubmit={handleUpload}
          className="mb-8 p-6 rounded-3xl bg-white/70 dark:bg-zinc-900/60 border border-zinc-200 dark:border-white/10 shadow-sm space-y-5 animate-in fade-in slide-in-from-top-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xlsx,.xls"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-zinc-50/70 dark:bg-zinc-950/40"
          >
            <UploadCloud className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
            {selectedFile ? (
              <p className="text-sm font-bold text-zinc-900 dark:text-white">
                {selectedFile.name}{" "}
                <span className="text-zinc-400 font-medium">
                  ({formatBytes(selectedFile.size)})
                </span>
              </p>
            ) : (
              <>
                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                  Click to choose a PDF, image, or document
                </p>
                <p className="text-xs text-zinc-500 mt-1">Max 10 MB per file</p>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">
                Document Title
              </label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. Indigo Flight Boarding Pass"
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">
                Category
              </label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-900 dark:text-white outline-none focus:border-emerald-500"
              >
                {VAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">
                Visibility
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDocVisibility("group")}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    docVisibility === "group"
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400"
                      : "bg-zinc-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> Group
                </button>
                <button
                  type="button"
                  onClick={() => setDocVisibility("private")}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                    docVisibility === "private"
                      ? "bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400"
                      : "bg-zinc-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-500"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" /> Private
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-3.5 py-2 rounded-xl">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!selectedFile || isUploading}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              {isUploading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isUploading ? "Uploading..." : "Save to Vault"}
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 custom-scrollbar">
        {["All", ...VAULT_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
              activeCategory === cat
                ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-transparent"
                : "bg-white/60 dark:bg-zinc-900/40 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/10 hover:border-zinc-400"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 text-emerald-500 animate-spin" />
        </div>
      ) : visibleDocs.length === 0 ? (
        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white/60 dark:bg-zinc-900/40 p-12 text-center">
          <FolderLock className="h-10 w-10 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
            No documents in this view
          </h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
            Upload boarding passes, hotel confirmations, or save attachments directly from your trip chat.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleDocs.map((item) => {
            const isImage = item.mimeType?.startsWith("image/");
            const isOwner = item.uploadedBy === user.uid;

            return (
              <div
                key={item.id}
                className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white/70 dark:bg-zinc-900/50 p-4 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="flex items-start gap-3.5">
                  {isImage && !item.encrypted ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-14 w-14 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shrink-0"
                    >
                      <img
                        src={item.url}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    </a>
                  ) : (
                    <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                      <FileText className="h-6 w-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                        {item.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          item.visibility === "private"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {item.visibility === "private" ? (
                          <Lock className="h-2.5 w-2.5" />
                        ) : (
                          <Users className="h-2.5 w-2.5" />
                        )}
                        {item.visibility}
                      </span>
                    </div>

                    <h4 className="font-bold text-zinc-900 dark:text-white truncate">
                      {item.title}
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {item.uploadedByName} • {formatBytes(item.bytes)}
                    </p>
                  </div>
                </div>

                {item.encrypted ? (
                  <div className="space-y-2 pt-2 border-t border-zinc-200/70 dark:border-white/5">
                    <EncryptedChatAttachmentView
                      attachment={item}
                      aesKey={tripRoomKey}
                      isMe={false}
                      compact
                    />
                    {isOwner && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setDocToDelete(item)}
                          title="Delete document"
                          className="p-2 rounded-full text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-white/5">
                  <div className="flex items-center gap-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                    >
                      {isImage ? (
                        <ImageIcon className="h-3.5 w-3.5" />
                      ) : (
                        <ExternalLink className="h-3.5 w-3.5" />
                      )}
                      Open
                    </a>
                    <a
                      href={`/api/cloudinary/download?url=${encodeURIComponent(
                        item.url
                      )}&name=${encodeURIComponent(item.fileName)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500 text-white dark:text-zinc-950 hover:bg-emerald-400 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </a>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setDocToDelete(item)}
                      title="Delete document"
                      className="p-2 rounded-full text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        isOpen={Boolean(docToDelete)}
        title="Delete Document?"
        message={
          docToDelete
            ? `Permanently delete "${docToDelete.title}" from Travel Vault? This cannot be undone.`
            : ""
        }
        confirmText="Delete Document"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDocToDelete(null)}
      />
    </div>
  );
}

