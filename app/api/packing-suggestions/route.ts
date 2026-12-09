import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

interface PackingSuggestionItem {
  name: string;
  category: string;
  reason: string;
}

async function fetchWeatherSummary(queryText: string): Promise<string | null> {
  const weatherKey = process.env.WEATHER_API_KEY;
  if (!weatherKey || !queryText) return null;

  try {
    const cleanCity = queryText
      .replace(/\b(trip|tour|vacation|holiday|boys|girls|family|adventure|202\d)\b/gi, "")
      .trim();
    const target = cleanCity || queryText;

    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
        target
      )}&units=metric&appid=${weatherKey}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (String(data?.cod) !== "200" || !Array.isArray(data?.list)) return null;

    const temps = data.list
      .map((item: any) => item?.main?.temp)
      .filter((t: unknown): t is number => typeof t === "number");
    const conditions = Array.from(
      new Set(
        data.list
          .slice(0, 16)
          .map((item: any) => item?.weather?.[0]?.main)
          .filter((c: unknown): c is string => typeof c === "string")
      )
    );

    if (temps.length === 0) return null;
    const minT = Math.round(Math.min(...temps));
    const maxT = Math.round(Math.max(...temps));
    const cityName = data?.city?.name || target;
    return `${cityName}: ${minT}°C – ${maxT}°C (${conditions.join(", ") || "Clear"})`;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const { tripTitle, destination, startDate, endDate, existingItems = [] } =
      await req.json();

    const place = (destination || tripTitle || "Vacation Trip").trim();
    const weatherSummary = await fetchWeatherSummary(place);

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const existingListStr =
      Array.isArray(existingItems) && existingItems.length > 0
        ? existingItems.join(", ")
        : "None";

    const prompt = `
You are a practical travel packing assistant.
Trip: "${place}"
Dates: ${startDate || "Upcoming"} to ${endDate || "Upcoming"}
Live Weather Forecast: ${weatherSummary || "Not directly available — infer typical weather from destination name & travel dates."}
Already in user's bag (DO NOT repeat these): ${existingListStr}

Suggest 10 to 12 essential, specific packing items tailored to the destination, trip duration, and weather.
Respond ONLY with a valid JSON array of objects matching:
[
  {
    "name": "Short item name (e.g. Waterproof Rain Jacket)",
    "category": "Weather" | "Clothing" | "Tech" | "Essentials",
    "reason": "Brief 4-8 word reason (e.g. Light rain expected in forecast)"
  }
]
Do not wrap in markdown code fences or include any other text.
`;

    const result = await model.generateContent(prompt);
    const rawText = result.response.text();
    const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();

    let items: PackingSuggestionItem[] = [];
    const parsed = JSON.parse(cleanJson);
    if (Array.isArray(parsed)) {
      const existingLower = new Set(
        (existingItems as string[]).map((s) => s.toLowerCase().trim())
      );
      items = parsed
        .filter(
          (it) =>
            it &&
            typeof it.name === "string" &&
            !existingLower.has(it.name.toLowerCase().trim())
        )
        .slice(0, 12);
    }

    return NextResponse.json({
      weatherSummary:
        weatherSummary || "Tailored to your destination & travel dates",
      items,
    });
  } catch (error) {
    console.error("Packing Suggestions Error:", error);
    return NextResponse.json(
      { error: "Failed to generate packing suggestions. Please try again." },
      { status: 500 }
    );
  }
}

