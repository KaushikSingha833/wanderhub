"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  AtSign,
  Compass,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";

export interface TravelerProfile {
  uid: string;
  displayName?: string;
  email?: string;
  photoURL?: string;
  bio?: string;
  tagline?: string;
  travelStyle?: string;
  homeCity?: string;
  languages?: string;
  bucketList?: string;
  socialHandle?: string;
  phoneNumber?: string;
}

export default function TravelerBioModal({
  isOpen,
  uid,
  fallbackName,
  initialProfile,
  isSelf = false,
  onClose,
}: {
  isOpen: boolean;
  uid: string | null;
  fallbackName?: string;
  initialProfile?: TravelerProfile | null;
  isSelf?: boolean;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<TravelerProfile | null>(
    initialProfile || null
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !uid) return;
    setProfile(initialProfile || { uid, displayName: fallbackName });

    let cancelled = false;
    const loadProfile = async () => {
      setIsLoading(true);
      try {
        const snap = await getDoc(doc(db, "users", uid));
        if (!cancelled && snap.exists()) {
          const data = snap.data();
          setProfile({
            uid,
            displayName: data.displayName || fallbackName || "Traveler",
            email: data.email || "",
            photoURL: data.photoURL || "",
            bio: data.bio || "",
            tagline: data.tagline || "",
            travelStyle: data.travelStyle || "",
            homeCity: data.homeCity || "",
            languages: data.languages || "",
            bucketList: data.bucketList || "",
            socialHandle: data.socialHandle || "",
            phoneNumber: data.phoneNumber || "",
          });
        }
      } catch (err) {
        console.error("Error loading traveler profile:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [isOpen, uid, fallbackName, initialProfile]);

  if (!isOpen || !uid) return null;

  const displayName = profile?.displayName || fallbackName || "Traveler";
  const initial = displayName.charAt(0).toUpperCase() || "U";

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-zinc-900/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-950 rounded-[2.5rem] max-w-md w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden animate-in zoom-in-95 duration-200 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div className="h-28 bg-gradient-to-br from-emerald-500/25 via-zinc-900 to-zinc-950 relative border-b border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/40 text-white hover:bg-black/70 transition-colors backdrop-blur-md"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-7 pb-7 -mt-12 relative">
          {/* Avatar */}
          <div className="flex items-end justify-between gap-4 mb-4">
            <div className="h-24 w-24 rounded-full border-4 border-white dark:border-zinc-950 bg-zinc-200 dark:bg-zinc-800 shadow-xl overflow-hidden flex items-center justify-center shrink-0">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-black text-zinc-700 dark:text-zinc-200">
                  {initial}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 pb-1">
              {profile?.travelStyle && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-widest border border-emerald-500/20">
                  <Compass className="h-3 w-3" /> {profile.travelStyle}
                </span>
              )}
              {isSelf && (
                <Link
                  href="/settings"
                  className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-[10px] font-bold uppercase tracking-widest transition-colors"
                >
                  Edit
                </Link>
              )}
            </div>
          </div>

          {/* Name & Tagline */}
          <div className="mb-5">
            <div className="flex items-center gap-2">
              <h3 className="text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
                {displayName}
              </h3>
              {isLoading && (
                <Loader2 className="h-4 w-4 text-emerald-500 animate-spin" />
              )}
            </div>
            {profile?.tagline && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 shrink-0" /> {profile.tagline}
              </p>
            )}
          </div>

          {/* Bio */}
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 p-4 mb-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-1.5 flex items-center gap-1.5">
              <UserIcon className="h-3 w-3" /> About
            </p>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 font-medium leading-relaxed whitespace-pre-wrap">
              {profile?.bio?.trim()
                ? profile.bio
                : "No bio added yet."}
            </p>
          </div>

          {/* Details Grid */}
          <div className="space-y-2.5 text-xs">
            {profile?.homeCity && (
              <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
                <span className="font-semibold">From {profile.homeCity}</span>
              </div>
            )}

            {profile?.languages && (
              <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                <Globe className="h-4 w-4 text-emerald-500 shrink-0" />
                <span className="font-semibold">Speaks {profile.languages}</span>
              </div>
            )}

            {profile?.bucketList && (
              <div className="flex items-start gap-3 text-zinc-600 dark:text-zinc-300">
                <Compass className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Bucket list: {profile.bucketList}
                </span>
              </div>
            )}

            {profile?.socialHandle && (
              <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                <AtSign className="h-4 w-4 text-emerald-500 shrink-0" />
                <span className="font-semibold">{profile.socialHandle}</span>
              </div>
            )}

            {profile?.phoneNumber && (
              <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                <Phone className="h-4 w-4 text-emerald-500 shrink-0" />
                <a
                  href={`tel:${profile.phoneNumber}`}
                  className="font-semibold hover:text-emerald-500 transition-colors"
                >
                  {profile.phoneNumber}
                </a>
              </div>
            )}

            {profile?.email && (
              <div className="flex items-center gap-3 text-zinc-600 dark:text-zinc-300">
                <Mail className="h-4 w-4 text-emerald-500 shrink-0" />
                <span className="font-semibold truncate">{profile.email}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
