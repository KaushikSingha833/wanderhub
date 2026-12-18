/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import { LogOut } from "lucide-react";
import { auth } from "../lib/firebase";
import LiquidGlassSurface from "./LiquidGlassSurface";
import NotificationBell from "./NotificationBell";

export interface TopBarUserPillProps {
  /** Whether to show the sign-out icon inside the pill (defaults true) */
  showLogout?: boolean;
  /** Optional custom sign-out handler; defaults to Firebase signOut(auth) */
  onLogout?: () => void;
  /** Force dark liquid glass over dark hero media regardless of global light/dark setting */
  tone?: "auto" | "dark";
  /** Compact spacing for tighter mobile top bars */
  compact?: boolean;
  /** Set true when already nested inside a full Liquid Glass navbar bar */
  embedded?: boolean;
  className?: string;
}

/**
 * Shared Liquid Glass top-bar utility capsule holding Notification Bell,
 * User Profile Avatar, and Log Out button consistently across pages.
 */
export default function TopBarUserPill({
  showLogout = true,
  onLogout,
  tone = "auto",
  compact = false,
  embedded = false,
  className = "",
}: TopBarUserPillProps) {
  const [user, setUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setImgFailed(false);
    });
    return () => unsub();
  }, []);

  if (!user) return null;

  const initial =
    user.displayName?.trim().charAt(0).toUpperCase() ||
    user.email?.trim().charAt(0).toUpperCase() ||
    "U";

  const handleLogoutClick = () => {
    if (onLogout) {
      onLogout();
    } else {
      void signOut(auth);
    }
  };

  return (
    <div
      className={`relative inline-flex items-center rounded-full ${
        embedded
          ? compact
            ? "gap-1.5"
            : "gap-2.5"
          : compact
          ? "px-1.5 py-1 gap-1.5"
          : "px-2 py-1.5 gap-2.5"
      } ${className}`}
    >
      {!embedded && (
        <LiquidGlassSurface
          tone={tone}
          borderRadius={999}
          borderWidth={0.07}
          brightness={52}
          opacity={0.92}
          blur={11}
          distortionScale={-130}
          displace={0.5}
          saturation={1.35}
          className="!absolute inset-0 h-full w-full pointer-events-none"
        />
      )}

      <div className={`relative z-10 flex items-center ${compact ? "gap-1.5" : "gap-2.5"}`}>
        <NotificationBell />

        <Link
          href="/settings"
          title={user.displayName || user.email || "Account Settings"}
          aria-label="Open profile settings"
          className={`rounded-full overflow-hidden shrink-0 border transition-transform hover:scale-105 active:scale-95 flex items-center justify-center font-bold ${
            compact ? "h-8 w-8 text-xs" : "h-9 w-9 text-sm"
          } ${
            tone === "dark"
              ? "border-white/20 bg-zinc-900 text-white"
              : "border-zinc-200 dark:border-white/15 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white"
          }`}
        >
          {user.photoURL && !imgFailed ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Profile"}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initial}</span>
          )}
        </Link>

        {showLogout && (
          <button
            type="button"
            onClick={handleLogoutClick}
            title="Log Out"
            aria-label="Log Out"
            className={`flex items-center justify-center rounded-full transition-colors ${
              compact ? "h-8 w-8" : "h-9 w-9"
            } ${
              tone === "dark"
                ? "text-zinc-300 hover:text-rose-400 hover:bg-rose-500/15"
                : "text-zinc-500 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10"
            }`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

