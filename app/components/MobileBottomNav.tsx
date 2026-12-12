"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  FolderLock,
  LayoutGrid,
  MessageSquare,
  Wallet,
} from "lucide-react";

export interface MobileBottomNavProps {
  tripId?: string;
  activeTripTab?: "now" | "itinerary" | "voting" | "vault" | "finance";
  onSelectPlan?: () => void;
}

export default function MobileBottomNav({
  tripId,
  activeTripTab,
  onSelectPlan,
}: MobileBottomNavProps) {
  const pathname = usePathname();

  // Hide inside an active 1-on-1/group chat thread so the fixed message composer is never covered
  if (pathname?.startsWith("/chat/")) {
    return null;
  }

  const isDashboard = pathname === "/";
  const isPlan = tripId
    ? activeTripTab === "itinerary" || activeTripTab === "now"
    : pathname === "/itineraries";
  const isChat = pathname === "/chat";
  const isVault = pathname === "/vault";
  const isWallet = pathname === "/expenses";

  const chatHref = tripId ? `/chat/${tripId}` : "/chat";

  const itemClasses = (active: boolean) =>
    `flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[10px] font-bold tracking-wide transition-all active:scale-95 ${
      active
        ? "text-emerald-600 dark:text-emerald-400"
        : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
    }`;

  return (
    <nav
      aria-label="Mobile quick shortcuts"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 print:hidden bg-white/90 dark:bg-zinc-950/90 backdrop-blur-2xl border-t border-zinc-200/80 dark:border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_-10px_35px_rgba(0,0,0,0.55)] px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-md mx-auto grid grid-cols-5 items-end">
        {/* 1. Leftmost: Plan */}
        {onSelectPlan ? (
          <button type="button" onClick={onSelectPlan} className={itemClasses(isPlan)}>
            <span
              className={`p-1.5 rounded-xl transition-colors ${
                isPlan ? "bg-emerald-500/15" : ""
              }`}
            >
              <Calendar className="h-[18px] w-[18px]" />
            </span>
            <span>Plan</span>
          </button>
        ) : (
          <Link href="/itineraries" className={itemClasses(isPlan)}>
            <span
              className={`p-1.5 rounded-xl transition-colors ${
                isPlan ? "bg-emerald-500/15" : ""
              }`}
            >
              <Calendar className="h-[18px] w-[18px]" />
            </span>
            <span>Plan</span>
          </Link>
        )}

        {/* 2. Chat */}
        <Link href={chatHref} className={itemClasses(isChat)}>
          <span
            className={`p-1.5 rounded-xl transition-colors ${
              isChat ? "bg-emerald-500/15" : ""
            }`}
          >
            <MessageSquare className="h-[18px] w-[18px]" />
          </span>
          <span>Chat</span>
        </Link>

        {/* 3. Middle Unique Button: Dashboard */}
        <div className="flex flex-col items-center justify-end -mt-6">
          <Link
            href="/"
            aria-label="Dashboard"
            className={`group relative flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ring-4 ring-[#FDFDFD] dark:ring-zinc-950 ${
              isDashboard
                ? "bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-500 text-zinc-950 shadow-[0_8px_25px_rgba(16,185,129,0.5)] scale-105"
                : "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 shadow-[0_8px_22px_rgba(0,0,0,0.28)] dark:shadow-[0_8px_22px_rgba(255,255,255,0.18)] hover:bg-emerald-500 dark:hover:bg-emerald-400 hover:text-zinc-950"
            }`}
          >
            <LayoutGrid className="h-5 w-5 transition-transform group-hover:scale-110" />
          </Link>
          <span
            className={`mt-1 text-[10px] font-black tracking-wide ${
              isDashboard
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-zinc-600 dark:text-zinc-300"
            }`}
          >
            Dashboard
          </span>
        </div>

        {/* 4. Vault (always opens separate Personal Vault /vault) */}
        <Link href="/vault" className={itemClasses(isVault)}>
          <span
            className={`p-1.5 rounded-xl transition-colors ${
              isVault ? "bg-emerald-500/15" : ""
            }`}
          >
            <FolderLock className="h-[18px] w-[18px]" />
          </span>
          <span>Vault</span>
        </Link>

        {/* 5. Rightmost: Wallet */}
        <Link href="/expenses" className={itemClasses(isWallet)}>
          <span
            className={`p-1.5 rounded-xl transition-colors ${
              isWallet ? "bg-emerald-500/15" : ""
            }`}
          >
            <Wallet className="h-[18px] w-[18px]" />
          </span>
          <span>Wallet</span>
        </Link>
      </div>
    </nav>
  );
}

