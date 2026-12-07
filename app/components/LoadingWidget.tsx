"use client";

export default function LoadingWidget({
  label = "Loading",
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  const pill = (
    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 shadow-lg select-none animate-in fade-in duration-150">
      <span className="h-3.5 w-3.5 rounded-full border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
      <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-700 dark:text-zinc-200">
        {label}
      </span>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-transparent">
        {pill}
      </div>
    );
  }

  return (
    <div className="w-full py-12 flex items-center justify-center">
      {pill}
    </div>
  );
}

