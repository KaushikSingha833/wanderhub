"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  cancelTripInvite,
  fetchPastTravelBuddies,
  inviteTravelerToTrip,
  InviteTripTarget,
  PendingInvite,
  TravelBuddy,
} from "../lib/tripInvites";
import { Clock, Loader2, Mail, Send, UserPlus, X } from "lucide-react";

export default function TripCrewInvitePanel({
  trip,
  user,
}: {
  trip: InviteTripTarget;
  user: FirebaseUser;
}) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [invitingBuddyUid, setInvitingBuddyUid] = useState<string | null>(null);
  const [buddies, setBuddies] = useState<TravelBuddy[]>([]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPastTravelBuddies(user.uid, trip.members || [])
      .then((list) => {
        if (!cancelled) setBuddies(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.uid, trip.members]);

  const pendingList: PendingInvite[] = trip.pendingInvites
    ? Object.values(trip.pendingInvites)
    : [];

  const availableBuddies = buddies.filter((b) => {
    const alreadyPendingUid = trip.pendingInviteUids?.includes(b.uid);
    const alreadyPendingEmail =
      b.email && trip.pendingInviteEmails?.includes(b.email.toLowerCase());
    return !alreadyPendingUid && !alreadyPendingEmail;
  });

  const handleEmailInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || isSending) return;
    setIsSending(true);
    setStatusMsg(null);
    try {
      const res = await inviteTravelerToTrip({
        trip,
        inviter: user,
        recipientEmail: inviteEmail.trim(),
      });
      setInviteEmail("");
      setStatusMsg({ type: "success", text: res.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send invitation.",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleBuddyInvite = async (buddy: TravelBuddy) => {
    if (invitingBuddyUid) return;
    setInvitingBuddyUid(buddy.uid);
    setStatusMsg(null);
    try {
      const res = await inviteTravelerToTrip({
        trip,
        inviter: user,
        recipientUid: buddy.uid,
        recipientEmail: buddy.email,
        recipientName: buddy.displayName,
      });
      setStatusMsg({ type: "success", text: res.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Could not send invitation.",
      });
    } finally {
      setInvitingBuddyUid(null);
    }
  };

  return (
    <div className="pt-5 mt-5 border-t border-zinc-200/80 dark:border-white/10 space-y-5">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2.5 flex items-center gap-1.5">
          <UserPlus className="h-3.5 w-3.5 text-emerald-500" /> Invite by Email
        </p>
        <form onSubmit={handleEmailInvite} className="relative flex items-center">
          <Mail className="h-4 w-4 text-zinc-400 absolute left-3.5 pointer-events-none" />
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="friend@email.com"
            className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-full pl-9 pr-24 py-2.5 text-xs font-semibold text-zinc-900 dark:text-white placeholder-zinc-400 outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!inviteEmail.trim() || isSending}
            className="absolute right-1 top-1 bottom-1 px-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-[10px] font-black uppercase tracking-widest transition-colors disabled:opacity-40 inline-flex items-center gap-1"
          >
            {isSending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Send className="h-3 w-3" />
            )}
            Invite
          </button>
        </form>
      </div>

      {statusMsg && (
        <p
          className={`text-xs font-semibold px-3.5 py-2 rounded-2xl border ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/10 border-rose-500/20 text-rose-500"
          }`}
        >
          {statusMsg.text}
        </p>
      )}

      {availableBuddies.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2.5">
            Past Travel Buddies
          </p>
          <div className="flex flex-wrap gap-2">
            {availableBuddies.slice(0, 6).map((buddy) => (
              <button
                key={buddy.uid}
                type="button"
                disabled={invitingBuddyUid === buddy.uid}
                onClick={() => handleBuddyInvite(buddy)}
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-emerald-500/15 border border-zinc-200 dark:border-white/10 hover:border-emerald-500/30 transition-all text-xs font-bold text-zinc-800 dark:text-zinc-200 disabled:opacity-50"
                title={`Send trip invite to ${buddy.displayName}`}
              >
                <span className="h-6 w-6 rounded-full bg-zinc-300 dark:bg-zinc-800 overflow-hidden flex items-center justify-center text-[10px] font-black shrink-0">
                  {buddy.photoURL ? (
                    <img
                      src={buddy.photoURL}
                      alt={buddy.displayName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    buddy.displayName.charAt(0).toUpperCase()
                  )}
                </span>
                <span className="truncate max-w-[100px]">{buddy.displayName}</span>
                {invitingBuddyUid === buddy.uid ? (
                  <Loader2 className="h-3 w-3 animate-spin text-emerald-500" />
                ) : (
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
                    + Invite
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {pendingList.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
            Pending Approval ({pendingList.length})
          </p>
          <div className="space-y-1.5">
            {pendingList.map((inv) => (
              <div
                key={inv.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-800 dark:text-zinc-200 truncate">
                      {inv.name || inv.email}
                    </p>
                    {inv.email && (
                      <p className="text-[10px] text-zinc-500 truncate">{inv.email}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => cancelTripInvite(trip.id, inv)}
                  title="Cancel invitation"
                  className="p-1 rounded-full text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

