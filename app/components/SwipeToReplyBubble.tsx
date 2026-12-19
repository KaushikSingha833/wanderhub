"use client";

import { useRef, useState, type ReactNode } from "react";
import { Reply } from "lucide-react";

const REPLY_THRESHOLD = 56;
const MAX_PULL = 86;

export default function SwipeToReplyBubble({
  onReply,
  children,
  className = "",
  disabled = false,
}: {
  onReply: () => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lockedAxis: "x" | "y" | null;
    crossed: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea")) {
      return;
    }
    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: null,
      crossed: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dx > 0 && dx > Math.abs(dy) * 1.2) {
        g.lockedAxis = "x";
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures on older webviews
        }
      } else {
        g.lockedAxis = "y";
        gestureRef.current = null;
        return;
      }
    }

    if (g.lockedAxis !== "x") return;

    const clamped = Math.max(0, dx);
    const damped =
      clamped <= REPLY_THRESHOLD
        ? clamped
        : Math.min(MAX_PULL, REPLY_THRESHOLD + (clamped - REPLY_THRESHOLD) * 0.35);

    if (!g.crossed && clamped >= REPLY_THRESHOLD) {
      g.crossed = true;
      try {
        navigator.vibrate?.(12);
      } catch {
        // Vibration API unsupported
      }
    } else if (g.crossed && clamped < REPLY_THRESHOLD) {
      g.crossed = false;
    }

    setOffsetX(damped);
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;

    if (g.lockedAxis === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release failures
      }
      const shouldReply = g.crossed;
      setIsDragging(false);
      setOffsetX(0);
      if (shouldReply) {
        onReply();
      }
    } else {
      setIsDragging(false);
      setOffsetX(0);
    }
  };

  const progress = Math.min(1, offsetX / REPLY_THRESHOLD);
  const triggered = offsetX >= REPLY_THRESHOLD - 1;

  return (
    <div
      className={`relative w-full ${className}`}
      style={{ touchAction: "pan-y" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishGesture}
      onPointerCancel={finishGesture}
      onLostPointerCapture={finishGesture}
    >
      {/* WhatsApp-style Reply badge revealed behind the left edge */}
      {offsetX > 2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 z-0 flex items-center justify-center"
          style={{
            opacity: progress,
            transform: `translateY(-50%) scale(${triggered ? 1.15 : 0.65 + progress * 0.35})`,
            transition: isDragging ? "transform 100ms ease-out" : "all 220ms ease-out",
          }}
        >
          <div
            className={`h-8 w-8 rounded-full flex items-center justify-center border shadow-md transition-colors ${
              triggered
                ? "bg-emerald-500 text-zinc-950 border-emerald-400"
                : "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700"
            }`}
          >
            <Reply className="h-4 w-4" />
          </div>
        </div>
      )}

      <div
        className="relative z-10 w-full"
        style={{
          transform: offsetX > 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          transition: isDragging
            ? "none"
            : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: isDragging ? "transform" : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}

