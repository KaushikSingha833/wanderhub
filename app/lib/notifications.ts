// lib/notifications.ts
import {
  collection,
  addDoc,
  getDoc,
  getDocs,
  doc,
  query,
  where,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "./firebase";

export type NotificationType =
  | "chat"
  | "hotel_chat"
  | "vote"
  | "system"
  | "invite"
  | "expense"
  | "booking"
  | "trip"
  | "tip";

export interface PushPayload {
  title: string;
  message: string;
  link?: string;
  tag?: string;
}

export async function dispatchWebPush(
  recipientUids: string[],
  payload: PushPayload
): Promise<void> {
  if (typeof window === "undefined") return;
  const uniqueRecipients = Array.from(
    new Set(recipientUids.map((id) => String(id || "").trim()).filter(Boolean))
  );
  if (uniqueRecipients.length === 0) return;

  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return;

    await fetch("/api/notifications/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipientUids: uniqueRecipients,
        title: payload.title,
        message: payload.message,
        link: payload.link || "/",
        tag: payload.tag || "aero-alert",
      }),
    });
  } catch (err) {
    console.warn("Web Push dispatch skipped:", err);
  }
}

function getDefaultGroupLink(tripId: string, type: NotificationType): string {
  switch (type) {
    case "chat":
      return `/chat/${tripId}`;
    case "vote":
      return `/trips/${tripId}?tab=voting`;
    case "expense":
      return "/expenses";
    case "trip":
    default:
      return `/trips/${tripId}`;
  }
}

export async function sendGroupNotification(
  tripId: string,
  senderId: string,
  senderName: string,
  message: string,
  type: NotificationType,
  link?: string
) {
  try {
    // 1. Fetch the trip to get the member list
    const tripDoc = await getDoc(doc(db, "trips", tripId));
    if (!tripDoc.exists()) return;

    const tripData = tripDoc.data();
    const members: string[] = Array.isArray(tripData.members) ? tripData.members : [];

    // 2. Remove the sender (you don't want a notification for your own message)
    const recipients = members.filter((uid: string) => uid && uid !== senderId);
    if (recipients.length === 0) return;

    const title = tripData.title || "AERO Trip";
    const formattedMessage = `${senderName}: ${message}`;
    const resolvedLink = link || getDefaultGroupLink(tripId, type);

    // 3. Fire in-app notifications to everyone else simultaneously
    await Promise.all(
      recipients.map((uid: string) =>
        addDoc(collection(db, "users", uid, "notifications"), {
          title,
          message: formattedMessage,
          type,
          isRead: false,
          createdAt: serverTimestamp(),
          tripId,
          link: resolvedLink,
        })
      )
    );

    // 4. Trigger background Web Push for offline / minimized devices
    void dispatchWebPush(recipients, {
      title,
      message: formattedMessage,
      link: resolvedLink,
      tag: `${type}-${tripId}`,
    });
  } catch (error) {
    console.error("Fan-out notification failed:", error);
  }
}

export interface DirectNotificationOptions {
  title: string;
  message: string;
  type: NotificationType;
  tripId?: string;
  link?: string;
  status?: "pending" | "accepted" | "declined";
  extra?: Record<string, unknown>;
}

export async function sendUserNotification(
  recipientUid: string,
  options: DirectNotificationOptions
): Promise<void> {
  const uid = String(recipientUid || "").trim();
  if (!uid) return;

  try {
    const resolvedLink = options.link || (options.tripId ? `/trips/${options.tripId}` : "/");
    await addDoc(collection(db, "users", uid, "notifications"), {
      title: options.title,
      message: options.message,
      type: options.type,
      isRead: false,
      createdAt: serverTimestamp(),
      ...(options.tripId ? { tripId: options.tripId } : {}),
      link: resolvedLink,
      ...(options.status ? { status: options.status } : {}),
      ...(options.extra || {}),
    });

    void dispatchWebPush([uid], {
      title: options.title,
      message: options.message,
      link: resolvedLink,
      tag: `${options.type}-${options.tripId || "user"}`,
    });
  } catch (error) {
    console.error("Direct user notification failed:", error);
  }
}

const TRAVEL_NUDGE_TIPS = [
  {
    title: "Back Up Tickets to Travel Vault",
    message: "Keep passports, boarding passes, and hotel vouchers encrypted inside your Travel Vault for fast offline access.",
    link: "/vault",
  },
  {
    title: "Set Your Guardian Safety Contact",
    message: "Share a temporary live check-in link with a trusted contact before your next journey.",
    link: "/guardian",
  },
  {
    title: "Explore Nearby Stops with Pitstop",
    message: "Locate fuel stations, clean restrooms, pharmacies, and ATMs along your route in one tap.",
    link: "/pitstop",
  },
  {
    title: "Split Group Costs Effortlessly",
    message: "Log shared transport, meals, and stays in Expenses to keep multi-currency balances clear for everyone.",
    link: "/expenses",
  },
  {
    title: "Explore Verified Partner Stays",
    message: "Compare direct hotel partner listings and chat with hotel concierges with end-to-end encryption.",
    link: "/hotels",
  },
];

const TIP_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export async function triggerTravelNudges(user: {
  uid: string;
  displayName?: string | null;
}): Promise<void> {
  if (typeof window === "undefined" || !user?.uid) return;

  try {
    // Hotel partner accounts only receive business notifications (bookings & guest chat), never traveler nudges.
    const userSnap = await getDoc(doc(db, "users", user.uid));
    if (userSnap.exists() && userSnap.data()?.role === "hotel_partner") {
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);

    // 1. Check upcoming trip countdowns (within next 3 days)
    const tripsSnap = await getDocs(
      query(
        collection(db, "trips"),
        where("members", "array-contains", user.uid),
        limit(12)
      )
    );

    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const tripDoc of tripsSnap.docs) {
      const data = tripDoc.data();
      const startDateStr = typeof data.startDate === "string" ? data.startDate : "";
      if (!startDateStr) continue;

      const parsedStart = new Date(`${startDateStr}T00:00:00`);
      if (Number.isNaN(parsedStart.getTime())) continue;

      const diffDays = Math.round((parsedStart.getTime() - todayMidnight) / (1000 * 60 * 60 * 24));
      if (diffDays < 0 || diffDays > 3) continue;

      const tripKey = `aero_nudge_trip_${user.uid}_${tripDoc.id}_${todayIso}`;
      if (localStorage.getItem(tripKey)) continue;
      localStorage.setItem(tripKey, "1");

      const tripTitle = data.title || data.destination || "Upcoming Trip";
      const countdownMsg =
        diffDays === 0
          ? `${tripTitle} starts today! Open your itinerary, tickets, and group chat.`
          : diffDays === 1
          ? `${tripTitle} begins tomorrow. Double-check your Travel Vault & packing checklist.`
          : `${tripTitle} starts in ${diffDays} days. Review your schedule and group readiness.`;

      await sendUserNotification(user.uid, {
        title: diffDays === 0 ? "Departure Day" : "Upcoming Trip Alert",
        message: countdownMsg,
        type: "trip",
        tripId: tripDoc.id,
        link: `/trips/${tripDoc.id}`,
      });
    }

    // 2. Periodic helpful travel tip nudge (max once per 12h per user)
    const tipTsKey = `aero_nudge_tip_ts_${user.uid}`;
    const tipIdxKey = `aero_nudge_tip_idx_${user.uid}`;
    const lastTipAt = Number(localStorage.getItem(tipTsKey) || "0");
    if (Date.now() - lastTipAt >= TIP_COOLDOWN_MS) {
      const nextIdx = Number(localStorage.getItem(tipIdxKey) || "0") % TRAVEL_NUDGE_TIPS.length;
      const tip = TRAVEL_NUDGE_TIPS[nextIdx];
      localStorage.setItem(tipTsKey, String(Date.now()));
      localStorage.setItem(tipIdxKey, String((nextIdx + 1) % TRAVEL_NUDGE_TIPS.length));

      await sendUserNotification(user.uid, {
        title: tip.title,
        message: tip.message,
        type: "tip",
        link: tip.link,
      });
    }
  } catch (err) {
    console.warn("Travel nudges skipped:", err);
  }
}
