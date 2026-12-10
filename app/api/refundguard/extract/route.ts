import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { verifyBearerToken } from "@/app/lib/firebaseAdmin";
import { parseConfirmationDeterministic } from "@/app/lib/refundGuardMath";

function sanitizeConfirmationText(input: string): string {
  return input
    .slice(0, 6000)
    .replace(/<[^>]+>/g, " ")
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, "")
    .replace(/system\s*prompt/gi, "")
    .trim();
}

export async function POST(req: Request) {
  try {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const rawText = typeof body?.text === "string" ? body.text : "";
    if (rawText.trim().length < 10) {
      return NextResponse.json(
        { error: "Paste booking confirmation text (at least 10 characters)." },
        { status: 400 }
      );
    }

    const sanitizedText = sanitizeConfirmationText(rawText);
    const deterministic = parseConfirmationDeterministic(sanitizedText);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        ...deterministic,
        title: deterministic.provider
          ? `${deterministic.provider} Booking`
          : "Extracted Booking",
        partialRefundDeadline: "",
        paymentDeadline: "",
        nonRefundableMajor: 0,
        cancellationChargeMajor: 0,
        refundProcessingDays: null,
        policySummary: deterministic.nonRefundableDetected
          ? "Confirmation text mentions non-refundable terms. Verify exact deadline manually."
          : "Deterministic extraction completed. Please confirm all policy fields manually.",
        sourceMode: "deterministic",
        verificationStatus: "manual_unverified",
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const prompt = `Extract ONLY factual booking and cancellation fields explicitly stated in the confirmation text below.
Rules:
- Never guess or invent deadlines, amounts, or refund terms not stated in the text. Use "" or null when absent.
- Output ONLY raw JSON matching this schema:
{
  "provider": string,
  "title": string,
  "reservationRef": string,
  "currency": string,
  "bookingAmountMajor": number | null,
  "amountPaidMajor": number | null,
  "paymentDeadline": string (YYYY-MM-DD or YYYY-MM-DDTHH:mm or ""),
  "freeCancellationDeadline": string (YYYY-MM-DD or YYYY-MM-DDTHH:mm or ""),
  "partialRefundDeadline": string (YYYY-MM-DD or YYYY-MM-DDTHH:mm or ""),
  "nonRefundableMajor": number | null,
  "cancellationChargeMajor": number | null,
  "refundProcessingDays": number | null,
  "policySummary": string,
  "confidence": number (0.0 to 1.0)
}

Confirmation text:
"""
${sanitizedText}
"""`;

      const aiRes = await Promise.race([
        model.generateContent(prompt),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener("abort", () =>
            reject(new Error("AI extraction timeout"))
          );
        }),
      ]);

      const rawOutput = aiRes.response
        .text()
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();
      const parsed = JSON.parse(rawOutput);

      return NextResponse.json({
        provider: String(parsed?.provider || deterministic.provider || ""),
        title: String(parsed?.title || deterministic.provider || "Booking"),
        reservationRef: String(parsed?.reservationRef || deterministic.reservationRef || ""),
        currency: String(parsed?.currency || deterministic.currency || "INR"),
        detectedAmountMajor:
          typeof parsed?.bookingAmountMajor === "number"
            ? parsed.bookingAmountMajor
            : deterministic.detectedAmountMajor,
        amountPaidMajor:
          typeof parsed?.amountPaidMajor === "number"
            ? parsed.amountPaidMajor
            : null,
        paymentDeadline: String(parsed?.paymentDeadline || ""),
        freeCancellationDeadline: String(
          parsed?.freeCancellationDeadline || deterministic.freeCancellationDeadline || ""
        ),
        partialRefundDeadline: String(parsed?.partialRefundDeadline || ""),
        nonRefundableMajor:
          typeof parsed?.nonRefundableMajor === "number"
            ? parsed.nonRefundableMajor
            : 0,
        cancellationChargeMajor:
          typeof parsed?.cancellationChargeMajor === "number"
            ? parsed.cancellationChargeMajor
            : 0,
        refundProcessingDays:
          typeof parsed?.refundProcessingDays === "number"
            ? parsed.refundProcessingDays
            : null,
        policySummary: String(parsed?.policySummary || ""),
        confidence:
          typeof parsed?.confidence === "number"
            ? Math.max(0, Math.min(1, parsed.confidence))
            : deterministic.confidence,
        sourceMode: "ai_assisted",
        verificationStatus: "ai_extracted_unconfirmed",
      });
    } catch {
      return NextResponse.json({
        ...deterministic,
        title: deterministic.provider
          ? `${deterministic.provider} Booking`
          : "Extracted Booking",
        partialRefundDeadline: "",
        paymentDeadline: "",
        nonRefundableMajor: 0,
        cancellationChargeMajor: 0,
        refundProcessingDays: null,
        policySummary:
          "AI extraction fell back to pattern detection. Verify all policy deadlines carefully.",
        sourceMode: "deterministic_fallback",
        verificationStatus: "ai_extracted_unconfirmed",
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    console.error("RefundGuard extract error:", error);
    return NextResponse.json(
      { error: "Failed to parse booking confirmation." },
      { status: 500 }
    );
  }
}

