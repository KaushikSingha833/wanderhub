"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User as FirebaseUser } from "firebase/auth";
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  ArrowRight,
  BaggageClaim,
  Calendar,
  Flame,
  FolderLock,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

interface DashboardTrip {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

interface RecommendationItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  cta: string;
  tone: "emerald" | "amber" | "sky" | "rose";
  icon: "packing" | "itinerary" | "vault" | "poll" | "profile";
  href?: string;
  onAction?: () => void;
}

function daysUntilStart(startDate?: string): number | null {
  if (!startDate) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = startDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function SmartRecommendations({
  user,
  trips,
  onCreateTrip,
}: {
  user: FirebaseUser;
  trips: DashboardTrip[];
  onCreateTrip?: () => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<RecommendationItem[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`aero_dismissed_recs_${user.uid}`);
      if (saved) setDismissedIds(new Set(JSON.parse(saved)));
    } catch {
      // Ignore storage errors
    }
  }, [user.uid]);

  useEffect(() => {
    let cancelled = false;

    const analyzeWorkspace = async () => {
      const recs: RecommendationItem[] = [];

      // 1. Check traveler profile completeness
      try {
        const userSnap = await getDoc(doc(db, "users", user.uid));
        const uData = userSnap.exists() ? userSnap.data() : {};
        const hasPhoto = Boolean(uData?.photoURL || user.photoURL);
        const hasBio = Boolean(uData?.bio?.trim());
        const hasCity = Boolean(uData?.homeCity?.trim());

        if (!hasPhoto || !hasBio || !hasCity) {
          recs.push({
            id: "complete-profile",
            badge: "Profile Tip",
            title: "Complete your traveler card",
            description:
              "Add your profile pic, home city, and bio so your group crew sees them in chat.",
            cta: "Edit Profile",
            tone: "sky",
            icon: "profile",
            href: "/settings",
          });
        }
      } catch {
        // Ignore profile lookup errors
      }

      // 2. Inspect up to 3 upcoming/active trips
      const sortedTrips = [...trips].sort((a, b) =>
        (a.startDate || "").localeCompare(b.startDate || "")
      );

      for (const trip of sortedTrips.slice(0, 3)) {
        try {
          const [packingCountSnap, activityCountSnap, vaultCountSnap, pollsSnap] =
            await Promise.all([
              getCountFromServer(
                query(collection(db, "packingList"), where("tripId", "==", trip.id))
              ),
              getCountFromServer(
                query(collection(db, "activities"), where("tripId", "==", trip.id))
              ),
              getCountFromServer(collection(db, "trips", trip.id, "vault")),
              getDocs(collection(db, "trips", trip.id, "hotel_polls")),
            ]);

          const packingCount = packingCountSnap.data().count;
          const activityCount = activityCountSnap.data().count;
          const vaultCount = vaultCountSnap.data().count;
          const unvotedCount = pollsSnap.docs.filter(
            (d) => !d.data()?.votes?.[user.uid]
          ).length;

          const daysLeft = daysUntilStart(trip.startDate);
          const soonLabel =
            daysLeft === null
              ? "Coming up"
              : daysLeft <= 0
              ? "In progress"
              : daysLeft === 1
              ? "Starts tomorrow"
              : `Starts in ${daysLeft} days`;

          if (unvotedCount > 0) {
            recs.push({
              id: `poll-${trip.id}`,
              badge: trip.title,
              title: `${unvotedCount} hotel ${unvotedCount === 1 ? "poll" : "polls"} waiting`,
              description: "Cast your vote in the Voting Room so your crew can lock in stays.",
              cta: "Vote Now",
              tone: "rose",
              icon: "poll",
              href: `/trips/${trip.id}?tab=voting`,
            });
          }

          if (packingCount === 0 && (daysLeft === null || daysLeft <= 14)) {
            recs.push({
              id: `packing-${trip.id}`,
              badge: `${trip.title} • ${soonLabel}`,
              title: "Generate weather packing list",
              description:
                "Your checklist is empty. Get AI packing suggestions based on live forecast.",
              cta: "AI Suggest",
              tone: "amber",
              icon: "packing",
              href: `/trips/${trip.id}?openPacking=1`,
            });
          }

          if (vaultCount === 0) {
            recs.push({
              id: `vault-${trip.id}`,
              badge: trip.title,
              title: "Back up tickets in Travel Vault",
              description:
                "Keep boarding passes, hotel confirmations, and IDs handy in one place.",
              cta: "Open Vault",
              tone: "emerald",
              icon: "vault",
              href: `/trips/${trip.id}?tab=vault`,
            });
          }

          if (activityCount === 0) {
            recs.push({
              id: `itinerary-${trip.id}`,
              badge: trip.title,
              title: "Plan your day-by-day route",
              description:
                "This trip has no timeline events yet. Generate a custom plan in seconds.",
              cta: "Plan with AI",
              tone: "sky",
              icon: "itinerary",
              href: "/itineraries",
            });
          }
        } catch {
          // Ignore individual trip count errors
        }
      }

      if (trips.length === 0) {
        recs.unshift({
          id: "first-trip",
          badge: "Get Started",
          title: "Plan your first destination",
          description:
            "Create a trip to unlock AI itineraries, live weather packing, hotel voting, and Travel Vault.",
          cta: "Plan Route",
          tone: "emerald",
          icon: "itinerary",
          onAction: onCreateTrip,
        });
      }

      if (!cancelled) {
        setItems(recs);
        setIsLoaded(true);
      }
    };

    analyzeWorkspace();
    return () => {
      cancelled = true;
    };
  }, [user.uid, user.photoURL, trips]);

  const handleDismiss = (id: string) => {
    const next = new Set(dismissedIds);
    next.add(id);
    setDismissedIds(next);
    try {
      sessionStorage.setItem(
        `aero_dismissed_recs_${user.uid}`,
        JSON.stringify(Array.from(next))
      );
    } catch {
      // Ignore storage errors
    }
  };

  const visibleItems = items.filter((it) => !dismissedIds.has(it.id)).slice(0, 4);

  if (!isLoaded || visibleItems.length === 0) return null;

  const toneClasses: Record<
    RecommendationItem["tone"],
    { iconBg: string; badge: string; borderHover: string }
  > = {
    emerald: {
      iconBg: "bg-emerald-500/15 text-emerald-500 border-emerald-500/25",
      badge: "text-emerald-600 dark:text-emerald-400",
      borderHover: "hover:border-emerald-500/40",
    },
    amber: {
      iconBg: "bg-amber-500/15 text-amber-500 border-amber-500/25",
      badge: "text-amber-600 dark:text-amber-400",
      borderHover: "hover:border-amber-500/40",
    },
    sky: {
      iconBg: "bg-sky-500/15 text-sky-500 border-sky-500/25",
      badge: "text-sky-600 dark:text-sky-400",
      borderHover: "hover:border-sky-500/40",
    },
    rose: {
      iconBg: "bg-rose-500/15 text-rose-500 border-rose-500/25",
      badge: "text-rose-600 dark:text-rose-400",
      borderHover: "hover:border-rose-500/40",
    },
  };

  const renderIcon = (icon: RecommendationItem["icon"]) => {
    switch (icon) {
      case "packing":
        return <BaggageClaim className="h-4 w-4" />;
      case "vault":
        return <FolderLock className="h-4 w-4" />;
      case "poll":
        return <Flame className="h-4 w-4" />;
      case "profile":
        return <UserCheck className="h-4 w-4" />;
      default:
        return <Calendar className="h-4 w-4" />;
    }
  };

  return (
    <section className="mb-14 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-full bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <h2 className="text-lg md:text-xl font-black text-zinc-900 dark:text-white tracking-tight">
            Recommended for You
          </h2>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
          Smart Suggestions
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleItems.map((item) => {
          const styles = toneClasses[item.tone];
          return (
            <div
              key={item.id}
              onClick={() => {
                if (item.onAction) item.onAction();
                else if (item.href) router.push(item.href);
              }}
              className={`group relative rounded-3xl bg-white/80 dark:bg-zinc-900/50 backdrop-blur-md border border-zinc-200 dark:border-white/5 ${styles.borderHover} p-5 flex items-start gap-4 cursor-pointer transition-all hover:-translate-y-0.5 shadow-sm hover:shadow-lg`}
            >
              <button
                type="button"
                aria-label="Dismiss suggestion"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDismiss(item.id);
                }}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <div
                className={`h-10 w-10 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 ${styles.iconBg}`}
              >
                {renderIcon(item.icon)}
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <p
                  className={`text-[10px] font-bold uppercase tracking-widest truncate mb-1 ${styles.badge}`}
                >
                  {item.badge}
                </p>
                <h3 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-white tracking-tight leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  {item.description}
                </p>
                <span className="inline-flex items-center gap-1.5 mt-3 text-[11px] font-black uppercase tracking-wider text-zinc-900 dark:text-white group-hover:text-emerald-500 transition-colors">
                  {item.cta}
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
