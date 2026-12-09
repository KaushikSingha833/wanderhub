"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { User as FirebaseUser } from "firebase/auth";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  acceptTripInvite,
  declineTripInvite,
  PendingInvite,
} from "../lib/tripInvites";
import {
  Calendar,
  Check,
  Loader2,
  Mail,
  Users,
  X,
} from "lucide-react";

interface PendingTripInviteCard {
  tripId: string;
  title: string;
  startDate: string;
  endDate: string;
  memberCount: number;
  invitedByName: string;
}

export default function PendingInvitesBanner({
  user,
}: {
  user: FirebaseUser;
}) {
  const router = useRouter();
  const [invitesByEmail, setInvitesByEmail] = useState<
    Record<string, PendingTripInviteCard>
  >({});
  const [invitesByUid, setInvitesByUid] = useState<
    Record<string, PendingTripInviteCard>
  >({});
  const [busyTripId, setBusyTripId] = useState<string | null>(null);

  useEffect(() => {
    const mapSnapshot = (snap: any) => {
      const next: Record<string, PendingTripInviteCard> = {};
      snap.docs.forEach((d: any) => {
        const data = d.data();
        if (Array.isArray(data.members) && data.members.includes(user.uid)) return;
        const pendingMap = (data.pendingInvites || {}) as Record<
          string,
          PendingInvite
        >;
        const userEmail = (user.email || "").trim().toLowerCase();
        const match = Object.values(pendingMap).find(
          (inv) =>
            inv?.uid === user.uid ||
            (inv?.email && userEmail && inv.email.toLowerCase() === userEmail)
        );
        next[d.id] = {
          tripId: d.id,
          title: data.title || "Trip Invitation",
          startDate: data.startDate || "",
          endDate: data.endDate || "",
          memberCount: Array.isArray(data.members) ? data.members.length : 1,
          invitedByName: match?.invitedByName || "A traveler",
        };
      });
      return next;
    };

    const unsubs: Array<() => void> = [];

    const uidQuery = query(
      collection(db, "trips"),
      where("pendingInviteUids", "array-contains", user.uid)
    );
    unsubs.push(
      onSnapshot(
        uidQuery,
        (snap) => setInvitesByUid(mapSnapshot(snap)),
        () => {}
      )
    );

    const cleanEmail = (user.email || "").trim().toLowerCase();
    if (cleanEmail) {
      const emailQuery = query(
        collection(db, "trips"),
        where("pendingInviteEmails", "array-contains", cleanEmail)
      );
      unsubs.push(
        onSnapshot(
          emailQuery,
          (snap) => setInvitesByEmail(mapSnapshot(snap)),
          () => {}
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user.uid, user.email]);

  const mergedInvites = Object.values({
    ...invitesByUid,
    ...invitesByEmail,
  });

  if (mergedInvites.length === 0) return null;

  const handleApprove = async (tripId: string) => {
    if (busyTripId) return;
    setBusyTripId(tripId);
    try {
      await acceptTripInvite(tripId, user);
      router.push(`/trips/${tripId}`);
    } catch (err) {
      console.error("Failed accepting invite:", err);
      setBusyTripId(null);
    }
  };

  const handleDecline = async (tripId: string) => {
    if (busyTripId) return;
    setBusyTripId(tripId);
    try {
      await declineTripInvite(tripId, user);
    } catch (err) {
      console.error("Failed declining invite:", err);
    } finally {
      setBusyTripId(null);
    }
  };

  return (
    <section className="mb-12 animate-in fade-in slide-in-from-top-3 duration-500">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
            <Mail className="h-3.5 w-3.5" />
          </div>
          <h2 className="text-lg md:text-xl font-black text-zinc-900 dark:text-white tracking-tight">
            Trip Invitations ({mergedInvites.length})
          </h2>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">
          Approval Required
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mergedInvites.map((inv) => {
          const isBusy = busyTripId === inv.tripId;
          return (
            <div
              key={inv.tripId}
              className="rounded-3xl bg-white/90 dark:bg-zinc-900/70 backdrop-blur-xl border border-emerald-500/30 p-5 shadow-lg flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1">
                  Invited by {inv.invitedByName}
                </p>
                <h3 className="text-lg font-black text-zinc-900 dark:text-white tracking-tight">
                  {inv.title}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-1.5">
                  {inv.startDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                      {inv.startDate} → {inv.endDate}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-emerald-500" />
                    {inv.memberCount} travelers
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2 border-t border-zinc-200/70 dark:border-white/5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleApprove(inv.tripId)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Approve &amp; Join
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDecline(inv.tripId)}
                  className="inline-flex items-center justify-center gap-1 py-2.5 px-4 rounded-full bg-zinc-100 dark:bg-zinc-950 hover:bg-rose-500/15 text-rose-500 border border-rose-500/20 text-xs font-bold uppercase tracking-widest transition-colors disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" /> Decline
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

