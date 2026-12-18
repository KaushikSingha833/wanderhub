import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { arrayUnion, doc, setDoc } from "firebase/firestore";
import { app, db } from "./firebase";

const VAPID_KEY =
  "BGZ3JK3Ts_zGD_u70eljr_GeDC3Szxnj39BxJ77Z-cRvr-xSi6HIzTURV0zUgxTww8ru76fCY5Yq5MnOqe6SQes";

async function registerFcmTokenForUser(userId: string): Promise<string | null> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
    return null;
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) return null;

  const registration = await navigator.serviceWorker.register(
    "/firebase-messaging-sw.js"
  );
  await navigator.serviceWorker.ready;

  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (!token) return null;

  await setDoc(
    doc(db, "users", userId, "pushTokens", "web"),
    {
      tokens: arrayUnion(token),
      [token]: true,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  return token;
}

export const requestPushPermission = async (userId: string) => {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return null;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return null;
    }

    return await registerFcmTokenForUser(userId);
  } catch (error) {
    console.error("Error getting push token:", error);
    return null;
  }
};

/**
 * Silently refreshes the FCM token in Firestore if notification permission was already granted.
 */
export const syncExistingPushTokenIfGranted = async (userId: string) => {
  try {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return null;
    }
    return await registerFcmTokenForUser(userId);
  } catch {
    return null;
  }
};
