import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getAdminApp, getAdminDb, verifyBearerToken } from "@/app/lib/firebaseAdmin";

export async function POST(req: NextRequest) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminApp = getAdminApp();
    const adminDb = getAdminDb();
    if (!adminApp || !adminDb) {
      return NextResponse.json({ ok: true, sentCount: 0, skipped: "Admin SDK unconfigured" });
    }

    const body = await req.json();
    const recipientUids: string[] = Array.isArray(body?.recipientUids)
      ? body.recipientUids.filter((u: unknown): u is string => typeof u === "string" && u.length > 0)
      : [];
    const title = typeof body?.title === "string" ? body.title.trim() : "AERO Travel";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const link = typeof body?.link === "string" && body.link.startsWith("/") ? body.link : "/";
    const tag = typeof body?.tag === "string" ? body.tag : "aero-alert";

    if (recipientUids.length === 0 || !message) {
      return NextResponse.json({ ok: true, sentCount: 0 });
    }

    const uniqueRecipients = Array.from(new Set(recipientUids)).slice(0, 50);

    // Collect stored FCM tokens per user
    const tokenToUid = new Map<string, string>();
    await Promise.all(
      uniqueRecipients.map(async (uid) => {
        const snap = await adminDb
          .collection("users")
          .doc(uid)
          .collection("pushTokens")
          .doc("web")
          .get()
          .catch(() => null);
        if (!snap || !snap.exists) return;
        const data = snap.data() || {};
        if (Array.isArray(data.tokens)) {
          data.tokens.forEach((t) => {
            if (typeof t === "string" && t.length > 20) tokenToUid.set(t, uid);
          });
        }
        Object.entries(data).forEach(([k, v]) => {
          if (v === true && k.length > 20 && k !== "tokens") {
            tokenToUid.set(k, uid);
          }
        });
      })
    );

    const tokens = Array.from(tokenToUid.keys());
    if (tokens.length === 0) {
      return NextResponse.json({ ok: true, sentCount: 0 });
    }

    // Send data-only payload with high urgency so our SW displays once without double popups
    const messaging = getMessaging(adminApp);
    const response = await messaging.sendEachForMulticast({
      tokens,
      data: {
        title: title.slice(0, 100),
        body: message.slice(0, 220),
        link,
        tag,
      },
      webpush: {
        headers: {
          Urgency: "high",
          TTL: "86400",
        },
        fcmOptions: {
          link,
        },
      },
    });

    // Clean up invalid/expired tokens
    const invalidByUid = new Map<string, string[]>();
    response.responses.forEach((r, idx) => {
      if (!r.success) {
        const code = r.error?.code || "";
        if (
          code.includes("registration-token-not-registered") ||
          code.includes("invalid-registration-token")
        ) {
          const badToken = tokens[idx];
          const uid = tokenToUid.get(badToken);
          if (uid) {
            const arr = invalidByUid.get(uid) || [];
            arr.push(badToken);
            invalidByUid.set(uid, arr);
          }
        }
      }
    });

    await Promise.all(
      Array.from(invalidByUid.entries()).map(([uid, badTokens]) =>
        adminDb
          .collection("users")
          .doc(uid)
          .collection("pushTokens")
          .doc("web")
          .update({
            tokens: FieldValue.arrayRemove(...badTokens),
          })
          .catch(() => {})
      )
    );

    return NextResponse.json({
      ok: true,
      sentCount: response.successCount,
    });
  } catch (err) {
    console.error("Web push send error:", err);
    return NextResponse.json(
      { error: "Failed sending push notification." },
      { status: 500 }
    );
  }
}

