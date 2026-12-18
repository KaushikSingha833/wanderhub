import { User as FirebaseUser } from "firebase/auth";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { dispatchWebPush, sendGroupNotification } from "./notifications";

export interface PendingInvite {
  key: string;
  email: string;
  uid: string;
  name: string;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;
}

export interface TravelBuddy {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  tagline: string;
  homeCity: string;
}

export interface InviteTripTarget {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  inviteCode?: string;
  members?: string[];
  memberNames?: Record<string, string>;
  pendingInviteEmails?: string[];
  pendingInviteUids?: string[];
  pendingInvites?: Record<string, PendingInvite>;
}

export function sanitizeInviteKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
}

function getPreferredDisplayName(user: FirebaseUser): string {
  return user.displayName?.trim() || user.email?.split("@")[0] || "Traveler";
}

export async function inviteTravelerToTrip({
  trip,
  inviter,
  recipientEmail,
  recipientUid,
  recipientName,
}: {
  trip: InviteTripTarget;
  inviter: FirebaseUser;
  recipientEmail?: string;
  recipientUid?: string;
  recipientName?: string;
}): Promise<{ emailSent: boolean; inAppSent: boolean; message: string }> {
  const cleanEmail = (recipientEmail || "").trim().toLowerCase();
  let targetUid = (recipientUid || "").trim();
  let targetName = (recipientName || "").trim();

  if (!cleanEmail && !targetUid) {
    throw new Error("Please enter a valid email address.");
  }

  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  const inviterEmail = (inviter.email || "").trim().toLowerCase();
  if (
    (cleanEmail && inviterEmail && cleanEmail === inviterEmail) ||
    (targetUid && targetUid === inviter.uid)
  ) {
    throw new Error("You are already in this trip.");
  }

  // Look up user in Firestore by email if we don't have UID yet
  let resolvedEmail = cleanEmail;
  if (!targetUid && cleanEmail) {
    try {
      const uSnap = await getDocs(
        query(collection(db, "users"), where("email", "==", cleanEmail))
      );
      if (!uSnap.empty) {
        const uDoc = uSnap.docs[0];
        const uData = uDoc.data();
        targetUid = uDoc.id;
        targetName = targetName || uData.displayName || "";
      }
    } catch {
      // Ignore query errors and continue with email invite
    }
  } else if (targetUid && (!resolvedEmail || !targetName)) {
    try {
      const uSnap = await getDoc(doc(db, "users", targetUid));
      if (uSnap.exists()) {
        const uData = uSnap.data();
        resolvedEmail = resolvedEmail || (uData.email || "").trim().toLowerCase();
        targetName = targetName || uData.displayName || "";
      }
    } catch {
      // Ignore profile read errors
    }
  }

  if (targetUid && trip.members?.includes(targetUid)) {
    throw new Error(`${targetName || "This traveler"} is already a member of this trip.`);
  }

  if (resolvedEmail && trip.pendingInviteEmails?.includes(resolvedEmail)) {
    throw new Error(`An invitation is already pending for ${resolvedEmail}.`);
  }

  if (targetUid && trip.pendingInviteUids?.includes(targetUid)) {
    throw new Error(`An invitation is already pending for ${targetName || "this traveler"}.`);
  }

  const inviterName = getPreferredDisplayName(inviter);
  const key = sanitizeInviteKey(resolvedEmail || targetUid);
  const inviteRecord: PendingInvite = {
    key,
    email: resolvedEmail,
    uid: targetUid,
    name: targetName || (resolvedEmail ? resolvedEmail.split("@")[0] : "Traveler"),
    invitedBy: inviter.uid,
    invitedByName: inviterName,
    createdAt: new Date().toISOString(),
  };

  const tripUpdates: Record<string, any> = {
    [`pendingInvites.${key}`]: inviteRecord,
  };
  if (resolvedEmail) {
    tripUpdates.pendingInviteEmails = arrayUnion(resolvedEmail);
  }
  if (targetUid) {
    tripUpdates.pendingInviteUids = arrayUnion(targetUid);
  }

  await updateDoc(doc(db, "trips", trip.id), tripUpdates);

  let inAppSent = false;
  if (targetUid) {
    try {
      await addDoc(collection(db, "users", targetUid, "notifications"), {
        title: trip.title,
        message: `${inviterName} invited you to join "${trip.title}"`,
        type: "invite",
        isRead: false,
        status: "pending",
        tripId: trip.id,
        link: `/trips/${trip.id}`,
        inviterName,
        createdAt: serverTimestamp(),
      });
      void dispatchWebPush([targetUid], {
        title: trip.title,
        message: `${inviterName} invited you to join "${trip.title}"`,
        link: `/trips/${trip.id}`,
        tag: `invite-${trip.id}`,
      });
      inAppSent = true;
    } catch (err) {
      console.warn("Could not send in-app invite notification:", err);
    }
  }

  let emailSent = false;
  if (resolvedEmail) {
    try {
      const originUrl =
        typeof window !== "undefined" ? window.location.origin : "";
      const emailRes = await fetch("/api/send-trip-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientEmail: resolvedEmail,
          recipientName: inviteRecord.name,
          tripId: trip.id,
          tripTitle: trip.title,
          startDate: trip.startDate,
          endDate: trip.endDate,
          inviterName,
          inviteCode: trip.inviteCode || "",
          originUrl,
        }),
      });
      emailSent = emailRes.ok;
    } catch (err) {
      console.warn("Could not send invite email:", err);
    }
  }

  if (emailSent && inAppSent) {
    return {
      emailSent,
      inAppSent,
      message: `Invite sent to ${resolvedEmail} (email & in-app approval).`,
    };
  }
  if (emailSent) {
    return {
      emailSent,
      inAppSent,
      message: `Email invitation sent to ${resolvedEmail} awaiting their approval.`,
    };
  }
  if (inAppSent) {
    return {
      emailSent,
      inAppSent,
      message: `In-app invitation sent to ${inviteRecord.name} awaiting their approval.`,
    };
  }
  return {
    emailSent,
    inAppSent,
    message: `Invitation recorded for ${resolvedEmail || inviteRecord.name}.`,
  };
}

function findMatchingInviteKeys(
  tripData: Record<string, any>,
  user: FirebaseUser
): { keys: string[]; emailsToRemove: string[]; uidsToRemove: string[] } {
  const userEmail = (user.email || "").trim().toLowerCase();
  const pendingInvites = (tripData?.pendingInvites || {}) as Record<
    string,
    PendingInvite
  >;

  const keys: string[] = [];
  const emailsToRemove: string[] = [];
  const uidsToRemove: string[] = [];

  Object.entries(pendingInvites).forEach(([key, inv]) => {
    const matchesUid = inv?.uid && inv.uid === user.uid;
    const matchesEmail =
      inv?.email && userEmail && inv.email.toLowerCase() === userEmail;
    if (matchesUid || matchesEmail) {
      keys.push(key);
      if (inv.email) emailsToRemove.push(inv.email.toLowerCase());
      if (inv.uid) uidsToRemove.push(inv.uid);
    }
  });

  if (userEmail && !emailsToRemove.includes(userEmail)) {
    emailsToRemove.push(userEmail);
  }
  if (!uidsToRemove.includes(user.uid)) {
    uidsToRemove.push(user.uid);
  }

  return { keys, emailsToRemove, uidsToRemove };
}

async function markInviteNotificationsHandled(
  userId: string,
  tripId: string,
  status: "accepted" | "declined"
) {
  try {
    const snap = await getDocs(
      query(
        collection(db, "users", userId, "notifications"),
        where("tripId", "==", tripId),
        where("type", "==", "invite")
      )
    );
    await Promise.all(
      snap.docs.map((d) =>
        updateDoc(d.ref, { isRead: true, status }).catch(() => {})
      )
    );
  } catch {
    // Ignore notification cleanup errors
  }
}

export async function acceptTripInvite(tripId: string, user: FirebaseUser) {
  const tripRef = doc(db, "trips", tripId);
  const tripSnap = await getDoc(tripRef);
  if (!tripSnap.exists()) {
    throw new Error("This trip no longer exists.");
  }

  const data = tripSnap.data();
  const displayName = getPreferredDisplayName(user);
  const { keys, emailsToRemove, uidsToRemove } = findMatchingInviteKeys(
    data,
    user
  );

  const updates: Record<string, any> = {
    members: arrayUnion(user.uid),
    [`memberNames.${user.uid}`]: displayName,
  };
  keys.forEach((k) => {
    updates[`pendingInvites.${k}`] = deleteField();
  });
  if (emailsToRemove.length > 0) {
    updates.pendingInviteEmails = arrayRemove(...emailsToRemove);
  }
  if (uidsToRemove.length > 0) {
    updates.pendingInviteUids = arrayRemove(...uidsToRemove);
  }

  await updateDoc(tripRef, updates);
  await markInviteNotificationsHandled(user.uid, tripId, "accepted");
  await sendGroupNotification(
    tripId,
    user.uid,
    displayName,
    "accepted the trip invitation and joined!",
    "system"
  );
}

export async function declineTripInvite(tripId: string, user: FirebaseUser) {
  const tripRef = doc(db, "trips", tripId);
  const tripSnap = await getDoc(tripRef);
  if (!tripSnap.exists()) {
    await markInviteNotificationsHandled(user.uid, tripId, "declined");
    return;
  }

  const data = tripSnap.data();
  const { keys, emailsToRemove, uidsToRemove } = findMatchingInviteKeys(
    data,
    user
  );

  const updates: Record<string, any> = {};
  keys.forEach((k) => {
    updates[`pendingInvites.${k}`] = deleteField();
  });
  if (emailsToRemove.length > 0) {
    updates.pendingInviteEmails = arrayRemove(...emailsToRemove);
  }
  if (uidsToRemove.length > 0) {
    updates.pendingInviteUids = arrayRemove(...uidsToRemove);
  }

  if (Object.keys(updates).length > 0) {
    await updateDoc(tripRef, updates);
  }
  await markInviteNotificationsHandled(user.uid, tripId, "declined");
}

export async function cancelTripInvite(tripId: string, invite: PendingInvite) {
  const updates: Record<string, any> = {
    [`pendingInvites.${invite.key}`]: deleteField(),
  };
  if (invite.email) {
    updates.pendingInviteEmails = arrayRemove(invite.email.toLowerCase());
  }
  if (invite.uid) {
    updates.pendingInviteUids = arrayRemove(invite.uid);
  }
  await updateDoc(doc(db, "trips", tripId), updates);
}

export async function fetchPastTravelBuddies(
  currentUserUid: string,
  excludeUids: string[] = []
): Promise<TravelBuddy[]> {
  const tripsSnap = await getDocs(
    query(collection(db, "trips"), where("members", "array-contains", currentUserUid))
  );

  const excludeSet = new Set([currentUserUid, ...excludeUids]);
  const candidateNames = new Map<string, string>();

  tripsSnap.docs.forEach((d) => {
    const data = d.data();
    const members: string[] = Array.isArray(data?.members) ? data.members : [];
    const memberNames: Record<string, string> = data?.memberNames || {};
    members.forEach((uid) => {
      if (!excludeSet.has(uid) && !candidateNames.has(uid)) {
        candidateNames.set(uid, memberNames[uid] || "Traveler");
      }
    });
  });

  const candidateUids = Array.from(candidateNames.keys());
  if (candidateUids.length === 0) return [];

  const profileSnaps = await Promise.all(
    candidateUids.map((uid) => getDoc(doc(db, "users", uid)).catch(() => null))
  );

  return candidateUids.map((uid, idx) => {
    const snap = profileSnaps[idx];
    const uData = snap && snap.exists() ? snap.data() : {};
    return {
      uid,
      displayName: uData?.displayName || candidateNames.get(uid) || "Traveler",
      email: (uData?.email || "").trim().toLowerCase(),
      photoURL: uData?.photoURL || "",
      tagline: uData?.tagline || "",
      homeCity: uData?.homeCity || "",
    };
  });
}

