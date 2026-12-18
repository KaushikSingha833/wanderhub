import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize the SDK with your secret key
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const parseYmdUtc = (value: unknown): number | null => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const dt = new Date(utc);
  if (
    !Number.isFinite(utc) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
};

const formatYmdUtc = (utcMs: number): string => new Date(utcMs).toISOString().slice(0, 10);

export async function POST(req: Request) {
  try {
    // Read the user's prompt and planned trip dates from the frontend
    const { prompt, startDate, endDate } = await req.json();

    const startUtc = parseYmdUtc(startDate) ?? Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 1);
    const parsedEndUtc = parseYmdUtc(endDate);
    const rawDays =
      parsedEndUtc !== null && parsedEndUtc >= startUtc
        ? Math.round((parsedEndUtc - startUtc) / 86400000) + 1
        : 3;
    const dayCount = Math.max(1, Math.min(14, rawDays));
    const effectiveStart = formatYmdUtc(startUtc);
    const effectiveEnd = formatYmdUtc(startUtc + (dayCount - 1) * 86400000);

    // Use the fast Flash model
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // 🚨 THE SYSTEM PROMPT: This forces the AI to act like an API
    const systemPrompt = `
      You are an expert travel planner. The user wants to go to: "${prompt}".
      Generate a realistic ${dayCount}-day itinerary covering the exact trip dates from ${effectiveStart} through ${effectiveEnd}.
      Every activity's "date" MUST be a valid "YYYY-MM-DD" string between ${effectiveStart} and ${effectiveEnd} inclusive.
      
      You MUST respond ONLY with a raw, valid JSON array of objects. Do not use markdown blocks, and do not add any conversational text.
      Each object must perfectly match this TypeScript interface:
      {
        "title": "Name of the place or flight",
        "type": "flight" | "hotel" | "food" | "activity",
        "date": "YYYY-MM-DD",
        "time": "HH:MM AM/PM",
        "location": "Street address or City",
        "notes": "A short, fun description of what to do here"
      }
    `;

    // Ping the AI
    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();

    // Clean the response (just in case the AI added markdown formatting)
    const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    
    // Convert the text into a real JavaScript array and normalize dates into the user's trip window
    const rawItinerary = JSON.parse(cleanJson);
    const endUtc = startUtc + (dayCount - 1) * 86400000;
    const itinerary = Array.isArray(rawItinerary)
      ? rawItinerary.map((item: Record<string, unknown>, idx: number) => {
          const itemUtc = parseYmdUtc(item?.date);
          const safeUtc =
            itemUtc !== null && itemUtc >= startUtc && itemUtc <= endUtc
              ? itemUtc
              : startUtc + Math.min(dayCount - 1, Math.floor((idx * dayCount) / Math.max(1, rawItinerary.length))) * 86400000;
          return {
            ...item,
            date: formatYmdUtc(safeUtc),
          };
        })
      : [];

    // Send it back to your frontend
    return NextResponse.json({ activities: itinerary });

  } catch (error) {
    console.error("AI Generation Error:", error);
    return NextResponse.json(
      { error: 'Failed to generate itinerary. Please try again.' }, 
      { status: 500 }
    );
  }
}