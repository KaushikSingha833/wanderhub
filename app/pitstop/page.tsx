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
        <header className="md:hidden h-16 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-xl shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center">
              <PlaneTakeoff className="h-4 w-4 text-white dark:text-zinc-950" />
            </div>
            <AeroBrandWordmark className="h-[16px] w-auto text-white" />
          </div>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open navigation"
            className="p-2 rounded-xl border border-zinc-200 dark:border-white/10"
          >
            <Menu className="h-5 w-5" />
          </button>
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
