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
    const {
      recipientEmail,
      recipientName,
      tripId,
      tripTitle,
      startDate,
      endDate,
      inviterName,
      inviteCode,
      originUrl,
    } = await req.json();

    if (!recipientEmail || !tripId || !tripTitle) {
      return NextResponse.json(
        { error: "Missing required invite parameters." },
        { status: 400 }
      );
    }

    const gmailUser = process.env.EMAIL_USER;
    const gmailAppPassword = process.env.EMAIL_APP_PASSWORD;

    if (!gmailUser || !gmailAppPassword) {
      return NextResponse.json(
        { error: "Email service is not configured." },
        { status: 500 }
      );
    }

    const baseUrl = (originUrl || "http://localhost:3000").replace(/\/$/, "");
    const acceptUrl = `${baseUrl}/invite?tripId=${encodeURIComponent(
      tripId
    )}&action=accept`;
    const declineUrl = `${baseUrl}/invite?tripId=${encodeURIComponent(
      tripId
    )}&action=decline`;

    const safeInviter = escapeHtml(inviterName || "A traveler");
    const safeTitle = escapeHtml(tripTitle);
    const safeRecipient = escapeHtml(
      recipientName || recipientEmail.split("@")[0] || "Traveler"
    );
    const safeStart = escapeHtml(startDate || "TBD");
    const safeEnd = escapeHtml(endDate || "TBD");
    const safeCode = escapeHtml(inviteCode || "");

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailAppPassword.replace(/\s+/g, ""),
      },
    });

    await transporter.sendMail({
      from: `"AERO Travel" <${gmailUser}>`,
      to: recipientEmail,
      subject: `${inviterName || "Someone"} invited you to join "${tripTitle}" on AERO`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f4f5; padding: 32px 16px;">
          <div style="max-width: 540px; margin: 0 auto; background-color: #ffffff; border-radius: 24px; overflow: hidden; border: 1px solid #e4e4e7; box-shadow: 0 10px 30px rgba(0,0,0,0.06);">
            <div style="background-color: #09090b; padding: 28px 32px; text-align: left;">
              <p style="margin: 0; font-size: 11px; font-weight: 800; letter-spacing: 3px; text-transform: uppercase; color: #10b981;">AERO • TRIP INVITATION</p>
              <h1 style="margin: 10px 0 0; font-size: 24px; font-weight: 900; color: #ffffff; letter-spacing: -0.5px;">You're invited to ${safeTitle}</h1>
            </div>

            <div style="padding: 32px;">
              <p style="margin: 0 0 16px; color: #3f3f46; font-size: 15px; line-height: 1.6;">
                Hi <strong>${safeRecipient}</strong>,
              </p>
              <p style="margin: 0 0 24px; color: #52525b; font-size: 15px; line-height: 1.6;">
                <strong>${safeInviter}</strong> invited you to collaborate on the trip <strong>${safeTitle}</strong>. You have full control — approve to join the trip crew, or decline if you can't make it.
              </p>

              <div style="background-color: #fafafa; border: 1px solid #e4e4e7; border-radius: 16px; padding: 18px 20px; margin-bottom: 28px;">
                <p style="margin: 0 0 6px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #71717a;">Trip Dates</p>
                <p style="margin: 0; font-size: 15px; font-weight: 700; color: #18181b;">${safeStart} &rarr; ${safeEnd}</p>
                ${
                  safeCode
                    ? `<p style="margin: 12px 0 0; font-size: 12px; color: #71717a;">Backup Invite Code: <strong style="color: #18181b; letter-spacing: 1px;">${safeCode}</strong></p>`
                    : ""
                }
              </div>

              <div style="text-align: center; margin: 28px 0;">
                <a href="${acceptUrl}" style="display: inline-block; background-color: #10b981; color: #09090b; text-decoration: none; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; padding: 14px 28px; border-radius: 9999px; margin: 6px;">
                  Approve &amp; Join
                </a>
                <a href="${declineUrl}" style="display: inline-block; background-color: #ffffff; color: #ef4444; text-decoration: none; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; padding: 13px 26px; border-radius: 9999px; border: 1px solid #fecaca; margin: 6px;">
                  Decline
                </a>
              </div>

              <p style="margin: 24px 0 0; font-size: 12px; color: #a1a1aa; text-align: center; line-height: 1.5;">
                You will not be added to this trip unless you approve the invitation.
              </p>
            </div>
          </div>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Send trip invite email error:", error);
    const message = error instanceof Error ? error.message : "Failed to send invite email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

