import { KIND, MeshBuilder, type SurfaceOpts, type V3 } from "./MeshBuilder";
import { daySignCell, numeralCell } from "../maya/glyphs";
import { HAAB_DAYS, TZOLKIN_DAYS } from "../maya/calendar";

/**
 * The Calendar Round as an internal gear pair. Both wheels share one tooth pitch, so a day
 * moves each by exactly one tooth. They touch at twelve o'clock, which puts month, day sign and
 * number for the current date in a single column.
 */
const TAU = Math.PI * 2;
const TOP = Math.PI / 2;
export const HAAB_PITCH = TAU / HAAB_DAYS;
export const TZOLKIN_PITCH = TAU / TZOLKIN_DAYS;
const HAAB_R = 7.1;
const TZOLKIN_R = (HAAB_R * TZOLKIN_DAYS) / HAAB_DAYS;
export const TZOLKIN_OFFSET = HAAB_R - TZOLKIN_R;
const TOOTH = 0.075;
const DAYS_PER_MONTH = 20;

const polar = (r: number, a: number, z: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];

function annulus(b: MeshBuilder, r0: number, r1: number, z0: number, z1: number, segs: number, opts: SurfaceOpts = {}, a0 = 0, a1 = TAU) {
  for (let i = 0; i < segs; i++) {
    const p = a0 + ((a1 - a0) * i) / segs;
    const q = a0 + ((a1 - a0) * (i + 1)) / segs;
    b.quad(polar(r0, q, z0), polar(r0, p, z0), polar(r1, p, z1), polar(r1, q, z1), { kind: KIND.carved, ...opts });
  }
}

/** Cylinder wall facing outward (dir 1) or inward (dir -1). */
function rim(b: MeshBuilder, r: number, z0: number, z1: number, segs: number, dir: 1 | -1, opts: SurfaceOpts = {}) {
  for (let i = 0; i < segs; i++) {
    const p = (TAU * i) / segs;
    const q = (TAU * (i + 1)) / segs;
    const [s, e] = dir > 0 ? [p, q] : [q, p];
    b.quad(polar(r, s, z0), polar(r, e, z0), polar(r, e, z1), polar(r, s, z1), { kind: KIND.carved, ...opts });
  }
}

/** Raised, chamfered block following the ring, optionally carrying a square glyph. */
function cartouche(b: MeshBuilder, r0: number, r1: number, a0: number, a1: number, z: number, h: number, glyph?: { cell: number; phase: number }) {
  const segs = Math.max(1, Math.round(((a1 - a0) * r1) / 0.5));
  const bev = 0.05;
  const mid = (r0 + r1) / 2;
  const da = bev / mid;
  const top = z + h;
  const half = (r1 - r0) / 2;
  const centre = (a0 + a1) / 2;
  const uvAt = (r: number, a: number): [number, number] => [
    0.5 - ((a - centre) * mid) / (half * 2),
    0.5 + (r - mid) / (half * 2),
  ];
  const ia = a0 + da;
  const ib = a1 - da;
  const at = (f: number) => ia + (ib - ia) * f;
  const outer = (f: number) => a0 + (a1 - a0) * f;
  for (let i = 0; i < segs; i++) {
    const p = i / segs;
    const q = (i + 1) / segs;
    b.quad(polar(r0 + bev, at(q), top), polar(r0 + bev, at(p), top), polar(r1 - bev, at(p), top), polar(r1 - bev, at(q), top), {
      kind: KIND.carved,
      glyph: glyph && { ...glyph, uv: [uvAt(r0 + bev, at(q)), uvAt(r0 + bev, at(p)), uvAt(r1 - bev, at(p)), uvAt(r1 - bev, at(q))] },
    });
    b.quad(polar(r1 - bev, at(q), top), polar(r1 - bev, at(p), top), polar(r1, outer(p), z), polar(r1, outer(q), z), { kind: KIND.carved, ao: [1, 0.4] });
    b.quad(polar(r0, outer(q), z), polar(r0, outer(p), z), polar(r0 + bev, at(p), top), polar(r0 + bev, at(q), top), { kind: KIND.carved, ao: [0.4, 1] });
  }
  b.quad(polar(r0, a0, z), polar(r1, a0, z), polar(r1 - bev, ia, top), polar(r0 + bev, ia, top), { kind: KIND.carved, ao: [0.4, 1] });
  b.quad(polar(r1, a1, z), polar(r0, a1, z), polar(r0 + bev, ib, top), polar(r1 - bev, ib, top), { kind: KIND.carved, ao: [0.4, 1] });
}

function teeth(b: MeshBuilder, count: number, r: number, dir: 1 | -1, z0: number, z1: number, phase: number) {
  const pitch = TAU / count;
  const root = r - dir * TOOTH;
  const tip = r + dir * TOOTH;
  for (let k = 0; k < count; k++) {
    const c = phase + k * pitch;
    const [w0, w1] = [pitch * 0.3 * dir, pitch * 0.17 * dir];
    const p = (rr: number, a: number, z: number) => polar(rr, a, z);
    b.quad(p(root, c + w0, z1), p(root, c - w0, z1), p(tip, c - w1, z1), p(tip, c + w1, z1), { kind: KIND.carved, ao: [0.7, 1] });
    b.quad(p(tip, c - w1, z0), p(tip, c + w1, z0), p(tip, c + w1, z1), p(tip, c - w1, z1), { kind: KIND.carved });
    b.quad(p(root, c - w0, z0), p(tip, c - w1, z0), p(tip, c - w1, z1), p(root, c - w0, z1), { kind: KIND.carved, ao: 0.6 });
    b.quad(p(tip, c + w1, z0), p(root, c + w0, z0), p(root, c + w0, z1), p(tip, c + w1, z1), { kind: KIND.carved, ao: 0.6 });
  }
}

export function buildHaab(segs: number) {
  const b = new MeshBuilder();
  const inner = HAAB_R + TOOTH;
  teeth(b, HAAB_DAYS, HAAB_R, -1, -0.3, 0.22, 0);
  rim(b, inner, -0.3, 0.22, segs, -1, { ao: 0.55 });
  annulus(b, inner, 7.42, 0.22, 0.22, segs);
  annulus(b, 7.42, 7.46, 0.22, 0.1, segs, { ao: [1, 0.5] });
  annulus(b, 7.46, 8.82, 0.1, 0.1, segs, { ao: 0.5 });
  annulus(b, 8.82, 8.86, 0.1, 0.26, segs, { ao: [0.5, 1] });
  annulus(b, 8.86, 9.12, 0.26, 0.26, segs);
  rim(b, 9.12, -0.3, 0.26, segs, 1, { ao: 0.9 });

  // Day d sits at 90° − d·pitch, so turning by d·pitch brings it to the top.
  const dayAngle = (d: number) => TOP - d * HAAB_PITCH;
  for (let m = 0; m < 18; m++) {
    const start = m * DAYS_PER_MONTH;
    const span = (from: number, to: number) => [dayAngle(start + to), dayAngle(start + from)] as const;
    const phase = m / 19;
    const [a, z] = span(4.2, 14.8);
    cartouche(b, 7.55, 8.73, a, z, 0.1, 0.13, { cell: numeralCell(m + 1), phase });
    for (const [from, to] of [[0.5, 1.9], [2.3, 3.7], [15.3, 16.7], [17.1, 18.5]]) {
      const [p, q] = span(from, to);
      cartouche(b, 7.55, 8.73, p, q, 0.1, 0.09);
    }
  }
  // Wayeb: the five unnamed days that close the year.
  for (let d = 0; d < 5; d++) cartouche(b, 7.55, 8.73, dayAngle(360.85 + d), dayAngle(360.15 + d), 0.1, 0.15);

  // Outer crown: 73 merlons, one for every five days.
  for (let k = 0; k < 73; k++) {
    const c = dayAngle(k * 5 + 2.5);
    const w = HAAB_PITCH * 1.55;
    const wide = k % 4 === 0;
    const r1 = wide ? 9.62 : 9.36;
    b.quad(polar(9.1, c + w, 0.2), polar(9.1, c - w, 0.2), polar(r1, c - w * 0.8, 0.2), polar(r1, c + w * 0.8, 0.2), { kind: KIND.carved, ao: [0.6, 1] });
    b.quad(polar(r1, c - w * 0.8, -0.2), polar(r1, c + w * 0.8, -0.2), polar(r1, c + w * 0.8, 0.2), polar(r1, c - w * 0.8, 0.2), { kind: KIND.carved });
    b.quad(polar(9.1, c - w, -0.2), polar(r1, c - w * 0.8, -0.2), polar(r1, c - w * 0.8, 0.2), polar(9.1, c - w, 0.2), { kind: KIND.carved, ao: 0.7 });
    b.quad(polar(r1, c + w * 0.8, -0.2), polar(9.1, c + w, -0.2), polar(9.1, c + w, 0.2), polar(r1, c + w * 0.8, 0.2), { kind: KIND.carved, ao: 0.7 });
  }
  return b.build();
}

export function buildTzolkinRim(segs: number) {
  const b = new MeshBuilder();
  const phase = TOP + TZOLKIN_PITCH * (0.5 - TOP / HAAB_PITCH);
  const root = TZOLKIN_R - TOOTH;
  teeth(b, TZOLKIN_DAYS, TZOLKIN_R, 1, -0.24, 0.24, phase);
  rim(b, root, -0.24, 0.24, segs, 1, { ao: 0.5 });
  annulus(b, 4.72, root, 0.24, 0.24, segs);
  annulus(b, 4.68, 4.72, 0.12, 0.24, segs, { ao: [0.5, 1] });
  annulus(b, 4.3, 4.68, 0.12, 0.12, segs, { ao: 0.55 });
  rim(b, 4.3, -0.24, 0.12, segs, -1, { ao: 0.5 });
  // Thirteen counts of twenty days.
  for (let t = 0; t < 13; t++) {
    const start = TOP - (t * TAU) / 13;
    for (let k = 0; k < 4; k++) {
      const c = start - ((k + 0.5) * TAU) / 52;
      cartouche(b, 4.37, 4.62, c - 0.042, c + 0.042, 0.12, 0.07);
    }
  }
  return b.build();
}

export function buildDaySigns(segs: number) {
  const b = new MeshBuilder();
  rim(b, 4.2, -0.2, 0.2, segs, 1, { ao: 0.6 });
  annulus(b, 4.1, 4.2, 0.2, 0.2, segs);
  annulus(b, 2.98, 4.1, 0.16, 0.16, segs, { ao: 0.45 });
  annulus(b, 2.88, 2.98, 0.2, 0.2, segs);
  rim(b, 2.88, -0.2, 0.2, segs, -1, { ao: 0.5 });
  const step = TAU / 20;
  for (let k = 0; k < 20; k++) {
    const c = TOP - k * step;
    cartouche(b, 3.02, 4.06, c - step * 0.46, c + step * 0.46, 0.16, 0.14, { cell: daySignCell(k), phase: k / 20 });
  }
  return b.build();
}

export function buildNumbers(segs: number) {
  const b = new MeshBuilder();
  rim(b, 2.78, -0.16, 0.28, segs, 1, { ao: 0.6 });
  annulus(b, 2.68, 2.78, 0.28, 0.28, segs);
  annulus(b, 1.58, 2.68, 0.24, 0.24, segs, { ao: 0.45 });
  annulus(b, 1.42, 1.58, 0.36, 0.3, segs);
  annulus(b, 1.36, 1.42, 0.2, 0.36, segs, { ao: [0.4, 1] });
  annulus(b, 0, 1.36, 0.2, 0.2, segs, { ao: 0.5 });
  const step = TAU / 13;
  for (let k = 0; k < 13; k++) {
    const c = TOP - k * step;
    cartouche(b, 1.63, 2.63, c - step * 0.45, c + step * 0.45, 0.24, 0.14, { cell: numeralCell(k + 1), phase: k / 13 });
  }
  // Hub: the four-petalled k'in flower, sign of the sun and of the day itself.
  for (let k = 0; k < 4; k++) {
    const c = Math.PI / 4 + (k * Math.PI) / 2;
    cartouche(b, 0.42, 1.24, c - 0.62, c + 0.62, 0.2, 0.18);
  }
  annulus(b, 0, 0.3, 0.42, 0.36, 16);
  rim(b, 0.3, 0.2, 0.36, 16, 1, { ao: 0.7 });
  return b.build();
}

/** Fixed frame around the reading column at twelve o'clock. */
export function buildReader() {
  const b = new MeshBuilder();
  const bar = (x0: number, x1: number, y0: number, y1: number) =>
    b.box(x0, x1, y0, y1, 0.28, 0.52, { kind: KIND.carved, seam: 0.55 });
  const o = TZOLKIN_OFFSET;
  const w = 0.64;
  for (const dir of [-1, 1]) {
    const x = dir * w;
    bar(Math.min(x, x + dir * 0.09), Math.max(x, x + dir * 0.09), o + 1.6, o + 4.22);
  }
  bar(-w - 0.09, w + 0.09, o + 1.51, o + 1.6);
  bar(-w - 0.09, w + 0.09, o + 4.22, o + 4.31);
  for (const dir of [-1, 1]) {
    const x = dir * 0.95;
    bar(Math.min(x, x + dir * 0.09), Math.max(x, x + dir * 0.09), 7.5, 8.78);
  }
  bar(-1.04, 1.04, 8.78, 8.87);
  return b.build();
}
