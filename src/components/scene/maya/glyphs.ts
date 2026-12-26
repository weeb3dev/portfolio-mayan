import * as THREE from "three";

/**
 * Glyph atlas, drawn once at startup: R = carved relief, G = wide halo used for the night glow.
 * Numerals follow the standard bar-and-dot forms. The twenty day signs are simplified
 * drawings after the common codex forms, not tracings of any published source.
 */
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 5;

/** Cells 0–19 are the numerals 0–19, 20–39 the day signs Imix–Ajaw. */
export const numeralCell = (n: number) => n;
export const daySignCell = (sign: number) => 20 + sign;

type Ctx = CanvasRenderingContext2D;

function line(c: Ctx, ...pts: number[]) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

function curve(c: Ctx, x: number, y: number, ...q: number[]) {
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 0; i < q.length; i += 4) c.quadraticCurveTo(q[i], q[i + 1], q[i + 2], q[i + 3]);
  c.stroke();
}

function ring(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}

function dot(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function spiral(c: Ctx, x: number, y: number, r: number, turns: number, start = 0) {
  c.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = start + t * turns * Math.PI * 2;
    c.lineTo(x + Math.cos(a) * r * (1 - t * 0.85), y + Math.sin(a) * r * (1 - t * 0.85));
  }
  c.stroke();
}

/** Drawn in a 100×100 box, usable area roughly 20–80. */
const DAY_SIGNS: ((c: Ctx) => void)[] = [
  // Imix: water lily
  (c) => {
    dot(c, 50, 34, 9);
    curve(c, 26, 48, 50, 62, 74, 48);
    for (const x of [34, 45, 55, 66]) line(c, x, 60, x, 76);
  },
  // Ik': wind, the T-shaped window
  (c) => {
    c.beginPath();
    for (const [x, y] of [[27, 28], [73, 28], [73, 46], [59, 46], [59, 74], [41, 74], [41, 46], [27, 46]]) c.lineTo(x, y);
    c.closePath();
    c.fill();
  },
  // Ak'bal: night
  (c) => {
    curve(c, 24, 30, 37, 52, 50, 32, 63, 52, 76, 30);
    curve(c, 28, 74, 50, 44, 72, 74);
    dot(c, 50, 70, 6);
    dot(c, 33, 54, 4);
    dot(c, 67, 54, 4);
  },
  // K'an: maize
  (c) => {
    line(c, 24, 46, 76, 46);
    ring(c, 50, 32, 7);
    line(c, 38, 60, 38, 76);
    line(c, 50, 60, 50, 76);
    line(c, 62, 60, 62, 76);
  },
  // Chikchan: serpent skin
  (c) => {
    curve(c, 24, 66, 34, 24, 74, 34);
    for (const o of [0, 11, 22]) {
      line(c, 42 + o, 48, 54 + o, 70);
      line(c, 54 + o, 48, 42 + o, 70);
    }
  },
  // Kimi: death
  (c) => {
    line(c, 70, 28, 32, 72);
    ring(c, 36, 38, 8);
    ring(c, 66, 62, 8);
  },
  // Manik': hand
  (c) => {
    curve(c, 28, 62, 28, 32, 52, 34, 74, 34, 72, 46);
    line(c, 42, 48, 72, 48);
    line(c, 44, 59, 72, 59);
    curve(c, 28, 62, 34, 76, 66, 70);
  },
  // Lamat: star
  (c) => {
    line(c, 50, 26, 74, 50, 50, 74, 26, 50, 50, 26);
    for (const [x, y] of [[30, 30], [70, 30], [30, 70], [70, 70]]) dot(c, x, y, 6);
    dot(c, 50, 50, 7);
  },
  // Muluk: jade, water
  (c) => {
    ring(c, 50, 50, 22);
    ring(c, 50, 50, 9);
  },
  // Ok: dog
  (c) => {
    curve(c, 28, 30, 48, 24, 50, 46, 50, 62, 32, 58);
    dot(c, 64, 36, 6);
    curve(c, 40, 74, 58, 78, 72, 58);
  },
  // Chuwen: artisan, monkey
  (c) => {
    spiral(c, 50, 46, 22, 1.4, Math.PI * 0.6);
    for (const x of [36, 50, 64]) line(c, x, 70, x, 78);
  },
  // Eb: road
  (c) => {
    curve(c, 60, 26, 26, 30, 32, 56, 36, 74, 62, 72);
    ring(c, 54, 46, 7);
    for (const y of [36, 50, 64]) dot(c, 74, y, 4);
  },
  // Ben: reed
  (c) => {
    line(c, 24, 52, 76, 52);
    line(c, 38, 24, 38, 44);
    line(c, 62, 24, 62, 44);
    line(c, 38, 60, 38, 78);
    line(c, 62, 60, 62, 78);
  },
  // Ix: jaguar
  (c) => {
    dot(c, 50, 32, 7);
    dot(c, 35, 50, 7);
    dot(c, 65, 50, 7);
    curve(c, 26, 66, 50, 80, 74, 66);
  },
  // Men: eagle
  (c) => {
    curve(c, 26, 52, 32, 24, 60, 28, 78, 34, 68, 50, 60, 60, 48, 54);
    dot(c, 52, 40, 5);
    line(c, 32, 64, 66, 64);
    line(c, 36, 75, 62, 75);
  },
  // Kib: wax, shell
  (c) => spiral(c, 50, 52, 25, 1.8, Math.PI),
  // Kaban: earth
  (c) => {
    curve(c, 58, 26, 34, 28, 40, 46, 46, 58, 58, 48);
    curve(c, 40, 46, 36, 68, 56, 76);
    dot(c, 70, 40, 5);
    dot(c, 70, 56, 5);
    dot(c, 70, 71, 5);
  },
  // Etz'nab: flint
  (c) => {
    line(c, 26, 28, 42, 36, 44, 46, 56, 54, 58, 64, 74, 72);
    line(c, 74, 28, 58, 36, 56, 46, 44, 54, 42, 64, 26, 72);
  },
  // Kawak: storm
  (c) => {
    line(c, 38, 24, 38, 44);
    line(c, 28, 34, 48, 34);
    for (const [x, y] of [[66, 30], [60, 41], [72, 41]]) dot(c, x, y, 5);
    curve(c, 26, 56, 50, 66, 74, 56);
    for (const x of [36, 50, 64]) dot(c, x, 74, 5);
  },
  // Ajaw: lord
  (c) => {
    dot(c, 35, 38, 6);
    dot(c, 65, 38, 6);
    line(c, 50, 28, 50, 52);
    ring(c, 50, 67, 8);
  },
];

function drawNumeral(c: Ctx, n: number) {
  if (n === 0) {
    c.beginPath();
    c.ellipse(50, 50, 30, 17, 0, 0, Math.PI * 2);
    c.stroke();
    for (const x of [38, 50, 62]) line(c, x, 40, x, 60);
    return;
  }
  const bars = Math.floor(n / 5);
  const dots = n % 5;
  const rowH = 17;
  const rows = bars + (dots ? 1 : 0);
  let y = 50 - ((rows - 1) * rowH) / 2;
  if (dots) {
    for (let i = 0; i < dots; i++) dot(c, 50 + (i - (dots - 1) / 2) * 17, y, 6.8);
    y += rowH;
  }
  for (let i = 0; i < bars; i++) {
    c.fillRect(17, y - 5.4, 66, 10.8);
    y += rowH;
  }
}

function boxBlur(src: Float32Array, w: number, h: number, radius: number) {
  const tmp = new Float32Array(src.length);
  const span = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / span;
      sum += src[y * w + Math.min(w - 1, x + radius + 1)] - src[y * w + Math.max(0, x - radius)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      src[y * w + x] = sum / span;
      sum += tmp[Math.min(h - 1, y + radius + 1) * w + x] - tmp[Math.max(0, y - radius) * w + x];
    }
  }
}

export function createGlyphAtlas(cell: number) {
  const w = cell * ATLAS_COLS;
  const h = cell * ATLAS_ROWS;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = c.strokeStyle = "#fff";
  c.lineCap = c.lineJoin = "round";

  for (let i = 0; i < ATLAS_COLS * ATLAS_ROWS; i++) {
    c.save();
    c.translate((i % ATLAS_COLS) * cell, Math.floor(i / ATLAS_COLS) * cell);
    c.scale(cell / 100, cell / 100);
    if (i < 20) {
      drawNumeral(c, i);
    } else {
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(11, 11, 78, 78, 24);
      c.stroke();
      c.lineWidth = 6.5;
      DAY_SIGNS[i - 20](c);
    }
    c.restore();
  }

  const px = c.getImageData(0, 0, w, h).data;
  const relief = new Float32Array(w * h);
  for (let i = 0; i < relief.length; i++) relief[i] = px[i * 4] / 255;
  const halo = relief.slice();
  const fine = Math.max(1, Math.round(cell / 96));
  boxBlur(relief, w, h, fine);
  boxBlur(relief, w, h, fine);
  for (let i = 0; i < 2; i++) boxBlur(halo, w, h, Math.round(cell / 22));

  const data = new Uint8Array(w * h * 2);
  for (let i = 0; i < relief.length; i++) {
    data[i * 2] = relief[i] * 255;
    data[i * 2 + 1] = Math.min(1, halo[i] * 1.5) * 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGFormat);
  tex.unpackAlignment = 1;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
