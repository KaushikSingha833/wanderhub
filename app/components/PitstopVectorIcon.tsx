"use client";

import { PitstopCategory } from "../lib/adaptiveTypes";

/**
 * Custom duotone travel-style SVG vector illustrations (matching clean MakeMyTrip / Airbnb card aesthetics,
 * replacing raw OS emojis cleanly across light and dark themes).
 */
export default function PitstopVectorIcon({
  category,
  className = "h-10 w-10",
}: {
  category: PitstopCategory | "all";
  className?: string;
}) {
  const stroke = "currentColor";
  const accent = "#10b981";
  const sky = "#38bdf8";

  switch (category) {
    case "toilet":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="8" width="32" height="32" rx="10" fill={sky} fillOpacity="0.16" />
          <circle cx="17" cy="16" r="3" fill={sky} stroke={stroke} strokeWidth="2" />
          <path d="M13 23a4 4 0 0 1 8 0v6h-2v6h-4v-6h-2v-6Z" fill={sky} fillOpacity="0.35" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="31" cy="16" r="3" fill={accent} stroke={stroke} strokeWidth="2" />
          <path d="M27 23a4 4 0 0 1 8 0l1.5 6H25.5L27 23Z" fill={accent} fillOpacity="0.35" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M29 29v6M33 29v6" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "accessible_toilet":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="34" height="34" rx="11" fill={sky} fillOpacity="0.18" />
          <circle cx="24" cy="13" r="3" fill={sky} stroke={stroke} strokeWidth="2" />
          <path d="M22 19v9h9l3 7" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 23h7" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M27.5 34.5a7.5 7.5 0 1 1-9-11.2" stroke={sky} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "drinking_water":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8C24 8 13 21 13 29a11 11 0 0 0 22 0C35 21 24 8 24 8Z" fill={sky} fillOpacity="0.28" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18.5 29a5.5 5.5 0 0 0 5.5 5.5" stroke={sky} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "charging":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="13" y="10" width="22" height="28" rx="6" fill={accent} fillOpacity="0.18" stroke={stroke} strokeWidth="2.2" />
          <path d="M25 16l-5 8h6l-3 8 7-9h-6l1-7Z" fill={accent} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case "ev_charging":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="10" width="18" height="28" rx="4" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="2.2" />
          <path d="M19 17l-3.5 6h4l-2 6 5-6.5h-4l.5-5.5Z" fill={accent} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M28 18h4a4 4 0 0 1 4 4v11a3 3 0 0 1-6 0v-4" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="36" cy="14" r="2.5" fill={sky} stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case "fuel":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="10" width="19" height="28" rx="4" fill={sky} fillOpacity="0.18" stroke={stroke} strokeWidth="2.2" />
          <rect x="14" y="14" width="11" height="8" rx="2" fill={sky} fillOpacity="0.45" stroke={stroke} strokeWidth="1.8" />
          <path d="M29 19l5 3v12a3 3 0 0 0 6 0V20l-4-4" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 38h23" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "atm":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="14" width="34" height="22" rx="5" fill={accent} fillOpacity="0.18" stroke={stroke} strokeWidth="2.2" />
          <path d="M7 21h34" stroke={stroke} strokeWidth="2.2" />
          <circle cx="24" cy="28.5" r="4" fill={accent} fillOpacity="0.45" stroke={stroke} strokeWidth="1.8" />
          <path d="M13 29h4M31 29h4" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "pharmacy":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="10" width="28" height="28" rx="8" fill={sky} fillOpacity="0.2" stroke={stroke} strokeWidth="2.2" />
          <path d="M24 16v16M16 24h16" stroke={accent} strokeWidth="4.2" strokeLinecap="round" />
          <path d="M24 16v16M16 24h16" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "hospital":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8l14 6v10c0 9.5-6 15.5-14 18-8-2.5-14-8.5-14-18V14l14-6Z" fill="#ef4444" fillOpacity="0.16" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 17v12M18 23h12" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "luggage_storage":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="16" width="26" height="22" rx="5" fill={sky} fillOpacity="0.22" stroke={stroke} strokeWidth="2.2" />
          <path d="M18 16v-4a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4" stroke={stroke} strokeWidth="2.2" />
          <path d="M19 16v22M29 16v22" stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case "baby_changing":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill={sky} fillOpacity="0.18" stroke={stroke} strokeWidth="2.2" />
          <circle cx="24" cy="18" r="3" fill={sky} stroke={stroke} strokeWidth="1.8" />
          <path d="M17 28c2.5-3 11.5-3 14 0" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "rest_area":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="20" width="28" height="10" rx="4" fill={accent} fillOpacity="0.22" stroke={stroke} strokeWidth="2.2" />
          <path d="M14 20v-4a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v4M14 30v7M34 30v7" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "vehicle_repair":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill={sky} fillOpacity="0.15" />
          <path d="M30 14a7 7 0 0 0-8.5 8.5L13 31a2.5 2.5 0 0 0 3.5 3.5l8.5-8.5A7 7 0 0 0 33.5 17.5l-4 4-3-3 3.5-4.5Z" fill={sky} fillOpacity="0.35" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case "parking":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="9" width="30" height="30" rx="8" fill={sky} fillOpacity="0.2" stroke={stroke} strokeWidth="2.2" />
          <path d="M19 32V16h7a5 5 0 0 1 0 10h-7" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "wifi":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill={accent} fillOpacity="0.14" />
          <path d="M10 19a20 20 0 0 1 28 0M15 25a13 13 0 0 1 18 0M20 31a6 6 0 0 1 8 0" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="24" cy="36" r="2.5" fill={accent} stroke={stroke} strokeWidth="1.6" />
        </svg>
      );
    case "convenience":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 18h26l-2.5 18H13.5L11 18Z" fill={accent} fillOpacity="0.2" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 18v-4a6 6 0 0 1 12 0v4" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill={sky} fillOpacity="0.2" stroke={stroke} strokeWidth="2.2" />
          <path d="M29 19l-4 10-10 4 4-10 10-4Z" fill={accent} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
  }
}

