"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export default function ErrorBackButton({
  className = "",
}: {
  className?: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className={
        className ||
        "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white text-xs font-bold uppercase tracking-wider transition-all active:scale-95"
      }
    >
      <ArrowLeft className="h-4 w-4" /> Go Back
    </button>
  );
}

