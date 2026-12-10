"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GuardianPublicShareView } from "@/app/lib/adaptiveTypes";
import {
  AlertTriangle,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";

function GuardianPublicContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [view, setView] = useState<GuardianPublicShareView | null>(null);
  const [error, setError] = useState<string | null>(
    token ? null : "Missing safety sharing token."
  );
  const [isLoading, setIsLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) return;

    fetch(`/api/guardian/view?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load shared safety update.");
        } else {
          setView(data as GuardianPublicShareView);
        }
      })
      .catch(() => setError("Network error while checking safety link."))
      .finally(() => setIsLoading(false));
  }, [token]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-bold text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
          Verifying temporary AERO Guardian link...
        </div>
      </div>
    );
  }

  if (error || !view) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-rose-500/30 bg-zinc-900/90 p-8 text-center space-y-3">
          <AlertTriangle className="h-10 w-10 text-rose-500 mx-auto" />
          <h1 className="text-xl font-black">Link Unavailable</h1>
          <p className="text-sm text-zinc-400">
            {error || "This temporary link has expired or been revoked."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-10 px-4">
      <div className="max-w-xl mx-auto rounded-[2rem] border border-emerald-500/25 bg-zinc-900/90 p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
              <ShieldCheck className="h-3.5 w-3.5" /> AERO Guardian Temporary Share
            </span>
            <h1 className="text-2xl font-black mt-3">{view.travelerName}</h1>
            <p className="text-xs text-zinc-400 mt-0.5">{view.tripTitle}</p>
          </div>
          {view.checkinStatus && (
            <span className="px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-black uppercase tracking-wider">
              {view.checkinStatus.replace("_", " ")}
            </span>
          )}
        </div>

        <div className="space-y-3 text-sm">
          {view.lastLocation && (
            <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-500" /> Last Voluntarily Shared Location
              </p>
              <p className="font-bold">{view.lastLocation.label || "Shared Coordinates"}</p>
              <p className="text-xs text-zinc-400">
                Updated {new Date(view.lastLocation.updatedAt).toLocaleString()}
              </p>
              <a
                href={`https://www.google.com/maps?q=${view.lastLocation.lat},${view.lastLocation.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-bold text-emerald-400 hover:underline"
              >
                Open in Maps →
              </a>
            </div>
          )}

          {(view.nextDestination || view.expectedArrival) && (
            <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Next Planned Destination
              </p>
              <p className="font-bold">{view.nextDestination || "Planned stop"}</p>
              {view.expectedArrival && (
                <p className="text-xs text-zinc-400">Expected arrival: {view.expectedArrival}</p>
              )}
            </div>
          )}

          {(view.accommodationContact || view.organizerContact) && (
            <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-emerald-500" /> Trip Contacts
              </p>
              {view.accommodationContact && (
                <p className="text-xs text-zinc-200">Stay: {view.accommodationContact}</p>
              )}
              {view.organizerContact && (
                <p className="text-xs text-zinc-200">Group Organizer: {view.organizerContact}</p>
              )}
            </div>
          )}

          {view.publicMedicalNote && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-amber-200">
              <p className="font-black uppercase tracking-widest text-[10px] mb-1">
                Traveler-Shared Medical Note
              </p>
              <p>{view.publicMedicalNote}</p>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 text-[11px] text-zinc-400 space-y-1">
          <p className="flex items-center gap-1.5 font-semibold text-zinc-300">
            <Clock className="h-3.5 w-3.5 text-emerald-500" /> Link expires{" "}
            {new Date(view.expiresAt).toLocaleString()}
          </p>
          <p>{view.limitationsNotice}</p>
        </div>
      </div>
    </div>
  );
}

export default function GuardianPublicClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-950 text-zinc-400 flex items-center justify-center text-sm">
          Loading...
        </div>
      }
    >
      <GuardianPublicContent />
    </Suspense>
  );
}
