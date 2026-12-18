import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { Auth, getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";

function normalizePrivateKey(raw: string): string {
  let trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1);
  }
  return trimmed.replace(/\\\\n/g, "\n").replace(/\\n/g, "\n");
}

function getServiceAccountConfig() {
  const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (jsonEnv) {
    try {
      const parsed = JSON.parse(jsonEnv);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: String(parsed.project_id).trim(),
          clientEmail: String(parsed.client_email).trim(),
          privateKey: normalizePrivateKey(String(parsed.private_key)),
        };
      }
    } catch {
      console.error("Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON");
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: normalizePrivateKey(privateKey),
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

  try {
    return initializeApp({
      credential: cert(config),
      projectId: config.projectId,
    });
  } catch (err) {
    console.error("Firebase Admin initialization failed:", err);
    return null;
  }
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

