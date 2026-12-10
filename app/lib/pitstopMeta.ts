import { PitstopCategory } from "./adaptiveTypes";

export interface PitstopCategoryMeta {
  id: PitstopCategory;
  label: string;
  shortLabel: string;
  symbol: string;
  colorHex: string;
}

export const PITSTOP_CATEGORY_META: Record<PitstopCategory, PitstopCategoryMeta> = {
  toilet: {
    id: "toilet",
    label: "Public Toilets",
    shortLabel: "Toilet",
    symbol: "🚻",
    colorHex: "#0ea5e9",
  },
  accessible_toilet: {
    id: "accessible_toilet",
    label: "Accessible Toilets",
    shortLabel: "Access WC",
    symbol: "♿",
    colorHex: "#2563eb",
  },
  drinking_water: {
    id: "drinking_water",
    label: "Drinking Water",
    shortLabel: "Water",
    symbol: "💧",
    colorHex: "#06b6d4",
  },
  charging: {
    id: "charging",
    label: "Charging Points",
    shortLabel: "Charging",
    symbol: "🔌",
    colorHex: "#eab308",
  },
  ev_charging: {
    id: "ev_charging",
    label: "EV Charging",
    shortLabel: "EV",
    symbol: "⚡",
    colorHex: "#22c55e",
  },
  fuel: {
    id: "fuel",
    label: "Fuel Stations",
    shortLabel: "Fuel",
    symbol: "⛽",
    colorHex: "#f97316",
  },
  atm: {
    id: "atm",
    label: "ATMs",
    shortLabel: "ATM",
    symbol: "🏧",
    colorHex: "#10b981",
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacies",
    shortLabel: "Pharmacy",
    symbol: "💊",
    colorHex: "#ec4899",
  },
  hospital: {
    id: "hospital",
    label: "Hospitals & Clinics",
    shortLabel: "Medical",
    symbol: "🏥",
    colorHex: "#ef4444",
  },
  luggage_storage: {
    id: "luggage_storage",
    label: "Luggage Storage",
    shortLabel: "Luggage",
    symbol: "🧳",
    colorHex: "#8b5cf6",
  },
  baby_changing: {
    id: "baby_changing",
    label: "Baby Changing",
    shortLabel: "Baby Care",
    symbol: "🍼",
    colorHex: "#f472b6",
  },
  rest_area: {
    id: "rest_area",
    label: "Rest Areas",
    shortLabel: "Rest Stop",
    symbol: "🪑",
    colorHex: "#14b8a6",
  },
  vehicle_repair: {
    id: "vehicle_repair",
    label: "Vehicle Repair",
    shortLabel: "Repair",
    symbol: "🔧",
    colorHex: "#64748b",
  },
  parking: {
    id: "parking",
    label: "Parking",
    shortLabel: "Parking",
    symbol: "🅿️",
    colorHex: "#3b82f6",
  },
  wifi: {
    id: "wifi",
    label: "Public Wi-Fi",
    shortLabel: "Wi-Fi",
    symbol: "📶",
    colorHex: "#6366f1",
  },
  convenience: {
    id: "convenience",
    label: "Convenience Stores",
    shortLabel: "Store",
    symbol: "🛒",
    colorHex: "#84cc16",
  },
};

export const PITSTOP_CATEGORIES_LIST = Object.values(PITSTOP_CATEGORY_META);

