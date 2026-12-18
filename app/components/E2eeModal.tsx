"use client";

import { CheckCircle2, Lock, ShieldCheck, X } from "lucide-react";

export default function E2eeModal({
  isOpen,
  onClose,
  scopeTitle,
  statusText,
}: {
  isOpen: boolean;
  onClose: () => void;
  uid?: string;
  myKeyId?: string;
  scopeTitle: string;
  statusText?: string;
  onKeyRestored?: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-zinc-900 dark:text-white leading-tight">
                Protected Automatically
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {scopeTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 p-4 space-y-2.5 text-xs">
          <p className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            {statusText || "Active AES-256-GCM encryption enabled for this chat."}
          </p>
          <p className="text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Every message and shared file (PDFs, photos, tickets, and documents) is encrypted in your browser before storage. Your access syncs silently across devices whenever you sign in — no PINs or manual key setup needed.
          </p>
          <div className="flex items-center gap-1.5 pt-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            Zero-setup privacy protection
          </div>
        </div>
      </div>
    </div>
  );
}
