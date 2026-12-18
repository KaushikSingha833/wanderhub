"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useTravelerAuth } from "../lib/useTravelerAuth";
import { PitstopCategory } from "../lib/adaptiveTypes";
import { PITSTOP_CATEGORY_META } from "../lib/pitstopMeta";
import Sidebar from "../components/Sidebar";
import AeroPitstopPanel from "../components/AeroPitstopPanel";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import LoadingWidget from "../components/LoadingWidget";
import TopBarUserPill from "../components/TopBarUserPill";
import { Menu, PlaneTakeoff } from "lucide-react";

function PitstopContent() {
  const searchParams = useSearchParams();
  const catParam = searchParams.get("category") || "all";
  const initialCategory: PitstopCategory | "all" =
    catParam !== "all" && catParam in PITSTOP_CATEGORY_META
      ? (catParam as PitstopCategory)
      : "all";

  const { user, isAuthLoading } = useTravelerAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [tripTitles, setTripTitles] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "trips"),
      where("members", "array-contains", user.uid),
      where("status", "==", "active")
    );
    const unsub = onSnapshot(q, (snap) => {
      setTripTitles(
        snap.docs.map((d) => String(d.data().title || "")).filter(Boolean)
      );
    });
    return () => unsub();
  }, [user]);

  if (isAuthLoading || !user) {
    return <LoadingWidget fullScreen />;
  }

  return (
    <div className="flex h-screen bg-[#FDFDFD] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden">
      <Sidebar
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 md:h-20 px-4 md:px-10 border-b border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-2xl flex items-center justify-between shrink-0 z-40 sticky top-0">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
            </div>
            <AeroBrandWordmark className="md:hidden h-[16px] w-auto text-zinc-900 dark:text-white" />
            <div className="hidden md:block">
              <h2 className="text-xl font-black tracking-tighter text-zinc-900 dark:text-white">Pitstop Finder</h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Essential stops &amp; facilities nearby</p>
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

        <main className="flex-1 overflow-y-auto p-4 pb-28 sm:p-8 sm:pb-28 lg:p-12">
          <div className="max-w-5xl mx-auto">
            <AeroPitstopPanel
              user={user}
              tripTitle={tripTitles[0] || ""}
              itineraryLocations={tripTitles}
              initialCategory={initialCategory}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

export default function PitstopStandalonePage() {
  return (
    <Suspense fallback={<LoadingWidget fullScreen />}>
      <PitstopContent />
    </Suspense>
  );
}
