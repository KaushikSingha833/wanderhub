import {
  type Ink,
  cream,
  dark,
  mint,
  orange,
  rise,
  seed,
  disc,
  box,
  shape,
  stroke,
  at,
  gradient,
  star,
  plane,
  ring,
  text,
  label,
  grain,
  landscape,
} from "./illustration";
import { type Story, type Chapter, plural, money } from "./story";

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.allSettled(
    [
      'italic 400 72px "Aero Italic"',
      '800 60px "Aero Sans"',
      '500 24px "Aero Sans"',
      '600 16px "Aero Type"',
    ].map((f) => document.fonts.load(f)),
  );
}
function cover(c: Ink, s: Story, t: number, poster = false, palette = 0, includeSpend = false) {
  const accent = landscape(c, t, palette);
  const intro = rise(t, 0.1, 1);
  c.save();
  c.globalAlpha = intro;
  if (poster) {
    label(c, "A E R O", 270, 61, cream, 260, 25);
    stroke(c, cream + "77", "M38 61H173M367 61H502", 1.5);
  }
  label(
    c,
    poster ? ["Trip Wrapped", s.year].filter(Boolean).join("   /   ") : s.dates || "Trip recap",
    270,
    138,
    cream,
  );
  text(c, s.title, 270, 210 + (1 - intro) * 48, 88, cream, 478);
  c.restore();
  const written = rise(t, 0.38, 1.2);
  at(c, 269, 306, -0.052, 0.86 + 0.14 * written, () => {
    c.globalAlpha = written;
    text(c, "Wrapped", 0, 0, 108, accent, 420, "italic");
  });
  if (!poster) {
    const stats = [
      s.days ? s.days + " " + plural(s.days, "day") : "",
      s.crew.length ? s.crew.length + " " + plural(s.crew.length, "traveller") : "",
    ].filter(Boolean);
    label(c, stats.join("   /   "), 270, 826, cream, 442, 18);
    return;
  }
  const metrics: [string, string][] = [];
  if (s.days) metrics.push([String(s.days), plural(s.days, "day")]);
  if (s.crew.length) metrics.push([String(s.crew.length), plural(s.crew.length, "traveller")]);
  if (s.itinerary?.count) metrics.push([String(s.itinerary.count), plural(s.itinerary.count, "plan")]);
  const w = 490 / Math.max(1, metrics.length),
    y = includeSpend ? 830 : 854;
  metrics.forEach(([n, caption], i) => {
    const x = 25 + w * (i + 0.5);
    if (i) stroke(c, "#ffffff45", "M" + (x - w / 2) + " " + (y - 14) + "v58", 1);
    text(c, n, x, y, 47, cream, w - 10);
    label(c, caption, x, y + 41, accent, w - 6, 15);
  });
  if (includeSpend && s.spend) label(c, money(s.spend.total) + " logged", 270, 918, cream, 458, 18);
  if (!metrics.length) plane(c, 270, 850, 1, -0.52, accent);
}

function crew(c: Ink, s: Story, t: number) {
  const lime = "#e4ff83",
    black = "#291534",
    straw = "#ffcb52";
  gradient(c, "#311a61", "#7544c9", "#af87fc");
  for (let i = 0; i < 9; i++)
    ring(c, 280, 542, 132 + 51 * i + Math.sin(t + i * 0.6) * 14, "#dfbaff39", 1.6);
  for (let i = 0; i < 24; i++)
    star(
      c,
      seed(i + 120) * 540,
      145 + seed(i + 153) * 610,
      (4 + seed(i + 44) * 9) * (1 + Math.sin(t * 2 + i) * 0.4),
      i % 3 ? cream : lime,
      t * 0.1,
    );
  const lift = rise(t, 0.2, 0.9),
    n = s.crew.length;
  label(c, n === 1 ? "Solo edition" : "All aboard", 270, 145, cream);
  text(c, String(Math.round(n * rise(t, 0, 1.35))), 270, 244, 176, lime, 460);
  text(c, plural(n, "traveller"), 269, 353, 92, cream, 445, "italic");
  at(c, 276, 575 + (1 - lift) * 184 + Math.sin(t * 2) * 8, -0.16 + Math.sin(t * 1.3) * 0.04, lift, () => {
    box(c, -58, -155, 116, 63, 19, black);
    box(c, -42, -141, 84, 47, 10, "#7950c6");
    for (const x of [-112, 112]) {
      disc(c, x, 114, 18, black);
      disc(c, x, 115, 8, cream);
    }
    box(c, -174, -100, 360, 221, 33, black);
    box(c, -171, -108, 358, 218, 33, "#9b2846");
    box(c, -174, -110, 340, 220, 31, "#ff6146");
    box(c, -163, -102, 322, 9, 5, "#ff9563");
    for (let i = 0; i < 12; i++) box(c, -149 + i * 26, -83, 13, 171, 7, "#e13e36");
    for (const x of [-117, 75]) {
      box(c, x, -112, 29, 225, 4, black);
      box(c, x + 4, -111, 17, 221, 3, "#69343e");
      box(c, x - 4, -32, 37, 48, 6, straw);
      box(c, x + 1, -25, 27, 28, 2, black);
      box(c, x + 3, -14, 21, 5, 1, straw);
    }
    at(c, -30, -18, -0.14, 1, () => {
      disc(c, 0, 0, 54, cream);
      disc(c, 0, 0, 48, dark);
      ring(c, 0, 0, 40, mint);
      plane(c, 0, 0, 0.65, -0.57, mint);
    });
    at(c, 71, 39, 0.44, 1, () => {
      box(c, -67, -25, 134, 50, 8, cream);
      box(c, -62, -20, 124, 40, 6, straw);
      text(c, "AERO", 0, 2, 29, black);
    });
    star(c, 130, -54, 20, cream);
  });
  const names = s.crew.filter(Boolean);
  const tags = names.slice(0, names.length > 6 ? 5 : 6);
  if (names.length > 6) tags.push("+" + (names.length - 5));
  const slots = [
    [126, 479, -0.19],
    [426, 573, 0.12],
    [137, 689, 0.12],
    [376, 715, -0.14],
    [420, 444, 0.11],
    [94, 594, -0.08],
  ];
  tags.forEach((name, i) => {
    const [x, y, theta] = slots[i],
      size = Math.max(94, Math.min(158, name.length * 15 + 44));
    at(c, x, y + Math.sin(t * 1.7 + i) * 6, theta, rise(t, 0.55 + i * 0.14, 0.55), () => {
      box(c, -size / 2, -24, size, 56, 28, black);
      box(c, -size / 2, -28, size, 54, 27, [lime, cream, straw][i % 3]);
      disc(c, -size / 2 + 16, -2, 4, black);
      text(c, name, 7, 0, 26, black, size - 37);
    });
  });
  if (s.days)
    label(
      c,
      n === 1
        ? s.days + " " + plural(s.days, "day") + " on your own terms"
        : s.days + " " + plural(s.days, "day") + " together",
      270,
      814,
      black,
    );
}

function itinerary(c: Ink, s: Story, t: number) {
  const plan = s.itinerary!,
    n = plan.count;
  gradient(c, "#9de8bd", "#c9f5bd", "#67d6b0");
  for (let i = 0; i < 24; i++) {
    at(c, 120 + Math.sin(t * 0.3) * 30, 226, 0.42, 1 + i * 0.087, () => {
      stroke(
        c,
        "#31876541",
        "M-275 -84C-230 -298 26 -154 69 -47S186 12 209 140S60 270 -24 183S-297 103 -275 -84Z",
        0.75,
      );
    });
  }
  label(c, "On the itinerary", 270, 142, dark);
  text(c, String(Math.round(n * rise(t, 0, 1.5))), 270, 232, 159, dark);
  text(c, plural(n, "plan"), 270, 331, 93, "#155c50", 422, "italic");
  c.save();
  c.setLineDash([5, 9]);
  c.lineDashOffset = -t * 13;
  c.lineWidth = 3;
  c.strokeStyle = dark;
  c.stroke(
    new Path2D(
      "M-10 366Q32 346 77 447C113 526 483 425 463 581C449 683 83 564 77 713Q75 792 212 765C380 730 394 810 558 730",
    ),
  );
  c.restore();
  const pts = [
    [77, 447],
    [463, 581],
    [77, 713],
  ];
  plan.highlights.forEach(({ title, when }, i) => {
    const [x, y] = pts[plan.highlights.length === 1 ? 1 : plan.highlights.length === 2 ? 2 * i : i],
      sign = x > 270 ? -1 : 1;
    const p = rise(t, 0.23 + i * 0.45, 0.85);
    at(c, x, y, 0, p, () => {
      disc(c, 0, 0, 35, cream);
      disc(c, 0, 0, 30, dark);
      text(c, ("0" + (i + 1)).slice(-2), 0, 1, 23, mint, 48, "mono");
      at(c, sign * 203, 0, -0.035 * sign, 1, () => {
        box(c, -156, -38, 312, 93, 17, "#104337");
        box(c, -156, -44, 312, 93, 17, cream);
        if (when) label(c, when, 0, -16, "#286d5c", 267, 15);
        text(c, title, 0, when ? 17 : 2, 29, dark, 275);
      });
    });
  });
  const peak = plan.busiest;
  label(
    c,
    peak ? "Busiest day   /   " + peak.date + "   ·   " + peak.count + " plans" : "",
    270,
    822,
    dark,
  );
}

function hotel(c: Ink, s: Story, t: number) {
  const { yes, leaders } = s.stay!,
    tie = leaders.length > 1;
  const ink = "#4b1733",
    red = "#a72e39",
    sand = "#ffcb73";
  gradient(c, "#ff886c", "#ffc46c", "#ff7343", "#c84047");
  disc(c, 270, 553 + 120 * (1 - rise(t, 0, 1.75)), 188, "#ffea91");
  label(c, tie ? "Tied for the most yes votes" : "Your top hotel pick", 270, 149, ink);
  const caption = tie ? leaders.length + " favourites" : leaders[0];
  at(c, 270, 237, 0, 0.72 + 0.28 * rise(t), () => {
    text(c, caption, 0, 0, 80, ink, 474);
  });
  text(c, yes + " yes " + plural(yes, "vote") + (tie ? " each" : ""), 270, 319, 61, ink, 418, "italic");
  if (tie)
    text(
      c,
      leaders.slice(0, 2).join("  /  ") + (leaders.length > 2 ? " +" + (leaders.length - 2) : ""),
      270,
      377,
      23,
      ink,
      449,
      "plain",
    );
  for (let i = 0; i < 12; i++)
    star(c, seed(i + 11) * 536, 404 + seed(i + 52) * 147, 7 + Math.sin(t * 2 + i) * 4, cream);
  const up = rise(t, 0.08, 1.2);
  at(c, 270, 785 + (1 - up) * 380, 0, 1, () => {
    for (let wing = -1; wing <= 1; wing++) {
      const x = wing * 139,
        h = wing ? 208 : 290;
      box(c, x - 73, -h, 146, h, 0, wing ? orange : red);
      box(c, x - 59, -h, 118, h, 0, wing ? sand : "#ff9861");
      box(c, x - 81, -h, 162, 15, 1, ink);
      box(c, x - 83, -h - 6, 166, 9, 2, cream);
      for (let j = 0; j < (wing ? 3 : 4); j++) {
        if (!wing && j === 3) continue;
        for (let k = 0; k < 3; k++) {
          const l = x - 38 + k * 38,
            v = -h + 30 + 60 * j;
          box(c, l - 13, v, 26, 44, 13, ink);
          box(c, l - 13, v + 15, 26, 29, 0, ink);
          if (t > 1 + seed(k + wing * 31 + j * 5) * 1.65) box(c, l - 10, v + 6, 20, 37, 10, "#fff296");
          box(c, l - 1, v, 2, 43, 0, ink);
          box(c, l - 16, v + 42, 32, 4, 1, red);
        }
      }
    }
    box(c, -57, -76, 114, 80, 0, ink);
    box(c, -25, -70, 50, 67, 0, "#ffc750");
    box(c, -2, -68, 4, 70, 0, ink);
    for (let i = 0; i < 9; i++) box(c, -72 + 16 * i, -83, 16, 29, 5, i % 2 ? red : cream);
    box(c, -84, -347, 168, 49, 10, ink);
    label(c, "H O T E L", 0, -322, sand, 140, 23);
    for (let j = -2; j <= 2; j++) star(c, j * 24, -362, 7, cream);
  });
  for (const side of [0, 1]) {
    c.save();
    c.translate(side ? 540 : 0, 800);
    c.scale(side ? -1 : 1, 1);
    shape(c, ink, "M5 0Q88 -118 46 -242Q100 -156 48 0Z");
    at(c, 50, -231, Math.sin(t * 1.4) * 0.05, 1, () => {
      for (let j = 0; j < 7; j++)
        at(c, 0, 0, -2.5 + j * 0.64, 1, () =>
          shape(c, ink, "M-5 7Q26 -56 99 -19Q69 -26 36 -4L39 -11L24 -4L27 -9Z"),
        );
    });
    c.restore();
  }
  shape(c, ink, "M0 748Q270 806 540 748V960H0Z");
  label(c, "Based on your group’s votes", 270, 826, cream);
}

function spending(c: Ink, s: Story, t: number) {
  const { total, count, categories } = s.spend!;
  gradient(c, "#151c38", "#193250", "#112334", "#10132a");
  for (let i = 0; i < 66; i++)
    at(c, 270, 568, (i * Math.PI) / 33 + t * 0.04, 1, () => stroke(c, "#63eace33", "M0 168V610", 1));
  // Fade the rings under the type to keep the totals legible.
  c.save();
  c.beginPath();
  c.moveTo(0, 307);
  c.quadraticCurveTo(270, 427, 540, 307);
  c.lineTo(540, 960);
  c.lineTo(0, 960);
  c.closePath();
  c.clip();
  for (let i = 0; i < 4; i++)
    ring(c, 270, 569, 202 + 18 * i + Math.sin(t + i) * 8, i % 2 ? orange : mint, i % 2 ? 3 : 6);
  c.restore();
  label(c, "Total logged spend", 270, 144, mint);
  const tick = rise(t, 0, 1.5);
  text(c, money(tick === 1 ? total : Math.round((total * tick) / 100) * 100), 270, 239, 89, cream, 477);
  text(c, "The breakdown", 270, 320, 65, mint, 430, "italic");
  const top = categories.slice(0, 3);
  if (categories.length > 3)
    top.push({ name: "Remaining", value: categories.slice(3).reduce((a, g) => a + g.value, 0) });
  const progress = rise(t, 0.13, 1);
  at(c, 270, 589 + (1 - progress) * 463, -0.08 + Math.sin(t * 1.47) * 0.024, 1, () => {
    for (let i = -9; i < 9; i++) {
      box(c, 20 * i, -192, 20, 397, 0, "#080d1777");
      for (const y of [191, -191]) disc(c, 20 * i + 10, y, 10, cream);
    }
    box(c, -180, -191, 360, 382, 0, cream);
    text(c, "AERO", 0, -148, 31, dark);
    stroke(c, dark, "M-151 -119H151M-151 109H151", 1.5, [5, 5]);
    top.forEach(({ name, value }, i) => {
      const y = -92 + (4 - top.length) * 22 + i * 54;
      text(c, name, -147, y, 21, dark, 144, "plain", "left");
      text(c, money(value), 147, y, 22, dark, 144, "bold", "right");
      box(c, -147, y + 17, 294, 6, 3, "#e5ddc7");
      if (total > 0)
        box(
          c,
          -147,
          y + 17,
          294 * Math.max(0, Math.min(1, value / total)) * rise(t, 0.6 + i * 0.22, 1),
          6,
          3,
          [orange, "#158b78", "#8374cf", "#d79523"][i],
        );
    });
    for (let j = -39; j <= 39; j++) box(c, j * 3.6, 128, seed(j) * 2.7 + 0.6, 28, 0, dark);
    label(c, count + " " + plural(count, "expense"), 0, 175, dark, 265, 14);
  });
  star(c, 62, 439, 26, orange, t * 0.4);
  star(c, 481, 700, 29, mint, -t * 0.3);
}

export function paint(c: Ink, s: Story, chapter: Chapter, t: number, palette = 0, includeSpend = false) {
  c.save();
  const k = c.canvas.width / 540;
  c.setTransform(k, 0, 0, k, 0, 0);
  switch (chapter) {
    case "intro":
      cover(c, s, t);
      break;
    case "crew":
      crew(c, s, t);
      break;
    case "route":
      itinerary(c, s, t);
      break;
    case "stay":
      hotel(c, s, t);
      break;
    case "spend":
      spending(c, s, t);
      break;
    case "poster":
      cover(c, s, 4, true, palette, includeSpend);
      break;
  }
  grain(c);
  c.restore();
}
