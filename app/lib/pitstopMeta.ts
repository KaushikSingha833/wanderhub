import { PitstopCategory } from "./adaptiveTypes";

export interface PitstopCategoryMeta {
  id: PitstopCategory;
  label: string;
  shortLabel: string;
  colorHex: string;
  svgPath: string;
}

export const PITSTOP_CATEGORY_META: Record<PitstopCategory, PitstopCategoryMeta> = {
  toilet: {
    id: "toilet",
    label: "Public Toilets",
    shortLabel: "Toilets",
    colorHex: "#0ea5e9",
    svgPath: `<path d="M9 6h6M9 10v8M15 10v8M12 10v4" stroke="white" stroke-width="2.2" stroke-linecap="round"/>`,
  },
  accessible_toilet: {
    id: "accessible_toilet",
    label: "Accessible Restrooms",
    shortLabel: "Accessible",
    colorHex: "#2563eb",
    svgPath: `<circle cx="12" cy="6.5" r="1.8" fill="white"/><path d="M11 10v5h4.5l1.5 3.5M14.5 18a4 4 0 1 1-5-5.8" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  },
  drinking_water: {
    id: "drinking_water",
    label: "Drinking Water",
    shortLabel: "Water",
    colorHex: "#06b6d4",
    svgPath: `<path d="M12 4.5C12 4.5 7 10.5 7 14a5 5 0 0 0 10 0c0-3.5-5-9.5-5-9.5Z" fill="white"/>`,
  },
  charging: {
    id: "charging",
    label: "Phone Charging",
    shortLabel: "Charging",
    colorHex: "#d97706",
    svgPath: `<path d="M13 4l-6 8h5l-1 8 6-8h-5l1-8Z" fill="white"/>`,
  },
  ev_charging: {
    id: "ev_charging",
    label: "EV Charging",
    shortLabel: "EV Charge",
    colorHex: "#16a34a",
    svgPath: `<path d="M13 4l-6 8h5l-1 8 6-8h-5l1-8Z" fill="white"/>`,
  },
  fuel: {
    id: "fuel",
    label: "Fuel Stations",
    shortLabel: "Fuel",
    colorHex: "#ea580c",
    svgPath: `<rect x="6" y="5" width="9" height="14" rx="1.5" stroke="white" stroke-width="2" fill="none"/><path d="M15 9l3 2v6a1.5 1.5 0 0 1-3 0" stroke="white" stroke-width="2" fill="none"/>`,
  },
  atm: {
    id: "atm",
    label: "ATMs & Cash",
    shortLabel: "ATM",
    colorHex: "#10b981",
    svgPath: `<rect x="4" y="7" width="16" height="10" rx="2" stroke="white" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.2" fill="white"/>`,
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacies",
    shortLabel: "Pharmacy",
    colorHex: "#db2777",
    svgPath: `<path d="M12 6v12M6 12h12" stroke="white" stroke-width="3" stroke-linecap="round"/>`,
  },
  hospital: {
    id: "hospital",
    label: "Hospitals & Clinics",
    shortLabel: "Medical",
    colorHex: "#dc2626",
    svgPath: `<path d="M12 6v12M6 12h12" stroke="white" stroke-width="3" stroke-linecap="round"/>`,
  },
  luggage_storage: {
    id: "luggage_storage",
    label: "Luggage Drop",
    shortLabel: "Luggage",
    colorHex: "#7c3aed",
    svgPath: `<rect x="6" y="8" width="12" height="11" rx="2" stroke="white" stroke-width="2" fill="none"/><path d="M9.5 8V6a2.5 2.5 0 0 1 5 0v2" stroke="white" stroke-width="2" fill="none"/>`,
  },
  baby_changing: {
    id: "baby_changing",
    label: "Baby Care",
    shortLabel: "Baby Care",
    colorHex: "#ec4899",
    svgPath: `<circle cx="12" cy="9" r="3" fill="white"/><path d="M7.5 18a4.5 4.5 0 0 1 9 0" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  },
  rest_area: {
    id: "rest_area",
    label: "Rest Lounges",
    shortLabel: "Rest Stop",
    colorHex: "#0d9488",
    svgPath: `<rect x="5" y="10" width="14" height="5" rx="2" fill="white"/><path d="M7 15v4M17 15v4" stroke="white" stroke-width="2" stroke-linecap="round"/>`,
  },
  vehicle_repair: {
    id: "vehicle_repair",
    label: "Vehicle Repair",
    shortLabel: "Repair",
    colorHex: "#475569",
    svgPath: `<path d="M14.5 6.5a4 4 0 0 0-5 5l-4 4a1.5 1.5 0 0 0 2 2l4-4a4 4 0 0 0 5-5l-2.2 2.2-1.8-1.8 2-2.4Z" fill="white"/>`,
  },
  parking: {
    id: "parking",
    label: "Parking",
    shortLabel: "Parking",
    colorHex: "#2563eb",
    svgPath: `<path d="M9 17V7h4.5a3 3 0 0 1 0 6H9" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  },
  wifi: {
    id: "wifi",
    label: "Public Wi-Fi",
    shortLabel: "Wi-Fi",
    colorHex: "#4f46e5",
    svgPath: `<path d="M5 10a10 10 0 0 1 14 0M8 13.5a6 6 0 0 1 8 0" stroke="white" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="12" cy="17.5" r="1.4" fill="white"/>`,
  },
  convenience: {
    id: "convenience",
    label: "Convenience Stores",
    shortLabel: "Store",
    colorHex: "#65a30d",
    svgPath: `<path d="M6 9h12l-1.5 9h-9L6 9Z" stroke="white" stroke-width="2" fill="none"/><path d="M9.5 9V7a2.5 2.5 0 0 1 5 0v2" stroke="white" stroke-width="2" fill="none"/>`,
  },
};

export const PITSTOP_CATEGORIES_LIST = Object.values(PITSTOP_CATEGORY_META);

export function buildOverpassFilter(
  category: PitstopCategory | "all",
  radiusMeters: number,
  lat: number,
  lng: number
): string {
  const around = `(around:${radiusMeters},${lat},${lng})`;
  switch (category) {
    case "toilet":
      return `nwr["amenity"="toilets"]${around};`;
    case "accessible_toilet":
      return `nwr["amenity"="toilets"]["wheelchair"="yes"]${around};`;
    case "drinking_water":
      return `nwr["amenity"="drinking_water"]${around};`;
    case "charging":
    case "ev_charging":
      return `nwr["amenity"="charging_station"]${around};`;
    case "fuel":
      return `nwr["amenity"="fuel"]${around};`;
    case "atm":
      return `nwr["amenity"~"atm|bank"]${around};`;
    case "pharmacy":
      return `nwr["amenity"="pharmacy"]${around};`;
    case "hospital":
      return `nwr["amenity"~"hospital|clinic|doctors"]${around};`;
    case "luggage_storage":
      return `nwr["amenity"="luggage_locker"]${around};nwr["luggage_storage"="yes"]${around};`;
    case "baby_changing":
      return `nwr["changing_table"="yes"]${around};`;
    case "rest_area":
      return `nwr["amenity"="bench"]${around};nwr["highway"="rest_area"]${around};`;
    case "vehicle_repair":
      return `nwr["shop"="car_repair"]${around};nwr["amenity"="car_repair"]${around};`;
    case "parking":
      return `nwr["amenity"="parking"]${around};`;
    case "wifi":
      return `nwr["internet_access"~"wlan|yes"]${around};`;
    case "convenience":
      return `nwr["shop"~"convenience|supermarket"]${around};`;
    default:
      return `nwr["amenity"~"toilets|drinking_water|charging_station|fuel|atm|pharmacy|hospital|clinic|parking|bench"]${around};nwr["shop"~"convenience|car_repair"]${around};`;
  }
}

export function mapOsmTagsToCategory(tags: Record<string, string>): PitstopCategory {
  const amenity = tags.amenity || "";
  if (amenity === "toilets") {
    return tags.wheelchair === "yes" ? "accessible_toilet" : "toilet";
  }
  if (amenity === "drinking_water") return "drinking_water";
  if (amenity === "charging_station") return "ev_charging";
  if (amenity === "fuel") return "fuel";
  if (amenity === "atm" || amenity === "bank") return "atm";
  if (amenity === "pharmacy") return "pharmacy";
  if (amenity === "hospital" || amenity === "clinic" || amenity === "doctors")
    return "hospital";
  if (amenity === "luggage_locker" || tags.luggage_storage === "yes")
    return "luggage_storage";
  if (tags.changing_table === "yes") return "baby_changing";
  if (amenity === "car_repair" || tags.shop === "car_repair")
    return "vehicle_repair";
  if (amenity === "parking") return "parking";
  if (tags.internet_access === "wlan" || tags.internet_access === "yes")
    return "wifi";
  if (tags.shop === "convenience" || tags.shop === "supermarket")
    return "convenience";
  return "rest_area";
}
