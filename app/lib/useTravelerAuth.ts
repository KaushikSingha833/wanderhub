"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import { clearOfflineDataForUser } from "./offlineDb";
import { ensureIdentityKeyPair } from "./e2ee";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface UseTravelerAuthOptions {
  requireAuth?: boolean;
  redirectIfPartner?: boolean;
}

/**
 * Fast client-side auth + role hook that avoids flashing a full-screen
 * loading gate when navigating between already-authenticated pages.
 */
export function useTravelerAuth({
  requireAuth = true,
  redirectIfPartner = true,
}: UseTravelerAuthOptions = {}) {
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useIsomorphicLayoutEffect(() => {
    const current = auth.currentUser;
    if (!current) return;

    setUser(current);
    try {
      const cachedRole = sessionStorage.getItem(`aero_role_${current.uid}`);
      if (!redirectIfPartner || (cachedRole && cachedRole !== "hotel_partner")) {
        setIsAuthLoading(false);
      }
    } catch {
      if (!redirectIfPartner) setIsAuthLoading(false);
    }
  }, [redirectIfPartner]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        try {
          const prevUid = sessionStorage.getItem("aero_active_uid");
          if (prevUid) {
            void clearOfflineDataForUser(prevUid);
            sessionStorage.removeItem("aero_active_uid");
          }
        } catch {
          // Ignore storage access errors
        }
        setUser(null);
        setIsAuthLoading(false);
        if (requireAuth) router.push("/");
        return;
      }

      try {
        sessionStorage.setItem("aero_active_uid", currentUser.uid);
      } catch {
        // Ignore storage errors
      }
      setUser(currentUser);
      void ensureIdentityKeyPair(currentUser.uid).catch(() => {});

      if (!redirectIfPartner) {
        setIsAuthLoading(false);
        return;
      }

      try {
        const cachedRole = sessionStorage.getItem(`aero_role_${currentUser.uid}`);
        if (cachedRole && cachedRole !== "hotel_partner") {
          setIsAuthLoading(false);
        }
      } catch {
        // Ignore storage errors
      }

      try {
        const userDoc = await getDoc(doc(db, "users", currentUser.uid));
        const role = userDoc.exists() ? userDoc.data()?.role || "traveler" : "traveler";
        try {
          sessionStorage.setItem(`aero_role_${currentUser.uid}`, role);
        } catch {
          // Ignore storage errors
        }
        if (role === "hotel_partner") {
          router.push("/partner/dashboard");
          return;
        }
      } catch (err) {
        console.error("Auth check error:", err);
      } finally {
        setIsAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [router, requireAuth, redirectIfPartner]);

  return { user, isAuthLoading };
}

