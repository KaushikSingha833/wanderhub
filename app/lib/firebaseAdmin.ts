import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { Auth, getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";

function getServiceAccountConfig() {
  const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (jsonEnv) {
    try {
      const parsed = JSON.parse(jsonEnv);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id as string,
          clientEmail: parsed.client_email as string,
          privateKey: String(parsed.private_key).replace(/\\n/g, "\n"),
        };
      }
    } catch {
      console.error("Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON");
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function isAdminConfigured(): boolean {
  return getServiceAccountConfig() !== null;
}

export function getAdminApp(): App | null {
  if (getApps().length > 0) {
    return getApps()[0];
  }
  const config = getServiceAccountConfig();
  if (!config) return null;

  return initializeApp({
    credential: cert(config),
    projectId: config.projectId,
  });
}

export function getAdminDb(): Firestore | null {
  const adminApp = getAdminApp();
  return adminApp ? getFirestore(adminApp) : null;
}

export function getAdminAuth(): Auth | null {
  const adminApp = getAdminApp();
  return adminApp ? getAuth(adminApp) : null;
}

/**
 * Verifies a Firebase Bearer ID token sent in the Authorization header.
 */
export async function verifyBearerToken(
  req: Request
): Promise<{ uid: string; email?: string } | null> {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;
  const adminAuth = getAdminAuth();
  if (!adminAuth) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

