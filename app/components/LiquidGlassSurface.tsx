"use client";

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
const getServerSupportsSvg = () => false;
let cachedSvgBackdropSupport: boolean | null = null;

function getClientSupportsSvgBackdrop(): boolean {
  if (cachedSvgBackdropSupport !== null) return cachedSvgBackdropSupport;
  const agent = navigator.userAgent;
  const isWebKit = /AppleWebKit/.test(agent) && !/Chrome|Chromium|Edg\//.test(agent);
  if (!isWebKit && !/Firefox\//.test(agent)) {
    const probe = document.createElement("div");
    probe.style.backdropFilter = "url(#glass-probe)";
    cachedSvgBackdropSupport = probe.style.backdropFilter !== "";
  } else {
    cachedSvgBackdropSupport = false;
  }
  return cachedSvgBackdropSupport;
}

export interface LiquidGlassSurfaceProps {
  /** Corner radius in pixels for the refractive lens border */
  borderRadius?: number;
  /** Fraction of the shorter edge used for curved bezel refraction (0.04 - 0.14) */
  borderWidth?: number;
  /** Central neutral luminance bias (0 - 100) */
  brightness?: number;
  /** Opacity of the calm inner core mask (0 - 1) */
  opacity?: number;
  /** Gaussian softness (px) along the inner refraction transition */
  blur?: number;
  /** Chromatic dispersion strength along R/G/B channels */
  distortionScale?: number;
  /** Final blur smoothing inside SVG filter (px) */
  displace?: number;
  /** Backdrop color saturation multiplier */
  saturation?: number;
  redOffset?: number;
  greenOffset?: number;
  blueOffset?: number;
  /** Surface color theme: "auto" adapts to light/dark mode; "dark" stays dark glass over dark hero media */
  tone?: "auto" | "dark";
  className?: string;
  children?: React.ReactNode;
}

/**
 * Mobile-optimized Liquid Glass container combining Chromium SVG bezel
 * displacement + RGB chromatic aberration with multi-layer frosted rim sheen
 * fallback for WebKit/Safari and Firefox.
 */
export default function LiquidGlassSurface({
  borderRadius = 28,
  borderWidth = 0.08,
  brightness = 52,
  opacity = 0.92,
  blur = 10,
  distortionScale = -140,
  displace = 0.55,
  saturation = 1.35,
  redOffset = 0,
  greenOffset = 8,
  blueOffset = 18,
  tone = "auto",
  className = "",
  children,
}: LiquidGlassSurfaceProps) {
  const uniqueId = useId().replace(/:/g, "-");
  const filterId = `aero-liquid-glass-${uniqueId}`;
  const redGradId = `aero-lg-red-${uniqueId}`;
  const blueGradId = `aero-lg-blue-${uniqueId}`;
  const softId = `aero-lg-soft-${uniqueId}`;

  const containerRef = useRef<HTMLDivElement>(null);
  const feImageRef = useRef<SVGFEImageElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 360, h: 68 });
  const supportsSvgBackdrop = useSyncExternalStore(
    emptySubscribe,
    getClientSupportsSvgBackdrop,
    getServerSupportsSvg
  );

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.round(prev.w) === Math.round(rect.width) &&
          Math.round(prev.h) === Math.round(rect.height)
            ? prev
            : { w: Math.round(rect.width), h: Math.round(rect.height) }
        );
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!feImageRef.current) return;
    const { w, h } = size;
    const edgeSize = Math.min(w, h) * (borderWidth * 0.5);
    const svg = `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="${redGradId}" x1="100%" y1="0%" x2="0%" y2="0%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="red"/>
          </linearGradient>
          <linearGradient id="${blueGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0000"/>
            <stop offset="100%" stop-color="blue"/>
          </linearGradient>
          <filter id="${softId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB">
            <feGaussianBlur stdDeviation="${blur}" />
          </filter>
        </defs>
        <rect x="0" y="0" width="${w}" height="${h}" fill="black" />
        <rect x="0" y="0" width="${w}" height="${h}" rx="${borderRadius}" fill="url(#${redGradId})" />
        <rect x="0" y="0" width="${w}" height="${h}" rx="${borderRadius}" fill="url(#${blueGradId})" style="mix-blend-mode: difference" />
        <rect x="${edgeSize}" y="${edgeSize}" width="${Math.max(1, w - edgeSize * 2)}" height="${Math.max(1, h - edgeSize * 2)}" rx="${borderRadius}" fill="hsl(0 0% ${brightness}% / ${opacity})" filter="url(#${softId})" />
      </svg>
    `;
    feImageRef.current.setAttribute(
      "href",
      `data:image/svg+xml,${encodeURIComponent(svg)}`
    );
  }, [size, borderWidth, borderRadius, brightness, opacity, blur, redGradId, blueGradId, softId]);

  const backdropStyle: React.CSSProperties = supportsSvgBackdrop
    ? {
        backdropFilter: `url(#${filterId}) saturate(${saturation})`,
        WebkitBackdropFilter: `blur(16px) saturate(${saturation})`,
      }
    : {
        backdropFilter: `blur(20px) saturate(${Math.max(1.4, saturation)}) brightness(1.04)`,
        WebkitBackdropFilter: `blur(20px) saturate(${Math.max(1.4, saturation)}) brightness(1.04)`,
      };

  const surfaceToneClasses =
    tone === "dark"
      ? "bg-[#070B12]/72 shadow-[0_14px_38px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(255,255,255,0.04)]"
      : "bg-white/65 dark:bg-[#090C11]/72 shadow-[0_10px_32px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.75),inset_0_-1px_0_rgba(255,255,255,0.18)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(255,255,255,0.04)]";

  const sheenClasses =
    tone === "dark"
      ? "bg-[linear-gradient(160deg,rgba(255,255,255,0.07)_0%,transparent_48%,rgba(16,185,129,0.05)_100%)]"
      : "bg-[linear-gradient(160deg,rgba(255,255,255,0.28)_0%,transparent_48%,rgba(16,185,129,0.05)_100%)] dark:bg-[linear-gradient(160deg,rgba(255,255,255,0.07)_0%,transparent_48%,rgba(16,185,129,0.05)_100%)]";

  const rimClasses =
    tone === "dark"
      ? "bg-[linear-gradient(155deg,rgba(255,255,255,0.24),rgba(255,255,255,0.05)_48%,rgba(255,255,255,0.03)_70%,rgba(52,211,153,0.28))]"
      : "bg-[linear-gradient(155deg,rgba(255,255,255,0.75),rgba(255,255,255,0.18)_48%,rgba(255,255,255,0.1)_70%,rgba(16,185,129,0.32))] dark:bg-[linear-gradient(155deg,rgba(255,255,255,0.24),rgba(255,255,255,0.05)_48%,rgba(255,255,255,0.03)_70%,rgba(52,211,153,0.28))]";

  return (
    <div
      ref={containerRef}
      style={{
        borderRadius: `${borderRadius}px`,
        ...backdropStyle,
      }}
      className={`relative overflow-hidden ${surfaceToneClasses} ${className}`}
    >
      {/* Hidden SVG Chromatic Displacement Filter */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-0"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter
            id={filterId}
            colorInterpolationFilters="sRGB"
            x="0%"
            y="0%"
            width="100%"
            height="100%"
          >
            <feImage
              ref={feImageRef}
              x="0"
              y="0"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="map"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={distortionScale + redOffset}
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispRed"
            />
            <feColorMatrix
              in="dispRed"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="red"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={distortionScale + greenOffset}
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispGreen"
            />
            <feColorMatrix
              in="dispGreen"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="green"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={distortionScale + blueOffset}
              xChannelSelector="R"
              yChannelSelector="G"
              result="dispBlue"
            />
            <feColorMatrix
              in="dispBlue"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blue"
            />
            <feBlend in="red" in2="green" mode="screen" result="rg" />
            <feBlend in="rg" in2="blue" mode="screen" result="output" />
            <feGaussianBlur in="output" stdDeviation={displace} />
          </filter>
        </defs>
      </svg>

      {/* Specular Diagonal Liquid Sheen */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[inherit] ${sheenClasses}`}
      />

      {/* Specular Curved Rim Highlight */}
      <span
        aria-hidden="true"
        style={{
          WebkitMask:
            "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          maskComposite: "exclude",
        }}
        className={`pointer-events-none absolute inset-0 rounded-[inherit] p-[1.25px] ${rimClasses}`}
      />

      {children ? <div className="relative z-10 w-full">{children}</div> : null}
    </div>
  );
}
