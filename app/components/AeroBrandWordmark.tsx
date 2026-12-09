"use client";

export default function AeroBrandWordmark({
  className = "h-[18px] w-auto text-zinc-900 dark:text-white",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 218 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="AERO"
      className={className}
    >
      {/* A — rounded apex with sweeping aerodynamic swoosh crossbar */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M23.4 7.5C25.3 4.2 29.9 4.2 31.8 7.5L52 40H43C38.4 33.4 30.8 29.5 22.8 31.6C18.2 32.8 14.2 35.8 11.4 40H3.2L23.4 7.5ZM27.6 14.2L20.3 26.2C25.4 24.4 31.4 24.6 36.2 27.2L27.6 14.2Z"
        fill="currentColor"
      />

      {/* E — smooth C-bracket outer frame with floating center bar */}
      <path
        d="M71.5 5H105.5V12.2H72.2C68.2 12.2 66 14.5 66 18.6V25.8C66 29.9 68.2 32.2 72.2 32.2H105.5V39.4H71.5C62.2 39.4 57.5 34.7 57.5 25.8V18.6C57.5 9.7 62.2 5 71.5 5Z"
        fill="currentColor"
      />
      <rect x="72" y="18.7" width="27.5" height="7" rx="1.5" fill="currentColor" />

      {/* R — rounded outer shoulder & bold diagonal kick leg */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M112.5 5H143C152 5 157.5 9.3 157.5 16.4C157.5 21.9 154.1 25.6 148 27L158.6 39.4H147.8L138 27.6H121V39.4H112.5V5ZM121 12.1V20.8H142C146 20.8 148.4 19.2 148.4 16.4C148.4 13.7 146 12.1 142 12.1H121Z"
        fill="currentColor"
      />

      {/* O — wide horizontal squircle ring */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M189.2 4.6C204.6 4.6 214.2 11.4 214.2 22.2C214.2 33 204.6 39.8 189.2 39.8C173.8 39.8 164.2 33 164.2 22.2C164.2 11.4 173.8 4.6 189.2 4.6ZM189.2 12C178.8 12 173 15.8 173 22.2C173 28.6 178.8 32.4 189.2 32.4C199.6 32.4 205.4 28.6 205.4 22.2C205.4 15.8 199.6 12 189.2 12Z"
        fill="currentColor"
      />
    </svg>
  );
}
