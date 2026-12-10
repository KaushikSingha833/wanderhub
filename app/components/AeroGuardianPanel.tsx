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
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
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

  const [contactName, setContactName] = useState("");
  const [contactMethod, setContactMethod] = useState<"phone" | "email" | "whatsapp">("phone");
  const [contactValue, setContactValue] = useState("");

  const [ttlHours, setTtlHours] = useState("24");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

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
  };

  const handleCheckInNow = async (status: "safe" | "delayed" | "help_requested") => {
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
    setStatusMsg(
      status === "safe"
        ? "Safety check-in recorded."
        : status === "delayed"
        ? "Check-in extended cleanly."
        : "Help status noted for your active share link."
    );
  };

  const handleShareVoluntaryLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusMsg("Browser geolocation unavailable.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await persistSession({
          ...session,
          lastKnownLocation: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label: "Voluntary GPS Check-in",
            updatedAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        });
        setStatusMsg("Location snapshot updated cleanly.");
      },
      () => setStatusMsg("Location permission not granted.")
    );
  };

  const handleCreateShareLink = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setStatusMsg(null);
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
        setStatusMsg("Temporary cryptographic Guardian link generated.");
      } else {
        setStatusMsg(data.error || "Unable to create share link.");
      }
    } catch {
      setStatusMsg("Network error creating Guardian link.");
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
      setStatusMsg("Safety sharing access revoked immediately.");
    } catch {
      setStatusMsg("Failed revoking link.");
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header + Check-In Controls */}
      <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full mb-2">
              <ShieldCheck className="h-3.5 w-3.5" /> Consent-First Safety Coordinator
            </div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              AERO Guardian
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Share temporary safety check-ins with trusted contacts without creating accounts or exposing private group chats, docs, or budgets.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCheckInNow("safe")}
              className="px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black uppercase tracking-widest flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" /> Mark Safe
            </button>
            <button
              type="button"
              onClick={() => handleCheckInNow("delayed")}
              className="px-4 py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-bold"
            >
              Delay Check-In
            </button>
          </div>
        </div>

        {/* Missed Check-in & Grace Status */}
        <div
          className={`rounded-2xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            graceState.stage === "grace_elapsed_notify_authorized_contact"
              ? "bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300"
              : "bg-zinc-50 dark:bg-white/[0.03] border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300"
          }`}
        >
          <span className="flex items-center gap-2 font-semibold">
            <Clock className="h-4 w-4 text-emerald-500 shrink-0" />
            {graceState.message}
          </span>
          <button
            type="button"
            onClick={handleShareVoluntaryLocation}
            className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 self-start sm:self-auto"
          >
            <MapPin className="h-3.5 w-3.5" /> Update Voluntary Location Pin
          </button>
        </div>

        {statusMsg && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Permissions + Share Link Generator */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
          <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500">
            Temporary Sharing Link &amp; Data Controls
          </h4>

          <div className="space-y-2 text-xs">
            {[
              { key: "shareLocation", label: "Share last voluntarily updated GPS pin" },
              { key: "shareDestination", label: "Share next planned destination & ETA" },
              { key: "shareCheckinStatus", label: "Share current safe / check-in state" },
              { key: "shareStayContact", label: "Share stay / group organizer phone" },
              { key: "shareMedicalNote", label: "Include optional emergency medical note" },
            ].map((item) => {
              const k = item.key as keyof GuardianSession["sharePermissions"];
              return (
                <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={session.sharePermissions[k]}
                    onChange={(e) =>
                      void persistSession({
                        ...session,
                        sharePermissions: {
                          ...session.sharePermissions,
                          [k]: e.target.checked,
                        },
                      })
                    }
                    className="rounded text-emerald-500"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
            <input
              type="text"
              placeholder="Next destination"
              value={session.nextDestination || ""}
              onChange={(e) =>
                setSession((s) => ({ ...s, nextDestination: e.target.value }))
              }
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Stay / Organizer contact"
              value={session.accommodationContact || ""}
              onChange={(e) =>
                setSession((s) => ({ ...s, accommodationContact: e.target.value }))
              }
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <select
              value={ttlHours}
              onChange={(e) => setTtlHours(e.target.value)}
              className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs font-bold"
            >
              <option value="6">Expires in 6h</option>
              <option value="12">Expires in 12h</option>
              <option value="24">Expires in 24h</option>
              <option value="48">Expires in 48h</option>
            </select>
            <button
              type="button"
              onClick={handleCreateShareLink}
              disabled={isGenerating}
              className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
            >
              {isGenerating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Share Link
            </button>
            {session.activeShareId && (
              <button
                type="button"
                disabled={isRevoking}
                onClick={handleRevokeShareLink}
                className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-black uppercase flex items-center gap-1"
              >
                <ShieldOff className="h-3.5 w-3.5" /> Revoke Link
              </button>
            )}
          </div>

          {shareUrl && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-mono">{shareUrl}</span>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(shareUrl)}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 text-zinc-950 font-black flex items-center gap-1 shrink-0"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
            </div>
          )}

          <p className="text-[10px] text-zinc-400 flex items-start gap-1.5 pt-1">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            Web limitation notice: browser apps only update coordinates when open with network access, never silently in closed OS backgrounds.
          </p>
        </div>

        {/* Trusted Contacts */}
        <div className="rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-950/90 p-6 shadow-xl space-y-4">
          <h4 className="text-sm font-black uppercase tracking-widest text-zinc-500 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-emerald-500" /> Trusted Contacts ({contacts.length})
          </h4>

          <form onSubmit={handleAddContact} className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Contact name"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="col-span-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <select
                value={contactMethod}
                onChange={(e) =>
                  setContactMethod(e.target.value as "phone" | "email" | "whatsapp")
                }
                className="rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-2.5 py-2 text-xs"
              >
                <option value="phone">Phone</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Phone number or email"
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                className="flex-1 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-black uppercase flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {contacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-zinc-900 dark:text-white">{c.name}</p>
                  <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {c.method.toUpperCase()}: {c.value}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    deleteDoc(doc(db, "users", user.uid, "trusted_contacts", c.id))
                  }
                  className="p-1.5 text-zinc-400 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

