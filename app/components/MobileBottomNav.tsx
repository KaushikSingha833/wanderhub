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
import LiquidGlassSurface from "./LiquidGlassSurface";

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
        : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
    }`;

  const pillClasses = (active: boolean) =>
    `p-1.5 rounded-xl transition-all ${
      active
        ? "bg-emerald-500/20 dark:bg-emerald-400/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
        : ""
    }`;

  return (
    <nav
      aria-label="Mobile quick shortcuts"
      className="md:hidden fixed inset-x-3 bottom-[max(0.7rem,env(safe-area-inset-bottom))] z-40 print:hidden pointer-events-none"
    >
      <div className="max-w-md mx-auto relative pointer-events-auto">
        <LiquidGlassSurface
          borderRadius={32}
          borderWidth={0.08}
          brightness={52}
          opacity={0.92}
          blur={10}
          distortionScale={-150}
          displace={0.55}
          saturation={1.4}
          redOffset={0}
          greenOffset={8}
          blueOffset={18}
          className="!absolute inset-0 h-full w-full pointer-events-none"
        />

        <div className="relative z-10 grid grid-cols-5 items-end px-2 py-1.5">
          {/* 1. Leftmost: Plan */}
          {onSelectPlan ? (
            <button type="button" onClick={onSelectPlan} className={itemClasses(isPlan)}>
              <span className={pillClasses(isPlan)}>
                <Calendar className="h-[18px] w-[18px]" />
              </span>
              <span>Plan</span>
            </button>
          ) : (
            <Link href="/itineraries" className={itemClasses(isPlan)}>
              <span className={pillClasses(isPlan)}>
                <Calendar className="h-[18px] w-[18px]" />
              </span>
              <span>Plan</span>
            </Link>
          )}

          {/* 2. Chat */}
          <Link href={chatHref} className={itemClasses(isChat)}>
            <span className={pillClasses(isChat)}>
              <MessageSquare className="h-[18px] w-[18px]" />
            </span>
            <span>Chat</span>
          </Link>

          {/* 3. Middle Unique Button: Dashboard */}
          <div className="flex flex-col items-center justify-end -mt-5">
            <Link
              href="/"
              aria-label="Dashboard"
              className={`group relative flex h-13 w-13 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ring-2 backdrop-blur-xl ${
                isDashboard
                  ? "bg-gradient-to-br from-emerald-400 via-emerald-500 to-teal-500 text-zinc-950 ring-white/75 dark:ring-emerald-300/60 shadow-[0_8px_28px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.6)] scale-105"
                  : "bg-zinc-900/90 dark:bg-white/95 text-white dark:text-zinc-950 ring-white/60 dark:ring-white/35 shadow-[0_8px_24px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.35)] hover:bg-emerald-500 dark:hover:bg-emerald-400 hover:text-zinc-950"
              }`}
            >
              <LayoutGrid className="h-5 w-5 transition-transform group-hover:scale-110" />
            </Link>
            <span
              className={`mt-1 text-[10px] font-black tracking-wide ${
                isDashboard
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-zinc-700 dark:text-zinc-200"
              }`}
            >
              Dashboard
            </span>
          </div>

          {/* 4. Vault (always opens separate Personal Vault /vault) */}
          <Link href="/vault" className={itemClasses(isVault)}>
            <span className={pillClasses(isVault)}>
              <FolderLock className="h-[18px] w-[18px]" />
            </span>
            <span>Vault</span>
          </Link>

          {/* 5. Rightmost: Wallet */}
          <Link href="/expenses" className={itemClasses(isWallet)}>
            <span className={pillClasses(isWallet)}>
              <Wallet className="h-[18px] w-[18px]" />
            </span>
            <span>Wallet</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}

