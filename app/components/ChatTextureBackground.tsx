"use client";

import { useId } from "react";

/**
 * Renders a subtle, theme-aware architectural dot grid and minimalist travel
 * doodle pattern behind chat views in both light and dark themes.
 */
export default function ChatTextureBackground() {
  const rawId = useId().replace(/:/g, "");
  const patternId = `aero-chat-texture-${rawId}`;

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Subtle architectural dot matrix */}
      <div className="absolute inset-0 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] dark:bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:24px_24px] opacity-45 dark:opacity-55" />

      {/* Minimal travel motif wallpaper */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.075] dark:opacity-[0.07] text-zinc-800 dark:text-emerald-200"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={patternId}
            x="0"
            y="0"
            width="160"
            height="160"
            patternUnits="userSpaceOnUse"
          >
            {/* Dashed flight route curve */}
            <path
              d="M 12 96 Q 68 58 140 108"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeDasharray="4 5"
              strokeLinecap="round"
            />

            {/* Minimal paper plane / jet */}
            <g
              transform="translate(108, 22) rotate(-18)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 10 L20 2 L14 20 L10 12 Z" />
              <path d="M20 2 L10 12" />
            </g>

            {/* Compass rose */}
            <g
              transform="translate(22, 24)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="10" cy="10" r="8" />
              <path d="M10 4 L12 10 L10 16 L8 10 Z" />
            </g>

            {/* Map pin */}
            <g
              transform="translate(70, 62)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 2 C6.5 2 4 4.7 4 8 C4 12.2 10 18 10 18 C10 18 16 12.2 16 8 C16 4.7 13.5 2 10 2 Z" />
              <circle cx="10" cy="8" r="2.2" />
            </g>

            {/* Minimal globe */}
            <g
              transform="translate(24, 122)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <circle cx="10" cy="10" r="7.5" />
              <ellipse cx="10" cy="10" rx="3.4" ry="7.5" />
              <line x1="2.8" y1="10" x2="17.2" y2="10" />
            </g>

            {/* Travel tag / luggage */}
            <g
              transform="translate(116, 122)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="6" width="14" height="11" rx="2.5" />
              <path d="M7 6 V4 C7 3.2 7.7 2.5 8.5 2.5 H11.5 C12.3 2.5 13 3.2 13 4 V6" />
              <line x1="7" y1="9.5" x2="7" y2="13.5" />
              <line x1="13" y1="9.5" x2="13" y2="13.5" />
            </g>
          </pattern>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {/* Soft ambient corner glows */}
      <div className="absolute -top-24 -right-24 w-[460px] h-[460px] bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] rounded-full blur-[120px]" />
      <div className="absolute -bottom-28 -left-24 w-[420px] h-[420px] bg-sky-500/[0.05] dark:bg-sky-500/[0.06] rounded-full blur-[120px]" />
    </div>
  );
}

