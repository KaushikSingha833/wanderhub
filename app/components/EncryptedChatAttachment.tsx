"use client";

import { useEffect, useState } from "react";
import {
  decryptAttachmentMetadata,
  type EncryptedAttachmentMeta,
  type EncryptedChatAttachment as EncryptedChatAttachmentData,
  fetchAndDecryptAttachmentBlob,
} from "../lib/e2ee";
import {
  BookmarkPlus,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
} from "lucide-react";

const formatBytes = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function EncryptedChatAttachment({
  attachment,
  aesKey,
  isMe,
  compact = false,
  onSaveToVault,
  savedToVault,
}: {
  attachment: EncryptedChatAttachmentData;
  aesKey: CryptoKey | null;
  isMe: boolean;
  compact?: boolean;
  onSaveToVault?: () => void;
  savedToVault?: boolean;
}) {
  const [meta, setMeta] = useState<EncryptedAttachmentMeta | null>(() =>
    !attachment.encrypted
      ? {
          fileName: attachment.fileName || "Document",
          mimeType: attachment.mimeType || "application/octet-stream",
          bytes: attachment.bytes || 0,
        }
      : null
  );
  const [decryptedBlobUrl, setDecryptedBlobUrl] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [decryptError, setDecryptError] = useState(false);

  // Decrypt metadata first
  useEffect(() => {
    let active = true;
    if (!attachment.encrypted) {
      setMeta({
        fileName: attachment.fileName || "Document",
        mimeType: attachment.mimeType || "application/octet-stream",
        bytes: attachment.bytes || 0,
      });
      return;
    }
    if (!aesKey) {
      setMeta(null);
      return;
    }

    decryptAttachmentMetadata(aesKey, attachment)
      .then((parsed) => {
        if (active) {
          setMeta(parsed);
          setDecryptError(false);
        }
      })
      .catch(() => {
        if (active) setDecryptError(true);
      });

    return () => {
      active = false;
    };
  }, [attachment, aesKey]);

  // Auto-decrypt image thumbnails for smooth inline chat viewing
  useEffect(() => {
    if (!attachment.encrypted || !aesKey || !meta?.mimeType?.startsWith("image/")) {
      return;
    }
    let active = true;
    let createdUrl: string | null = null;

    setIsDecrypting(true);
    fetchAndDecryptAttachmentBlob(aesKey, attachment)
      .then(({ blobUrl }) => {
        createdUrl = blobUrl;
        if (active) {
          setDecryptedBlobUrl(blobUrl);
          setDecryptError(false);
        } else {
          URL.revokeObjectURL(blobUrl);
        }
      })
      .catch(() => {
        if (active) setDecryptError(true);
      })
      .finally(() => {
        if (active) setIsDecrypting(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachment, aesKey, meta?.mimeType]);

  const ensureDecryptedUrl = async (): Promise<{ url: string; fileName: string }> => {
    if (!attachment.encrypted) {
      return {
        url: attachment.url,
        fileName: meta?.fileName || attachment.fileName || "Document",
      };
    }
    if (!aesKey) {
      throw new Error("Missing encryption key.");
    }
    if (decryptedBlobUrl && meta) {
      return { url: decryptedBlobUrl, fileName: meta.fileName };
    }
    setIsDecrypting(true);
    try {
      const result = await fetchAndDecryptAttachmentBlob(aesKey, attachment);
      setDecryptedBlobUrl(result.blobUrl);
      setMeta(result.meta);
      return { url: result.blobUrl, fileName: result.meta.fileName };
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleOpen = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const { url } = await ensureDecryptedUrl();
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setDecryptError(true);
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!attachment.encrypted) {
      window.location.href = `/api/cloudinary/download?url=${encodeURIComponent(
        attachment.url
      )}&name=${encodeURIComponent(meta?.fileName || "document")}`;
      return;
    }
    try {
      const { url, fileName } = await ensureDecryptedUrl();
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      setDecryptError(true);
    }
  };

  if (attachment.encrypted && (!aesKey || decryptError)) {
    return (
      <div
        className={`flex items-center gap-2.5 p-3 rounded-2xl border text-xs ${
          isMe
            ? "bg-white/10 dark:bg-zinc-900/10 border-white/15"
            : "bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700"
        }`}
      >
        {decryptError ? (
          <Lock className="h-4 w-4 text-zinc-400 shrink-0" />
        ) : (
          <Loader2 className="h-4 w-4 text-emerald-500 animate-spin shrink-0" />
        )}
        <span className="font-medium opacity-80">
          {decryptError
            ? "Unavailable (sent from an earlier session)"
            : "Loading encrypted document..."}
        </span>
      </div>
    );
  }

  const isImage = meta?.mimeType?.startsWith("image/");
  const fileName = meta?.fileName || "Encrypted Document";
  const fileBytes = meta?.bytes ?? attachment.bytes;

  if (isImage) {
    const imgSrc = attachment.encrypted ? decryptedBlobUrl : attachment.url;
    return (
      <div className="space-y-2">
        {imgSrc ? (
          <button
            type="button"
            onClick={handleOpen}
            className="block w-full overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 text-left"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgSrc}
              alt={fileName}
              className={`${compact ? "max-h-48" : "max-h-64"} w-full object-cover hover:scale-[1.02] transition-transform`}
            />
          </button>
        ) : (
          <div className="h-36 rounded-2xl bg-zinc-500/10 flex items-center justify-center gap-2 text-xs opacity-75">
            <Loader2 className="h-4 w-4 animate-spin" /> Decrypting image...
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="truncate max-w-[170px] font-semibold opacity-80 flex items-center gap-1">
            {attachment.encrypted && <Lock className="h-3 w-3 text-emerald-500 shrink-0" />}
            {fileName}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDecrypting}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/25 transition-colors disabled:opacity-50"
            >
              {isDecrypting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
              Download
            </button>
            {onSaveToVault && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveToVault();
                }}
                disabled={savedToVault}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-500/15 hover:bg-zinc-500/25 font-bold transition-colors disabled:opacity-60"
              >
                <BookmarkPlus className="h-3 w-3" /> {savedToVault ? "Saved" : "Vault"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-2.5 p-3 rounded-2xl border ${
        isMe
          ? "bg-white/10 dark:bg-zinc-900/10 border-white/15 dark:border-zinc-900/15"
          : "bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold truncate flex items-center gap-1.5">
            {attachment.encrypted && <Lock className="h-3 w-3 text-emerald-500 shrink-0" />}
            <span className="truncate">{fileName}</span>
          </p>
          <p className="text-[11px] opacity-70 font-medium">{formatBytes(fileBytes)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleOpen}
          disabled={isDecrypting}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-zinc-500/15 hover:bg-zinc-500/25 transition-colors disabled:opacity-50"
        >
          {isDecrypting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ExternalLink className="h-3.5 w-3.5" />}
          Open
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDecrypting}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500 text-white dark:text-zinc-950 hover:bg-emerald-400 transition-colors disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> Download
        </button>
        {onSaveToVault && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSaveToVault();
            }}
            disabled={savedToVault}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-zinc-500/15 hover:bg-zinc-500/25 transition-colors disabled:opacity-60"
          >
            <BookmarkPlus className="h-3.5 w-3.5" /> {savedToVault ? "Saved" : "Save to Vault"}
          </button>
        )}
      </div>
    </div>
  );
}
