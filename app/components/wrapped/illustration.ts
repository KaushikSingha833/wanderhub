// Poster coordinates are 540 × 960. The player and full-resolution PNG use the same artwork.
export type Ink = CanvasRenderingContext2D;
export const cream = "#fff7df",
  dark = "#092b31",
  mint = "#a8ffce",
  orange = "#ff6947";
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const rise = (t: number, start = 0, length = 0.75) => 1 - (1 - clamp((t - start) / length)) ** 4;
const tau = 2 * Math.PI;
export function seed(i: number) {
  const x = Math.sin(i * 483.27 + 10) * 34536;
  return x - Math.floor(x);
}
export function disc(c: Ink, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
export function box(c: Ink, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
export function shape(c: Ink, color: string, d: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
export function stroke(c: Ink, color: string, d: string, width = 2, dash: number[] = []) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.setLineDash(dash);
  c.stroke(new Path2D(d));
  c.setLineDash([]);
}
export function at(c: Ink, x: number, y: number, angle: number, scale: number, draw: () => void) {
  if (scale <= 0) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  draw();
  c.restore();
}
export function gradient(c: Ink, ...colors: string[]) {
  const g = c.createLinearGradient(0, 0, 0, 960);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  c.fillStyle = g;
  c.fillRect(0, 0, 540, 960);
}
export function star(c: Ink, x: number, y: number, r: number, color: string, angle = 0) {
  at(c, x, y, angle, r / 20, () => shape(c, color, "M0 -26Q2 -3 20 0Q2 2 0 26Q-2 2 -20 0Q-2 -3 0 -26"));
}
export function text(
  c: Ink,
  word: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth = 470,
  style: "bold" | "italic" | "mono" | "plain" = "bold",
  align: CanvasTextAlign = "center",
) {
  if (!word) return;
  const type =
    style === "italic" ? "italic 400" : style === "mono" ? "600" : style === "plain" ? "500" : "800";
  const family =
    style === "italic"
      ? "'Aero Italic',Georgia,serif"
      : style === "mono"
        ? "'Aero Type',monospace"
        : "'Aero Sans',Arial,sans-serif";
  c.save();
  c.textBaseline = "middle";
  c.textAlign = align;
  c.fillStyle = color;
  function set(px: number) {
    c.font = type + " " + px + "px " + family;
    if ("letterSpacing" in c)
      c.letterSpacing = px * { mono: 0.105, bold: -0.058, italic: -0.035, plain: -0.022 }[style] + "px";
  }
  set(size);
  const width = c.measureText(word).width;
  if (width > maxWidth) set(Math.max(Math.min(size, 16), (size * maxWidth) / width));
  if (c.measureText(word).width > maxWidth + 1) {
    const cut = Array.from(word);
    let lo = 0,
      hi = cut.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (c.measureText(cut.slice(0, mid).join("") + "…").width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    word = cut.slice(0, lo).join("") + "…";
  }
  c.fillText(word, x, y);
  c.restore();
}
export function label(c: Ink, v: string, x: number, y: number, color: string, max = 445, size = 16) {
  text(c, v.toUpperCase(), x, y, size, color, max, "mono");
}
export function plane(c: Ink, x: number, y: number, scale: number, angle: number, color: string) {
  at(c, x, y, angle, scale, () => {
    shape(
      c,
      color,
      "M-45 -3 L-50 -17 L-43 -17 L-31 -5 L-10 -6 L-27 -45 L-17 -44 L8 -7 L36 -6 Q57 0 36 6 L8 7 L-17 44 L-27 45 L-10 6 L-31 5 L-43 17 L-50 17 L-45 3 L-51 0 Z",
    );
  });
}
export function ring(c: Ink, x: number, y: number, r: number, color: string, w = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

let print: HTMLCanvasElement | undefined;
export function grain(c: Ink) {
  if (!print) {
    print = document.createElement("canvas");
    print.width = print.height = 192;
    const ctx = print.getContext("2d")!,
      img = ctx.createImageData(192, 192);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = img.data[i + 1] = img.data[i + 2] = seed(i) > 0.5 ? 255 : 0;
      img.data[i + 3] = Math.round(seed(i + 1) * 23);
    }
    ctx.putImageData(img, 0, 0);
  }
  c.save();
  c.scale(0.72, 0.72);
  c.fillStyle = c.createPattern(print, "repeat")!;
  c.fillRect(0, 0, 750, 1334);
  c.restore();
}

function pine(c: Ink, x: number, y: number, h: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - h);
  for (let j = 1; j <= 7; j++) {
    const w = (0.05 + j * 0.014) * h;
    c.lineTo(x + w, y - h + j * h * 0.135);
    c.lineTo(x + w * 0.36, y - h + (j - 0.45) * h * 0.135);
  }
  for (let j = 7; j >= 1; j--) {
    const w = (0.05 + j * 0.014) * h;
    c.lineTo(x - w * 0.36, y - h + (j - 0.45) * h * 0.135);
    c.lineTo(x - w, y - h + j * h * 0.135);
  }
  c.fill();
  c.fillRect(x - 0.018 * h, y - h * 0.35, 0.036 * h, h * 0.35);
}

const colors = [
  ["#02292f", "#056066", "#58c4b6", "#f7c97c", "#ff8654", "#00495a", "#062b3b", "#041f2d", "#70f5c3"],
  ["#471a4b", "#ad435b", "#fc8063", "#ffe295", "#ffa84f", "#8b385a", "#462751", "#261635", "#ffda7d"],
  ["#111530", "#302669", "#7a71c2", "#dbf1e4", "#a8c9fe", "#3a458c", "#242757", "#0b1538", "#d2ddff"],
];

function peaks(c: Ink, x: number, y: number, size: number, shade: string, shadow: string, shine: string) {
  at(c, x, y, 0, size, () => {
    shape(
      c,
      shade,
      "M-230 221L-134 121L-115 113L-90 84L-64 72L-37 35L-24 30L0 0L21 32L32 34L59 85L78 95L171 208Z",
    );
    shape(
      c,
      shadow,
      "M0 0L21 32L32 34L59 85L78 95L171 208L76 214L16 118L-18 176L-7 97L-69 162L-24 79L-9 74L-21 56L-3 27Z",
    );
    shape(
      c,
      shine,
      "M-120 116L-90 84L-64 72L-37 35L-24 30L0 0L-13 36L-42 58L-32 58L-69 99L-64 86L-90 104L-74 82Z",
    );
    shape(c, cream, "M0 0L21 32L32 34L58 84L19 46L8 24L0 41L-5 28L-27 52L-16 32L-40 47L-23 29Z");
    shape(c, shine, "M-30 79L-73 150L-110 166L-73 131L-75 121Z");
    shape(c, shade, "M5 53L19 88L5 79L11 109L-2 89Z");
  });
}

// A stylised travel illustration rather than a claim about a particular destination.
export function landscape(c: Ink, t: number, palette: number) {
  const [ink, sky, haze, sun, gold, far, hill, shore, light] = colors[palette];
  gradient(c, ink, sky, haze, haze, shore);
  for (let i = 0; i < 65; i++) {
    const x = seed(i) * 540,
      y = seed(i + 100) * 455;
    disc(c, x, y, 0.4 + seed(i + 200) * 1.3, "#fffddf80");
  }
  for (let i = 0; i < 10; i++)
    star(c, 19 + seed(40 + i) * 502, 135 + seed(i * 4) * 302, 3 + 3 * Math.sin(i + t * 2), cream);
  const up = rise(t, 0, 1.65);
  const y = 533 + (1 - up) * 135 + 4 * Math.sin(t * 0.8);
  const glow = c.createRadialGradient(330, y, 42, 330, y, 237);
  glow.addColorStop(0, gold + "c4");
  glow.addColorStop(1, gold + "00");
  c.fillStyle = glow;
  c.fillRect(0, 250, 540, 500);
  disc(c, 330, y, 115, sun);
  c.save();
  c.clip();
  for (let i = 0; i < 20; i++) box(c, 210, y - 26 + i * 8, 240, 1 + i * 0.31, 0, gold);
  c.restore();
  for (let i = 0; i < 24; i++) {
    const dx = seed(i + 100) * 62;
    box(
      c,
      ((seed(i * 9) * 720 + t * (2 + (i % 4))) % 720) - 125,
      437 + seed(i + 7) * 120,
      dx + 20,
      1 + seed(i + 47) * 4,
      3,
      "#fff2c788",
    );
  }
  at(c, 0, 30 * (1 - up), 0, 1, () => {
    peaks(c, 484, 478, 1, far, hill, gold);
    peaks(c, 289, 550, 0.73, far, hill, sun);
    peaks(c, 35, 481, 1.12, far, hill, gold);
    peaks(c, 175, 438, 1.42, far, hill, sun);
    peaks(c, 408, 528, 0.91, far, hill, sun);
  });
  shape(c, hill, "M0 542Q74 596 133 595L283 677L388 624Q436 586 540 563V700H0Z");
  for (let i = 0; i < 148; i++) {
    const x = i * 3.73;
    pine(c, x, 689 - Math.abs(263 - x) * 0.32, 10 + seed(i) * 39, hill);
  }
  const water = c.createLinearGradient(0, 668, 0, 823);
  water.addColorStop(0, haze);
  water.addColorStop(0.36, sky);
  water.addColorStop(1, shore);
  c.fillStyle = water;
  c.fillRect(0, 668, 540, 292);
  for (let i = 0; i < 83; i++) {
    const depth = seed(i + 240) * 145;
    box(c, seed(i + 237) * 540, 669 + depth, 5 + seed(i + 66) * 60, 1.2, 1, "#ffffff39");
    const wave = seed(i * 123) * 43;
    box(
      c,
      321 + Math.sin(t + i) * depth * 0.42 - wave / 2,
      668 + depth * 0.72,
      wave,
      1 + seed(i) * 2,
      1,
      i % 3 === 0 ? sun : gold + "c5",
    );
  }
  at(c, 240 + Math.sin(t * 0.6) * 13, 728 + 2 * Math.sin(t * 2), -0.06, 1, () => {
    shape(c, cream, "M2 -62L2 -8L35 -8ZM-2 -51L-3 -9L-19 -9Z");
    shape(c, shore, "M-27 -6H39L31 1H-20Z");
    stroke(c, "#fff5d499", "M-46 5H29M-9 12H21");
  });
  shape(c, shore, "M0 635Q106 638 215 683L0 698ZM540 600L361 685L540 693Z");
  for (let i = 0; i < 75; i++) {
    const edge = i % 2 ? 540 : 0,
      x = seed(i + 98) * 158;
    pine(c, Math.abs(edge - x), 684 - x * 0.02, (1 - x / 180) * (seed(i + 700) * 105 + 20), shore);
  }
  shape(c, shore, "M0 702Q106 723 155 784L327 812L450 761L540 710V960H0Z");
  for (let i = 0; i < 34; i++) {
    const x = seed(i * 33) * 139;
    pine(c, Math.abs((i % 2 ? 540 : 0) - x), 808, 20 + (1 - x / 147) * (seed(700 - i) * 190 + 30), shore);
  }
  const sail = rise(t, 0.12, 2.15);
  const path = "M-10 420C80 397 67 346 33 370C-7 410 184 476 341 399Q422 358 484 375";
  c.save();
  c.strokeStyle = cream;
  c.lineWidth = 2;
  c.setLineDash([5, 8]);
  c.lineDashOffset = -t * 9;
  c.beginPath();
  c.rect(-5, 340, 494 * sail, 150);
  c.clip();
  c.stroke(new Path2D(path));
  c.restore();
  plane(
    c,
    -3 + 480 * sail,
    374 + 48 * Math.sin(Math.PI * sail) + Math.sin(t * 1.4) * 5,
    0.57,
    -0.35 + 0.56 * Math.cos(Math.PI * (1 - sail)),
    cream,
  );
  return light;
}
