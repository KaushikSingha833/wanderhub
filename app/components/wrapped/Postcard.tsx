"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Share2, Check, RotateCcw } from "lucide-react";
import { type Story, palettes } from "./story";
import { loadFonts, paint } from "./paint";

function download(file: File) {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(file);
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(anchor.href), 60_000);
}

export default function Postcard({ story, replay }: { story: Story; replay: () => void }) {
  const art = useRef<HTMLCanvasElement>(null);
  const [palette, setPalette] = useState(0),
    [includeSpend, setIncludeSpend] = useState(false);
  const [file, setFile] = useState<File | null>(null),
    [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ctx = art.current?.getContext("2d");
    let current = true;
    async function prepare() {
      await loadFonts();
      if (!current) return;
      if (!ctx) throw new Error();
      paint(ctx, story, "poster", 4, palette, includeSpend);
      const png = await new Promise<Blob | null>((resolve) => ctx.canvas.toBlob(resolve, "image/png"));
      if (!current) return;
      if (!png) throw new Error();
      setFile(new File([png], "AERO-Wrapped-" + palettes[palette] + ".png", { type: "image/png" }));
    }
    prepare().catch(() => {
      if (current) setMessage("Couldn’t create the PNG. Try another theme.");
    });
    return () => {
      current = false;
    };
  }, [story, palette, includeSpend]);

  function refresh() {
    setMessage("");
    setFile(null);
  }
  let canShare = false;
  if (
    file &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  ) {
    try {
      canShare = navigator.canShare({ files: [file] });
    } catch {
      canShare = false;
    }
  }
  async function save(share: boolean) {
    if (!file || busy) return;
    setBusy(true);
    try {
      if (share && canShare) {
        await navigator.share({ files: [file], title: "AERO Trip Wrapped" });
        setMessage("Postcard shared");
      } else {
        download(file);
        setMessage("PNG download started");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") setMessage("");
      else setMessage(share ? "Sharing unavailable. Try Save PNG." : "Couldn’t save. Try another browser.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="aw-export">
      <h2>
        Your <em>postcard</em>
      </h2>
      <p>1080 × 1920 · PNG</p>
      <canvas
        width={1080}
        height={1920}
        ref={art}
        aria-label={palettes[palette] + " postcard preview for " + story.title}
        role="img"
      />
      <div className="aw-themes" role="group" aria-label="Postcard colours">
        {palettes.map((name, i) => (
          <button
            key={name}
            disabled={busy}
            aria-pressed={palette === i}
            onClick={() => {
              if (i !== palette) {
                refresh();
                setPalette(i);
              }
            }}
          >
            <span>{i === palette && <Check size={13} strokeWidth={3} />}</span>
            {name}
          </button>
        ))}
      </div>
      {!!story.spend?.count && (
        <label className="aw-spend">
          Include total spend
          <input
            type="checkbox"
            checked={includeSpend}
            disabled={busy}
            onChange={(e) => {
              refresh();
              setIncludeSpend(e.target.checked);
            }}
          />
        </label>
      )}
      <div className="aw-save">
        <button onClick={replay} title="Replay" aria-label="Replay">
          <RotateCcw size={19} />
        </button>
        <button className="aw-download" onClick={() => save(false)} disabled={!file || busy}>
          <Download size={18} />
          Save PNG
        </button>
        {canShare && (
          <button onClick={() => save(true)} disabled={busy}>
            <Share2 size={18} />
            Share
          </button>
        )}
      </div>
      <div className="aw-status" role="status">
        {message || "Your trip title appears on the card"}
      </div>
    </div>
  );
}
