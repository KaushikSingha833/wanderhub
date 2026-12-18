"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AeroBrandWordmark from "../components/AeroBrandWordmark";
import { useRouter } from "next/navigation";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import {
  acceptTripInvite,
  declineTripInvite,
  PendingInvite,
} from "../lib/tripInvites";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  PlaneTakeoff,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

interface InviteTripPreview {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  imageUrl?: string;
  members?: string[];
  pendingInviteEmails?: string[];
  pendingInviteUids?: string[];
  pendingInvites?: Record<string, PendingInvite>;
}

export default function InviteResponsePage() {
  const router = useRouter();
  const [tripId, setTripId] = useState("");
  const [requestedAction, setRequestedAction] = useState<"accept" | "decline" | null>(
    null
  );

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const [trip, setTrip] = useState<InviteTripPreview | null>(null);
  const [isLoadingTrip, setIsLoadingTrip] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [outcome, setOutcome] = useState<"accepted" | "declined" | "already_member" | null>(
    null
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("tripId") || "";
    const act = params.get("action");
    setTripId(id);
    if (act === "accept" || act === "decline") {
      setRequestedAction(act);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!user || !tripId) {
      setIsLoadingTrip(false);
      return;
    }

    let cancelled = false;
    const loadTrip = async () => {
      setIsLoadingTrip(true);
      setErrorMsg(null);
      try {
        const snap = await getDoc(doc(db, "trips", tripId));
        if (cancelled) return;
        if (!snap.exists()) {
          setErrorMsg("This trip invitation is no longer available or the trip was deleted.");
          setIsLoadingTrip(false);
          return;
        }
        const data = snap.data();
        const preview: InviteTripPreview = {
          id: snap.id,
          title: data.title || "Untitled Trip",
          startDate: data.startDate || "",
          endDate: data.endDate || "",
          imageUrl: data.imageUrl,
          members: data.members || [],
          pendingInviteEmails: data.pendingInviteEmails || [],
          pendingInviteUids: data.pendingInviteUids || [],
          pendingInvites: data.pendingInvites || {},
        };
        setTrip(preview);
        if (preview.members?.includes(user.uid)) {
          setOutcome("already_member");
        }
      } catch (err) {
        console.error("Invite load error:", err);
        if (!cancelled) setErrorMsg("Unable to load trip invitation.");
      } finally {
        if (!cancelled) setIsLoadingTrip(false);
      }
    };

    loadTrip();
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, user, tripId]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    setAuthLoading(true);
    setErrorMsg(null);
    setOutcome(null);
    try {
      await signOut(auth);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not sign out.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignInRedirect = () => {
    try {
      sessionStorage.setItem("aero_post_login_redirect", window.location.href);
    } catch {}
    router.push("/");
  };

  const userEmail = (user?.email || "").trim().toLowerCase();
  const matchingInvite = trip?.pendingInvites
    ? Object.values(trip.pendingInvites).find(
        (inv) =>
          (inv.uid && user && inv.uid === user.uid) ||
          (inv.email && userEmail && inv.email.toLowerCase() === userEmail)
      )
    : undefined;

  const isInvited = Boolean(
    matchingInvite ||
      (user && trip?.pendingInviteUids?.includes(user.uid)) ||
      (userEmail && trip?.pendingInviteEmails?.includes(userEmail))
  );

  const handleAccept = async () => {
    if (!user || !tripId || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await acceptTripInvite(tripId, user);
      setOutcome("accepted");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to join trip.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (!user || !tripId || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await declineTripInvite(tripId, user);
      setOutcome("declined");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to decline invite.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[#FDFDFD] dark:bg-zinc-950 text-zinc-900 dark:text-white">
      <div className="max-w-md w-full rounded-[2.5rem] bg-white/95 dark:bg-zinc-900/80 backdrop-blur-2xl border border-zinc-200 dark:border-white/10 shadow-2xl overflow-hidden">
        <div className="px-7 py-6 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
              <PlaneTakeoff className="h-4 w-4" />
            </div>
            <AeroBrandWordmark className="h-[15px] w-auto text-zinc-900 dark:text-white" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
            Trip Invitation
          </span>
        </div>

        <div className="p-7 sm:p-8">
          {!isAuthReady || isLoadingTrip ? (
            <div className="py-12 flex flex-col items-center gap-3">
              <Loader2 className="h-7 w-7 text-emerald-500 animate-spin" />
              <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                Loading invitation...
              </p>
            </div>
          ) : !tripId ? (
            <div className="text-center py-6 space-y-4">
              <XCircle className="h-10 w-10 text-rose-500 mx-auto" />
              <h2 className="text-xl font-black tracking-tight">Invalid Invite Link</h2>
              <p className="text-sm text-zinc-500">
                This invitation link is missing a trip reference.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest"
                >
                  Go to Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Switch Account
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="space-y-6 text-center">
              <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center mx-auto">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-2xl font-black tracking-tight">Sign in to respond</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                  Verify your AERO account so you can review and approve or decline this trip invitation.
                </p>
              </div>
              {errorMsg && (
                <p className="text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-xl">
                  {errorMsg}
                </p>
              )}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authLoading}
                  className="w-full py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                  {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Continue with Google
                </button>
                <button
                  type="button"
                  onClick={handleSignInRedirect}
                  className="w-full py-3.5 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold text-xs uppercase tracking-widest transition-colors"
                >
                  Sign In / Sign Up with Email
                </button>
              </div>
            </div>
          ) : errorMsg && !trip ? (
            <div className="text-center py-6 space-y-4">
              <XCircle className="h-10 w-10 text-rose-500 mx-auto" />
              <h2 className="text-xl font-black tracking-tight">Invitation Unavailable</h2>
              <p className="text-sm text-zinc-500">{errorMsg}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest"
                >
                  Go to Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Switch Account
                </button>
              </div>
            </div>
          ) : outcome === "accepted" || outcome === "already_member" ? (
            <div className="text-center py-4 space-y-5">
              <div className="h-16 w-16 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-500 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h2 className="text-2xl font-black tracking-tight">
                  {outcome === "already_member" ? "You're Already In!" : "Invitation Approved!"}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
                  <strong className="text-zinc-900 dark:text-white">{user.displayName || user.email}</strong>{" "}
                  is now part of <strong className="text-zinc-900 dark:text-white">{trip?.title}</strong>.
                </p>
                <p className="text-[11px] text-zinc-400 mt-2">
                  Signed in as <span className="font-semibold text-zinc-600 dark:text-zinc-300">{user.email}</span>
                  {outcome === "already_member" && Object.keys(trip?.pendingInvites || {}).length > 0
                    ? " • Pending invites for other emails still need approval from their own account."
                    : ""}
                </p>
              </div>
              <div className="space-y-2.5">
                <Link
                  href={`/trips/${tripId}`}
                  className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 font-black text-xs uppercase tracking-widest transition-all"
                >
                  Open Trip Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-full text-[11px] font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
                >
                  Wrong account? Switch Account
                </button>
              </div>
            </div>
          ) : outcome === "declined" ? (
            <div className="text-center py-4 space-y-5">
              <div className="h-16 w-16 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
                <XCircle className="h-8 w-8" />
              </div>
              <div>
                <h2 className="text-2xl font-black tracking-tight">Invitation Declined</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
                  You were not added to {trip?.title}.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
              >
                Back to Dashboard
              </Link>
            </div>
          ) : !isInvited ? (
            <div className="text-center py-4 space-y-4">
              <XCircle className="h-10 w-10 text-amber-500 mx-auto" />
              <h2 className="text-xl font-black tracking-tight">No Pending Invite Found</h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Signed in as <strong>{user.email}</strong>. This invite may have already been responded to, cancelled, or sent to a different email address.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold uppercase tracking-widest"
                >
                  Go to Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Switch Account
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {matchingInvite?.invitedByName && (
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-500">
                  Invited by {matchingInvite.invitedByName}
                </p>
              )}

              <div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {trip?.title}
                </h2>
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-3">
                  {trip?.startDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                      {trip.startDate} → {trip.endDate}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-emerald-500" />
                    {trip?.members?.length || 1} travelers
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 p-4 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                You are signed in as <strong className="text-zinc-900 dark:text-white">{user.email}</strong>. Choose whether you want to join this trip or decline.
              </div>

              {errorMsg && (
                <p className="text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-xl">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDecline}
                  disabled={isSubmitting}
                  className={`flex-1 py-3.5 rounded-full text-xs font-black uppercase tracking-widest border transition-all disabled:opacity-50 ${
                    requestedAction === "decline"
                      ? "bg-rose-500 text-white border-rose-500"
                      : "bg-transparent text-rose-500 border-rose-200 dark:border-rose-500/25 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  }`}
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={handleAccept}
                  disabled={isSubmitting}
                  className="flex-1 py-3.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.25)] disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Approve &amp; Join
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

