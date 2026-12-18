"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useTravelerAuth } from "../lib/useTravelerAuth";
import { isTripExpired } from "../lib/tripCleanup";
import Sidebar from "../components/Sidebar";
import AeroGuardianPanel from "../components/AeroGuardianPanel";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import LoadingWidget from "../components/LoadingWidget";
import TopBarUserPill from "../components/TopBarUserPill";
import { Menu, PlaneTakeoff, ShieldCheck } from "lucide-react";

interface SimpleTrip {
  id: string;
  title: string;
}

export default function GuardianStandalonePage() {
  const { user, isAuthLoading } = useTravelerAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [trips, setTrips] = useState<SimpleTrip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>("");

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "trips"),
      where("members", "array-contains", user.uid)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .filter((d) => !isTripExpired(d.data().endDate ? String(d.data().endDate) : undefined))
        .map((d) => ({
          id: d.id,
          title: String(d.data().title || "Trip"),
        }));
      setTrips(list);
      setSelectedTripId((prev) =>
        prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || ""
      );
    });
    return () => unsub();
  }, [user]);

  if (isAuthLoading || !user) {
    return <LoadingWidget fullScreen />;
  }

  const activeTrip = trips.find((t) => t.id === selectedTripId) || trips[0];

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
              <h2 className="text-xl font-black tracking-tighter text-zinc-900 dark:text-white">Guardian Safety</h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Check-ins &amp; trusted safety contacts</p>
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
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-black tracking-tight flex items-center gap-2.5">
                  <ShieldCheck className="h-7 w-7 text-emerald-500" /> Guardian Safety
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  Quick safety check-ins, live temporary links, and trusted contacts.
                </p>
              </div>

              {trips.length > 0 && (
                <select
                  aria-label="Select trip for Guardian session"
                  value={activeTrip?.id || ""}
                  onChange={(e) => setSelectedTripId(e.target.value)}
                  className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-4 py-2.5 text-xs font-bold shadow-sm focus:outline-none focus:border-emerald-500"
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {activeTrip ? (
              <AeroGuardianPanel
                tripId={activeTrip.id}
                user={user}
                nextDestinationDefault={activeTrip.title}
              />
            ) : (
              <div className="rounded-[2rem] border border-dashed border-zinc-300 dark:border-white/10 p-10 text-center space-y-3">
                <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold">
                  Create or join a trip on the Dashboard to start a Guardian safety session.
                </p>
                <Link
                  href="/"
                  className="inline-block px-5 py-2.5 rounded-full bg-emerald-500 text-zinc-950 text-xs font-black uppercase tracking-widest"
                >
                  Go to Dashboard
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

