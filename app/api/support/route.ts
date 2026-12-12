import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const category = typeof body?.category === "string" ? body.category.trim() : "General Support";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address so we can reply to you." },
        { status: 400 }
      );
    }

    if (!subject || subject.length < 3) {
      return NextResponse.json(
        { error: "Please include a short subject for your report." },
        { status: 400 }
      );
    }

    if (!message || message.length < 10) {
      return NextResponse.json(
        { error: "Please describe the problem in at least a few words." },
        { status: 400 }
      );
    }

    const gmailUser = process.env.EMAIL_USER;
    const gmailAppPassword = process.env.EMAIL_APP_PASSWORD;
    const officialEmail = process.env.WANDERHUB_SUPPORT_EMAIL || gmailUser;

    if (!gmailUser || !gmailAppPassword || !officialEmail) {
      return NextResponse.json(
        { error: "Support email service is not configured right now." },
        { status: 500 }
      );
    }

    const ticketId = `WH-${Date.now().toString(36).toUpperCase()}`;

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ""),
      },
    });

    const safeName = escapeHtml(name || email.split("@")[0] || "Traveler");
    const safeEmail = escapeHtml(email);
    const safeCategory = escapeHtml(category);
    const safeSubject = escapeHtml(subject.slice(0, 140));
    const safeMessage = escapeHtml(message.slice(0, 4000)).replace(/\n/g, "<br />");
    const safeUid = escapeHtml(uid || "Guest");

    await transporter.sendMail({
      from: `"WanderHub AERO Support" <${gmailUser}>`,
      to: officialEmail,
      replyTo: email,
      subject: `[${ticketId}] [${category}] ${subject.slice(0, 100)}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; padding: 28px 16px;">
          <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e4e4e7;">
            <div style="background-color: #09090b; padding: 24px 28px;">
              <p style="margin: 0; font-size: 11px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #10b981;">WANDERHUB / AERO • USER REPORT</p>
              <h1 style="margin: 8px 0 0; font-size: 20px; font-weight: 800; color: #ffffff;">${safeSubject}</h1>
            </div>

            <div style="padding: 28px;">
              <div style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 14px; padding: 16px; margin-bottom: 22px; font-size: 13px; color: #3f3f46; line-height: 1.7;">
                <div><strong>Ticket ID:</strong> ${ticketId}</div>
                <div><strong>Category:</strong> ${safeCategory}</div>
                <div><strong>From:</strong> ${safeName} (&lt;${safeEmail}&gt;)</div>
                <div><strong>Account UID:</strong> ${safeUid}</div>
              </div>

              <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #71717a;">Message Details</p>
              <div style="font-size: 14px; color: #18181b; line-height: 1.65; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 14px; padding: 16px;">
                ${safeMessage}
              </div>

              <p style="margin: 22px 0 0; font-size: 12px; color: #71717a;">
                Reply directly to this email to respond to ${safeName}.
              </p>
            </div>
          </div>
        </div>
      `,
    });

    return NextResponse.json({
      success: true,
      ticketId,
    });
  } catch (err) {
    console.error("Support email error:", err);
    return NextResponse.json(
      { error: "Unable to send your report right now. Please try again shortly." },
      { status: 500 }
    );
  }
}

