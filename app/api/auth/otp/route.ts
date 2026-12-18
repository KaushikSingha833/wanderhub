import { NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { getAdminDb, isAdminConfigured } from "../../../lib/firebaseAdmin";

const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

function hashOtp(email: string, otp: string): string {
  const secret =
    process.env.FIREBASE_PRIVATE_KEY ||
    process.env.EMAIL_APP_PASSWORD ||
    "aero-otp-salt";
  return crypto
    .createHmac("sha256", secret)
    .update(`${email}:${otp}`)
    .digest("hex");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export async function POST(req: Request) {
  try {
    if (!isAdminConfigured()) {
      return NextResponse.json(
        {
          fallbackToClient: true,
          error: "Server-side Firebase Admin is not configured yet.",
        },
        { status: 503 }
      );
    }

    const adminDb = getAdminDb();
    if (!adminDb) {
      return NextResponse.json(
        { fallbackToClient: true, error: "Firebase Admin unavailable." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const action = body?.action as "send" | "verify";
    const cleanEmail = String(body?.email || "").trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const attemptRef = adminDb.collection("login_attempts").doc(cleanEmail);
    const attemptSnap = await attemptRef.get();

    if (attemptSnap.exists) {
      const attemptData = attemptSnap.data();
      const lockedUntilMs =
        typeof attemptData?.lockedUntil?.toMillis === "function"
          ? attemptData.lockedUntil.toMillis()
          : attemptData?.lockedUntil instanceof Date
          ? attemptData.lockedUntil.getTime()
          : 0;
      if (lockedUntilMs > Date.now()) {
        const minutesLeft = Math.ceil((lockedUntilMs - Date.now()) / 60000);
        return NextResponse.json(
          {
            error: `Too many failed attempts. Try again in ${minutesLeft} minutes.`,
          },
          { status: 429 }
        );
      }
    }

    const otpRef = adminDb.collection("server_otps").doc(cleanEmail);

    if (action === "send") {
      const gmailUser = process.env.EMAIL_USER;
      const gmailAppPassword = process.env.EMAIL_APP_PASSWORD;

      if (!gmailUser || !gmailAppPassword) {
        return NextResponse.json(
          { error: "Email credentials are not configured on the server." },
          { status: 500 }
        );
      }

      const otp = crypto.randomInt(100000, 999999).toString();
      const otpHash = hashOtp(cleanEmail, otp);

      await otpRef.set({
        otpHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        mode: body?.mode === "register" ? "register" : "login",
        createdAt: new Date(),
      });

      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailAppPassword.replace(/\s+/g, ""),
        },
      });

      await transporter.sendMail({
        from: `"AERO Security" <${gmailUser}>`,
        to: cleanEmail,
        subject: `${otp} is your AERO verification code`,
        html: `
          <div style="font-family: sans-serif; max-width: 420px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 14px;">
            <h2 style="color: #18181b; margin-top: 0;">AERO Security</h2>
            <p style="color: #52525b; font-size: 14px; line-height: 1.5;">Use this 6-digit verification code to access your AERO workspace:</p>
            <div style="background-color: #f4f4f5; padding: 16px; border-radius: 10px; text-align: center; margin: 20px 0;">
              <span style="font-size: 26px; font-weight: 800; letter-spacing: 6px; color: #10b981;">${otp}</span>
            </div>
            <p style="color: #71717a; font-size: 12px;">Expires in 10 minutes. Never share this code with anyone.</p>
          </div>
        `,
      });

      return NextResponse.json({ success: true, serverVerified: true });
    }

    if (action === "verify") {
      const code = String(body?.code || "").trim();
      if (!/^\d{6}$/.test(code)) {
        return NextResponse.json(
          { error: "Please enter a valid 6-digit code." },
          { status: 400 }
        );
      }

      const otpSnap = await otpRef.get();
      if (!otpSnap.exists) {
        return NextResponse.json(
          { error: "Verification code expired or invalid." },
          { status: 400 }
        );
      }

      const data = otpSnap.data()!;
      const expiresMs =
        typeof data.expiresAt?.toMillis === "function"
          ? data.expiresAt.toMillis()
          : new Date(data.expiresAt).getTime();

      if (expiresMs < Date.now()) {
        await otpRef.delete().catch(() => {});
        return NextResponse.json(
          { error: "Code has expired. Please request a new one." },
          { status: 400 }
        );
      }

      const expectedHash = String(data.otpHash || "");
      const providedHash = hashOtp(cleanEmail, code);

      if (!timingSafeEqualHex(expectedHash, providedHash)) {
        const prevAttempts = attemptSnap.exists
          ? Number(attemptSnap.data()?.failedAttempts || 0)
          : 0;
        const nextAttempts = prevAttempts + 1;

        if (nextAttempts >= MAX_ATTEMPTS) {
          await attemptRef.set(
            {
              failedAttempts: nextAttempts,
              lockedUntil: new Date(Date.now() + LOCK_DURATION_MS),
            },
            { merge: true }
          );
          return NextResponse.json(
            {
              error: "Too many failed attempts. Account locked for 15 minutes.",
              locked: true,
            },
            { status: 429 }
          );
        }

        await attemptRef.set({ failedAttempts: nextAttempts }, { merge: true });
        return NextResponse.json(
          { error: "Incorrect verification code." },
          { status: 400 }
        );
      }

      await otpRef.delete().catch(() => {});
      await attemptRef.delete().catch(() => {});

      return NextResponse.json({ verified: true });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (error: unknown) {
    console.error("Server OTP error:", error);
    const msg = error instanceof Error ? error.message : "Authentication error.";
    return NextResponse.json(
      { fallbackToClient: true, error: msg },
      { status: 503 }
    );
  }
}

