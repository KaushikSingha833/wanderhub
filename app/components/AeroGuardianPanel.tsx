"use client";

import { useEffect, useState } from "react";
import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  GuardianSession,
  TrustedContact,
} from "../lib/adaptiveTypes";
import { evaluateCheckinGraceState } from "../lib/guardianCrypto";
import { emitAeroEvent } from "../lib/events";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";

export default function AeroGuardianPanel({
  tripId,
  user,
  nextDestinationDefault,
}: {
  tripId: string;
  user: FirebaseUser;
  nextDestinationDefault?: string;
}) {
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [session, setSession] = useState<GuardianSession>({
    id: user.uid,
    tripId,
    ownerUid: user.uid,
    displayName: user.displayName || "AERO Traveler",
    sharingActive: false,
    checkinIntervalHours: 6,
    gracePeriodMinutes: 30,
    nextCheckinDueAt: new Date(Date.now() + 6 * 3600_000).toISOString(),
    lastCheckinStatus: "paused",
    nextDestination: nextDestinationDefault || "",
    expectedArrival: "",
    accommodationContact: "",
    organizerContact: "",
    sharePermissions: {
      shareLocation: true,
      shareDestination: true,
      shareCheckinStatus: true,
      shareStayContact: true,
      shareMedicalNote: false,
    },
    publicMedicalNote: "",
    updatedAt: new Date().toISOString(),
  });

  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactMethod, setContactMethod] = useState<"phone" | "email" | "whatsapp">("phone");
  const [contactValue, setContactValue] = useState("");

  const [ttlHours, setTtlHours] = useState("24");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: "ok" | "warn" } | null>(null);

  useEffect(() => {
    const unsubContacts = onSnapshot(
      collection(db, "users", user.uid, "trusted_contacts"),
      (snap) => {
        setContacts(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TrustedContact, "id">),
          }))
        );
      }
    );

    const unsubSession = onSnapshot(
      doc(db, "trips", tripId, "guardian_sessions", user.uid),
      (snap) => {
        if (snap.exists()) {
          setSession(snap.data() as GuardianSession);
        }
      }
    );

    return () => {
      unsubContacts();
      unsubSession();
    };
  }, [tripId, user.uid]);

  const graceState = evaluateCheckinGraceState(session);

  useEffect(() => {
    if (graceState.stage === "grace_elapsed_notify_authorized_contact") {
      emitAeroEvent(
        "checkin.missed",
        { minutesPastDue: graceState.minutesPastDue },
        { tripId, actorUid: user.uid, dedupKey: `missed:${session.nextCheckinDueAt}` }
      );
    }
  }, [graceState.stage, graceState.minutesPastDue, tripId, user.uid, session.nextCheckinDueAt]);

  const persistSession = async (next: GuardianSession) => {
    setSession(next);
    await setDoc(
      doc(db, "trips", tripId, "guardian_sessions", user.uid),
      next,
      { merge: true }
    );
    if (next.activeShareId && next.sharingActive) {
      const token = await user.getIdToken();
      await fetch("/api/guardian/share", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shareId: next.activeShareId,
          sessionSnapshot: next,
        }),
      }).catch(() => {});
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactValue.trim()) return;
    await addDoc(collection(db, "users", user.uid, "trusted_contacts"), {
      name: contactName.trim(),
      method: contactMethod,
      value: contactValue.trim(),
      createdAt: new Date().toISOString(),
    });
    setContactName("");
    setContactValue("");
    setShowAddContact(false);
    setStatusMsg({ text: "Trusted contact saved.", tone: "ok" });
  };

  const handleCheckInNow = async (status: "safe" | "delayed") => {
    const nextDue = new Date(
      Date.now() + (session.checkinIntervalHours || 6) * 3600_000
    ).toISOString();
    await persistSession({
      ...session,
      sharingActive: true,
      lastCheckinAt: new Date().toISOString(),
      nextCheckinDueAt: nextDue,
      lastCheckinStatus: status,
      updatedAt: new Date().toISOString(),
    });
    setStatusMsg({
      text: status === "safe" ? "Marked safe — next check-in scheduled." : "Check-in extended.",
      tone: "ok",
    });
  };

  const handleShareLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusMsg({ text: "Location isn't supported in this browser.", tone: "warn" });
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await persistSession({
            ...session,
            lastKnownLocation: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              label: "Live Check-in Pin",
              updatedAt: new Date().toISOString(),
            },
            updatedAt: new Date().toISOString(),
          });
          setStatusMsg({ text: "Location pin updated.", tone: "ok" });
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setStatusMsg({ text: "Location permission was denied.", tone: "warn" });
      }
    );
  };

  const handleCreateShareLink = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setStatusMsg(null);
    setCopiedLink(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/guardian/share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tripId,
          ttlHours: Number(ttlHours) || 24,
          sessionSnapshot: session,
        }),
      });
      const data = await res.json();
      if (res.ok && data.sharePath) {
        const fullUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${data.sharePath}`
            : data.sharePath;
        setShareUrl(fullUrl);
        setStatusMsg({ text: "Share link ready — valid for the selected duration.", tone: "ok" });
      } else {
        setStatusMsg({ text: data.error || "Unable to create share link.", tone: "warn" });
      }
    } catch {
      setStatusMsg({ text: "Network error while creating share link.", tone: "warn" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevokeShareLink = async () => {
    if (!session.activeShareId || isRevoking) return;
    setIsRevoking(true);
    try {
      const token = await user.getIdToken();
      await fetch(
        `/api/guardian/share?shareId=${encodeURIComponent(
          session.activeShareId
        )}&tripId=${encodeURIComponent(tripId)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setShareUrl(null);
      setStatusMsg({ text: "Sharing link revoked.", tone: "ok" });
    } catch {
      setStatusMsg({ text: "Could not revoke link.", tone: "warn" });
    } finally {
      setIsRevoking(false);
    }
  };

  const handleCopyUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isGraceElapsed = graceState.stage === "grace_elapsed_notify_authorized_contact";
  const isSafe = session.sharingActive && session.lastCheckinStatus === "safe";

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Status & Quick Check-In Card */}
      <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide ${
                  isGraceElapsed
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : isSafe
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isGraceElapsed
                      ? "bg-amber-500 animate-pulse"
                      : isSafe
                      ? "bg-emerald-500"
                      : "bg-zinc-400"
                  }`}
                />
                {isGraceElapsed ? "Check-in Overdue" : isSafe ? "Safe & Active" : "Ready"}
              </span>
              {session.activeShareId && (
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Link Active
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
              Safety Check-In
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>{graceState.message}</span>
            </p>
            {session.lastKnownLocation?.updatedAt && (
              <p className="text-xs text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                Last location pin saved at{" "}
                {new Date(session.lastKnownLocation.updatedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleCheckInNow("safe")}
              className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-colors shadow-sm"
            >
              <CheckCircle2 className="h-4 w-4" /> I&apos;m Safe
            </button>

            <button
              type="button"
              onClick={handleShareLocation}
              disabled={isLocating}
              className="px-4 py-3 rounded-2xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white text-xs font-bold flex items-center gap-2 transition-colors"
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
              ) : (
                <MapPin className="h-4 w-4 text-emerald-500" />
              )}
              Update Location
            </button>

            <button
              type="button"
              onClick={() => handleCheckInNow("delayed")}
              className="px-4 py-3 rounded-2xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 text-xs font-bold flex items-center gap-2 transition-colors"
            >
              <Clock className="h-4 w-4 text-zinc-400" /> Running Late
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`mt-5 rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
              statusMsg.tone === "warn"
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            }`}
          >
            <span>{statusMsg.text}</span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              aria-label="Dismiss status message"
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Live Share Link */}
        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-emerald-500" />
                  Share Temporary Link
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Anyone with the link can see your check-in status — no account needed. Chats, docs, and expenses stay private.
                </p>
              </div>
            </div>

            {/* Destination & Contact Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Next Destination
                </label>
                <input
                  type="text"
                  placeholder="e.g. Manali Hotel"
                  value={session.nextDestination || ""}
                  onChange={(e) =>
                    setSession((s) => ({ ...s, nextDestination: e.target.value }))
                  }
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Hotel / Stay Phone
                </label>
                <input
                  type="text"
                  placeholder="+91 98..."
                  value={session.accommodationContact || ""}
                  onChange={(e) =>
                    setSession((s) => ({ ...s, accommodationContact: e.target.value }))
                  }
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Clean Privacy Pill Toggles */}
            <div>
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-2">
                Include in shared link
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "shareLocation", label: "Location Pin" },
                  { key: "shareDestination", label: "Destination" },
                  { key: "shareCheckinStatus", label: "Safe Status" },
                  { key: "shareStayContact", label: "Stay Phone" },
                  { key: "shareMedicalNote", label: "Medical Note" },
                ].map((item) => {
                  const k = item.key as keyof GuardianSession["sharePermissions"];
                  const enabled = session.sharePermissions[k];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        void persistSession({
                          ...session,
                          sharePermissions: {
                            ...session.sharePermissions,
                            [k]: !enabled,
                          },
                        })
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                        enabled
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                          : "bg-zinc-50 dark:bg-white/5 border-zinc-200 dark:border-white/10 text-zinc-500"
                      }`}
                    >
                      {enabled && <Check className="h-3 w-3" />}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Link Actions */}
          <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-white/5">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Share link expiry"
                value={ttlHours}
                onChange={(e) => setTtlHours(e.target.value)}
                className="rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-xs font-bold text-zinc-900 dark:text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="6">Valid 6 hours</option>
                <option value="12">Valid 12 hours</option>
                <option value="24">Valid 24 hours</option>
                <option value="48">Valid 48 hours</option>
              </select>

              <button
                type="button"
                onClick={handleCreateShareLink}
                disabled={isGenerating}
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-white hover:opacity-90 text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-opacity"
              >
                {isGenerating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {shareUrl ? "Regenerate Link" : "Create Share Link"}
              </button>

              {session.activeShareId && (
                <button
                  type="button"
                  disabled={isRevoking}
                  onClick={handleRevokeShareLink}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <ShieldOff className="h-3.5 w-3.5" /> Stop Sharing
                </button>
              )}
            </div>

            {shareUrl && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs text-emerald-800 dark:text-emerald-200">
                  {shareUrl}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-black flex items-center gap-1"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? "Copied" : "Copy"}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open share preview"
                    className="p-1.5 rounded-lg bg-white/80 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 hover:text-emerald-500"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Trusted Contacts */}
        <div className="rounded-3xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900/60 p-6 sm:p-7 shadow-sm flex flex-col space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Trusted Contacts ({contacts.length})
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Emergency family or friends saved to your account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddContact((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 border border-zinc-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              {showAddContact ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-emerald-500" />}
              {showAddContact ? "Cancel" : "Add Contact"}
            </button>
          </div>

          {showAddContact && (
            <form
              onSubmit={handleAddContact}
              className="rounded-2xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Full name (e.g. Mom)"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="sm:col-span-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
                <select
                  value={contactMethod}
                  onChange={(e) =>
                    setContactMethod(e.target.value as "phone" | "email" | "whatsapp")
                  }
                  className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2.5 text-sm font-medium focus:outline-none focus:border-emerald-500"
                >
                  <option value="phone">Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </select>
              </div>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  required
                  placeholder={contactMethod === "email" ? "email@example.com" : "+91 98765 43210"}
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  className="flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-wider shrink-0"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {contacts.length === 0 ? (
            <div className="flex-1 rounded-2xl border border-dashed border-zinc-200 dark:border-white/10 p-8 text-center flex flex-col items-center justify-center gap-2">
              <UserPlus className="h-7 w-7 text-zinc-400" />
              <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                No trusted contacts yet
              </p>
              <p className="text-xs text-zinc-500 max-w-xs">
                Add a parent, partner, or close friend so their details stay handy during your trip.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
              {contacts.map((c) => {
                const MethodIcon =
                  c.method === "email"
                    ? Mail
                    : c.method === "whatsapp"
                    ? MessageCircle
                    : Phone;
                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 dark:border-white/10 bg-zinc-50/70 dark:bg-white/[0.03] px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-black text-xs flex items-center justify-center shrink-0">
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                          {c.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 truncate">
                          <MethodIcon className="h-3 w-3 text-emerald-500 shrink-0" />
                          <span className="truncate">{c.value}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${c.name}`}
                      onClick={() =>
                        deleteDoc(doc(db, "users", user.uid, "trusted_contacts", c.id))
                      }
                      className="p-2 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
