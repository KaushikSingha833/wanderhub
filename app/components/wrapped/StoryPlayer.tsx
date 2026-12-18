"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Hotel,
  MapPinned,
  Pause,
  Play,
  UsersRound,
  X,
  Plane,
  ReceiptText,
  Image as Photo,
  Volume2,
  VolumeX,
} from "lucide-react";
import AeroBrandWordmark from "../AeroBrandWordmark";
import { type Story, type Chapter, describe, labels } from "./story";
import { paint, loadFonts } from "./paint";
import Postcard from "./Postcard";
import "./wrapped.css";

const icons = {
  intro: Plane,
  crew: UsersRound,
  route: MapPinned,
  stay: Hotel,
  spend: ReceiptText,
  poster: Photo,
};
const durations = { intro: 6200, crew: 6200, route: 8000, stay: 6200, spend: 8000, poster: 0 };
const pad = (n: number) => String(n).padStart(2, "0");

export function WrappedDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = modal.current!;
    const overflow = document.body.style.overflow;
    const focused = document.activeElement;
    if (!el.open) el.showModal();
    el.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      if (el.open) el.close();
      document.body.style.overflow = overflow;
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className="aw-dialog"
      aria-label="Trip Wrapped"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}

function PlayerCanvas({
  story,
  chapter,
  paused,
  reduced,
  advance,
}: {
  story: Story;
  chapter: Chapter;
  paused: boolean;
  reduced: boolean;
  advance: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d", { alpha: false });
    if (!ctx) return;
    const holder = el.closest<HTMLElement>(".aw-frame");
    let frame = 0,
      stopped = false,
      previous = 0;
    const duration = durations[chapter];
    holder?.style.setProperty("--aw-current", "0");
    function render() {
      paint(
        ctx!,
        story,
        chapter,
        reduced || (paused && elapsed.current < 100) ? 4 : elapsed.current / 1000,
      );
      holder?.style.setProperty(
        "--aw-current",
        String(duration > 0 ? Math.min(1, elapsed.current / duration) : 0),
      );
    }
    function tick(now: number) {
      if (document.hidden) {
        previous = 0;
      } else if (!previous || now - previous >= 1000 / 32) {
        if (previous) elapsed.current += Math.min(now - previous, 120);
        previous = now;
        if (elapsed.current >= duration) {
          advance();
          return;
        }
        if (!reduced) render();
        else holder?.style.setProperty("--aw-current", String(elapsed.current / duration));
      }
      frame = requestAnimationFrame(tick);
    }
    const reset = () => {
      previous = 0;
    };
    document.addEventListener("visibilitychange", reset);
    loadFonts().then(() => {
      if (stopped) return;
      render();
      if (!paused) frame = requestAnimationFrame(tick);
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [story, chapter, paused, reduced, advance]);
  return <canvas width={864} height={1536} ref={canvas} className="aw-art" aria-hidden="true" />;
}

// Short original chimes, synthesized locally only after an explicit opt-in.
function useChimes(index: number) {
  const audio = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const toggle = () => {
    if (enabled) {
      setEnabled(false);
      return;
    }
    try {
      const ctx = (audio.current ??= new AudioContext());
      void ctx
        .resume()
        .then(() => setEnabled(true))
        .catch(() => setEnabled(false));
    } catch {
      setEnabled(false);
    }
  };
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  useEffect(() => {
    const ctx = audio.current;
    if (!enabled || !ctx || document.hidden) return;
    const scale = [261.63, 329.63, 293.66, 220, 196, 261.63];
    const root = scale[index % scale.length];
    const notes = [1, 1.5, 2, 2.52].map((ratio, i) => {
      const start = ctx.currentTime + i * 0.106;
      const note = ctx.createOscillator(),
        volume = ctx.createGain();
      note.frequency.value = root * ratio;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.038, start + 0.035);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
      note.connect(volume).connect(ctx.destination);
      note.start(start);
      note.stop(start + 1.56);
      return note;
    });
    return () => notes.forEach((n) => n.disconnect());
  }, [index, enabled]);
  return { enabled, toggle };
}

type PlayerProps = { story: Story; onClose: () => void };
export function StoryPlayer({ story, onClose }: PlayerProps) {
  const [index, setIndex] = useState(0);
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false,
  );
  const [paused, setPaused] = useState(reduced),
    [holding, setHolding] = useState(false);
  const gesture = useRef<{ x: number; y: number; start: number } | null>(null);
  const { enabled, toggle } = useChimes(index);
  const chapters = story.chapters,
    last = chapters.length - 1;
  const chapter = chapters[index],
    end = index === last;
  const next = useCallback(() => setIndex((i) => Math.min(last, i + 1)), [last]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    function change() {
      setReduced(query.matches);
      if (query.matches) setPaused(true);
    }
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    function key(ev: KeyboardEvent) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key === "ArrowRight") next();
      else if (ev.key === "ArrowLeft") back();
      else if (
        ev.code === "Space" &&
        !end &&
        !(ev.target instanceof HTMLElement && ev.target.closest("button,input"))
      )
        setPaused((p) => !p);
      else return;
      ev.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [next, back, end]);
  function release(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    gesture.current = null;
    setHolding(false);
    if (!g) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 36) return dx < 0 ? next() : back();
    if (performance.now() - g.start > 350 || Math.abs(e.clientY - g.y) > 25) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    if (e.clientX - bounds.left < bounds.width * 0.35) back();
    else next();
  }
  return (
    <div className={"aw-stage aw-" + chapter}>
      <div className="aw-orbit" aria-hidden="true" />
      <aside className="aw-sidebar">
        <div className="aw-kicker">
          <AeroBrandWordmark className="aw-logo" />
          Trip Wrapped
        </div>
        <h1 title={story.title}>{story.title}</h1>
        {story.dates && <p>{story.dates}</p>}
        <nav aria-label="Jump to chapter">
          {chapters.map((part, i) => {
            const Icon = icons[part];
            return (
              <button
                key={part}
                aria-current={i === index ? "step" : undefined}
                onClick={() => setIndex(i)}
              >
                <Icon size={18} />
                {labels[part]}
                <span>{pad(i + 1)}</span>
              </button>
            );
          })}
        </nav>
        <div className="aw-tips">
          <span>←</span>
          <span>→</span> Switch chapters
        </div>
      </aside>
      <section className="aw-frame" aria-label="Story player">
        {!end && (
          <div
            className="aw-gesture"
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              gesture.current = { x: e.clientX, y: e.clientY, start: performance.now() };
              setHolding(true);
            }}
            onPointerUp={release}
            onPointerCancel={() => {
              gesture.current = null;
              setHolding(false);
            }}
            onLostPointerCapture={() => {
              gesture.current = null;
              setHolding(false);
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <PlayerCanvas
              key={chapter}
              story={story}
              chapter={chapter}
              paused={paused || holding}
              reduced={reduced}
              advance={next}
            />
          </div>
        )}
        <div className="aw-progress" role="group" aria-label="Chapters">
          {chapters.map((part, i) => (
            <button
              key={part}
              aria-label={"Go to " + labels[part]}
              aria-current={i === index ? "step" : undefined}
              onClick={() => setIndex(i)}
            >
              <span>
                <i
                  style={{
                    transform:
                      "scaleX(" + (i < index || end ? 1 : i > index ? 0 : "var(--aw-current,0)") + ")",
                  }}
                />
              </span>
            </button>
          ))}
        </div>
        <header className="aw-top">
          <AeroBrandWordmark className="aw-logo" />
          <span>
            {pad(index + 1)} / {pad(chapters.length)}
          </span>
          {typeof AudioContext !== "undefined" && (
            <button aria-label={enabled ? "Mute chimes" : "Enable chimes"} onClick={toggle}>
              {enabled ? <Volume2 /> : <VolumeX />}
            </button>
          )}
          {end && (
            <button aria-label="Previous chapter" onClick={back}>
              <ArrowLeft />
            </button>
          )}
          {!end && (
            <button aria-label={paused ? "Play" : "Pause"} onClick={() => setPaused((v) => !v)}>
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <button aria-label="Close Trip Wrapped" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="aw-sr" role="status" aria-atomic="true">
          {labels[chapter]}. {describe(story, chapter)}
        </div>
        {end ? (
          <Postcard
            story={story}
            replay={() => {
              setIndex(0);
              setPaused(reduced);
            }}
          />
        ) : (
          <footer className="aw-bottom">
            <button aria-label="Previous chapter" onClick={back} disabled={!index}>
              <ArrowLeft />
            </button>
            <span>{holding ? "Paused" : labels[chapter]}</span>
            <button aria-label="Next chapter" onClick={next}>
              <ArrowRight />
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
