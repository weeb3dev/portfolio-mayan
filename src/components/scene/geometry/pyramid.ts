import { KIND, MeshBuilder, quarterTurn, type V3 } from "./MeshBuilder";
import { numeralCell } from "../maya/glyphs";

/** 1 unit ≈ 4 m. Proportions follow El Castillo: nine terraces, 45° stairs, 91 steps a side. */
export const TERRACES = 9;
/** How far each terrace rises off the one below when the pyramid unlocks. */
export const LIFT = 0.36;
export const TERRACE_H = 0.667;
export const PLATFORM_Y = TERRACES * TERRACE_H;
/** Parts 0–8 are terraces, 9 the temple, 10 the fixed plaza furniture. */
export const TEMPLE_PART = TERRACES;
export const PLAZA_PART = TERRACES + 1;
export const PART_COUNT = TERRACES + 2;
export const BRAZIERS: V3[] = [
  [-1.75, 0.95, 9.0],
  [1.75, 0.95, 9.0],
];
export const TEMPLE_TOP = PLATFORM_Y + 2.15;

const BASE_HALF = 6.9;
const TOP_HALF = 2.5;
const INSET = (BASE_HALF - TOP_HALF) / TERRACES;
const BATTER = 0.17;
const CORNER = 0.42;
const STAIR_HALF = 0.92;
const RAIL = 0.26;
const STEPS_PER_TERRACE = 10;

const stairZ = (y: number) => TOP_HALF + 0.05 + (PLATFORM_Y - y);

function roundedSquare(half: number, y: number): V3[] {
  const pts: V3[] = [];
  const r = Math.min(CORNER, half * 0.3);
  const c = half - r;
  const centres = [[c, c], [c, -c], [-c, -c], [-c, c]];
  for (let q = 0; q < 4; q++) {
    for (let i = 0; i <= 4; i++) {
      const a = Math.PI / 2 - (q + i / 4) * (Math.PI / 2);
      pts.push([centres[q][0] + Math.cos(a) * r, y, centres[q][1] + Math.sin(a) * r]);
    }
  }
  return pts;
}

function band(b: MeshBuilder, half0: number, y0: number, half1: number, y1: number, opts: Parameters<MeshBuilder["quad"]>[4]) {
  const lo = roundedSquare(half0, y0);
  const hi = roundedSquare(half1, y1);
  for (let i = 0; i < lo.length; i++) {
    const j = (i + 1) % lo.length;
    b.quad(lo[i], lo[j], hi[j], hi[i], opts);
  }
}

function terrace(b: MeshBuilder, i: number) {
  const y0 = i * TERRACE_H;
  const y1 = y0 + TERRACE_H;
  const foot = BASE_HALF - i * INSET;
  const head = foot - BATTER;
  const nextFoot = foot - INSET;
  const at = (f: number) => y0 + TERRACE_H * f;
  const halfAt = (f: number) => foot - BATTER * f;
  b.part = i;
  b.transform = null;

  band(b, foot + 0.035, y0, foot + 0.035, at(0.1), { ao: [0.35, 0.7], seam: [0.55, 0.1] });
  band(b, foot + 0.035, at(0.1), halfAt(0.1), at(0.1), { ao: 0.7, kind: KIND.floor });
  band(b, halfAt(0.1), at(0.1), halfAt(0.82), at(0.82), { ao: [0.62, 0.72] });
  band(b, halfAt(0.82), at(0.82), head + 0.05, at(0.82), { ao: 0.45 });
  band(b, head + 0.05, at(0.82), head + 0.05, y1, { ao: [0.9, 1] });
  band(b, head + 0.05, y1, nextFoot, y1, { ao: [1, 0.4], seam: [0.03, 0.62], kind: KIND.floor });
  // Hidden until the terraces lift: a lit frieze, with the lid and underside around it.
  // Tucked inside the terrace above, or inside the smaller temple base for the last one.
  const core = i === TERRACES - 1 ? 2.05 : nextFoot - 0.22;
  band(b, nextFoot, y1, core, y1, { ao: 0.5, seam: [0.62, 0.9], kind: KIND.floor });
  band(b, core, y1, core, y1 + LIFT + 0.06, { ao: 1, seam: 1, kind: KIND.ember });
  if (i > 0) band(b, foot * 0.75, y0, foot + 0.035, y0, { ao: 0.4, seam: [0.75, 0.05] });

  const inner = STAIR_HALF + RAIL + 0.12;
  const outer = foot - CORNER - 0.12;
  const bays = Math.max(1, Math.round((outer - inner) / 1.05));
  const pitch = (outer - inner) / bays;
  const p0 = 0.16;
  const p1 = 0.76;
  const depth = 0.05;

  for (let side = 0; side < 4; side++) {
    b.transform = quarterTurn(side);

    for (const dir of [-1, 1]) {
      for (let k = 0; k < bays; k++) {
        const xa = dir * (inner + k * pitch);
        const xb = xa + dir * pitch * 0.36;
        const x0 = Math.min(xa, xb);
        const x1 = Math.max(xa, xb);
        const z0 = halfAt(p0);
        const z1 = halfAt(p1);
        const q = (x: number, top: boolean, out: boolean): V3 => [x, at(top ? p1 : p0), (top ? z1 : z0) + (out ? depth : -0.01)];
        // Shaded recess between this pilaster and the next.
        const ra = xa + dir * pitch * 0.36;
        const rb = xa + dir * pitch;
        const r = (x: number, top: boolean): V3 => [x, at(top ? p1 : p0), (top ? z1 : z0) + 0.006];
        const [r0, r1] = [Math.min(ra, rb), Math.max(ra, rb)];
        b.quad(r(r0, false), r(r1, false), r(r1, true), r(r0, true), { ao: [0.6, 0.4] });
        b.quad(q(x0, false, true), q(x1, false, true), q(x1, true, true), q(x0, true, true), { ao: [0.85, 0.98] });
        b.quad(q(x0, true, true), q(x1, true, true), q(x1, true, false), q(x0, true, false), { ao: 0.8 });
        b.quad(q(x1, false, true), q(x1, false, false), q(x1, true, false), q(x1, true, true), { ao: 0.9 });
        b.quad(q(x0, false, false), q(x0, false, true), q(x0, true, true), q(x0, true, false), { ao: 0.9 });
      }
    }

    const rise = TERRACE_H / STEPS_PER_TERRACE;
    for (let s = 0; s < STEPS_PER_TERRACE; s++) {
      const sy = y0 + s * rise;
      const z = stairZ(sy);
      const zn = stairZ(sy + rise);
      b.quad([-STAIR_HALF, sy, z], [STAIR_HALF, sy, z], [STAIR_HALF, sy + rise, z], [-STAIR_HALF, sy + rise, z], { ao: [0.5, 1], kind: KIND.floor });
      b.quad([-STAIR_HALF, sy + rise, z], [STAIR_HALF, sy + rise, z], [STAIR_HALF, sy + rise, zn], [-STAIR_HALF, sy + rise, zn], { ao: [1, 0.6], kind: KIND.floor });
    }

    const lip = 0.17;
    const zb = stairZ(y0) + lip;
    const zt = stairZ(y1) + lip;
    const back = nextFoot - 0.1;
    const W = STAIR_HALF + RAIL;
    for (const dir of [-1, 1]) {
      const xi = dir * STAIR_HALF;
      const xo = dir * W;
      const flank = (x: number, flip: boolean) => {
        const pts: V3[] = [[x, y0, zb], [x, y0, back], [x, y1, back], [x, y1, zt]];
        const o = { ao: [0.75, 0.95] as [number, number] };
        if (flip) b.quad(pts[1], pts[0], pts[3], pts[2], o);
        else b.quad(pts[0], pts[1], pts[2], pts[3], o);
      };
      flank(xo, dir < 0);
      flank(xi, dir > 0);
      const l = Math.min(xi, xo);
      const r = Math.max(xi, xo);
      b.quad([l, y0, zb], [r, y0, zb], [r, y1, zt], [l, y1, zt], { ao: 1 });
    }
    b.quad([-W, y1, zt], [W, y1, zt], [W, y1, back], [-W, y1, back], { ao: 0.5, seam: [0.08, 0.8], kind: KIND.floor });
    if (i > 0) b.quad([-W, y0, back], [W, y0, back], [W, y0, zb], [-W, y0, zb], { ao: 0.4, seam: [0.6, 0.02] });
  }
  b.transform = null;
}

function temple(b: MeshBuilder) {
  b.part = TEMPLE_PART;
  const y = PLATFORM_Y;
  const X = 1.72;
  const Z = 1.95;
  const wallTop = y + 1.12;
  const T = 0.24;

  // Step 91, shared by all four stairs: the 365th.
  b.box(-2.2, 2.2, y, y + 0.09, -2.3, 2.3, { ao: [0.6, 1], seam: [0.7, 0.2] });
  b.quad([-2.2, y, -2.3], [2.2, y, -2.3], [2.2, y, 2.3], [-2.2, y, 2.3], { seam: 1 });
  const f = y + 0.09;

  const wall = { ao: [0.55, 0.85] as [number, number] };
  const door = 0.74;
  const side = 0.3;
  b.box(-X, -door, f, wallTop, Z - T, Z, wall);
  b.box(door, X, f, wallTop, Z - T, Z, wall);
  b.box(-X, -side, f, wallTop, -Z, -Z + T, wall);
  b.box(side, X, f, wallTop, -Z, -Z + T, wall);
  for (const dir of [-1, 1]) {
    const x0 = dir > 0 ? X - T : -X;
    const x1 = dir > 0 ? X : -X + T;
    b.box(x0, x1, f, wallTop, side, Z - T, wall);
    b.box(x0, x1, f, wallTop, -Z + T, -side, wall);
    b.box(dir * 0.3 - 0.13, dir * 0.3 + 0.13, f, wallTop - 0.1, Z - 0.3, Z - 0.04, { ao: [0.6, 0.9], kind: KIND.carved });
    b.box(dir * 0.3 - 0.17, dir * 0.3 + 0.17, wallTop - 0.12, wallTop, Z - 0.34, Z, { ao: 0.9, kind: KIND.carved });
    b.box(dir * 0.3 - 0.17, dir * 0.3 + 0.17, f, f + 0.14, Z - 0.34, Z + 0.02, { ao: 0.7, kind: KIND.carved });
  }
  // Inner sanctum: dark by day, firelit at night.
  b.box(-1.25, 1.25, f, wallTop, -1.35, 1.2, { kind: KIND.ember, seam: [1, 0.25], ao: 0.25 });

  // Sloped plinth around the wall foot.
  const skirt = (x0: number, x1: number, z: number) =>
    b.quad([x0, f, z + 0.09], [x1, f, z + 0.09], [x1, f + 0.22, z], [x0, f + 0.22, z], { ao: [0.7, 1] });
  skirt(-X, -door, Z);
  skirt(door, X, Z);

  const slab = (grow: number, a: number, c: number, o = {}) => b.box(-X - grow, X + grow, a, c, -Z - grow, Z + grow, { ao: [0.6, 1], ...o }, true);
  slab(0.1, wallTop, wallTop + 0.1);
  slab(-0.02, wallTop + 0.1, wallTop + 0.52);
  slab(0.07, wallTop + 0.52, wallTop + 0.6);
  slab(0.16, wallTop + 0.6, wallTop + 0.72);

  // Frieze: framed panels alternating the numeral 13 and the day sign Ajaw.
  for (let q = 0; q < 4; q++) {
    b.transform = quarterTurn(q);
    const face = q % 2 === 0 ? Z : X;
    const w = q % 2 === 0 ? X : Z;
    const pw = (w * 2) / 5;
    for (let k = 0; k < 5; k++) {
      const x0 = -w + k * pw + 0.06;
      const x1 = x0 + pw - 0.12;
      const z = face + 0.03;
      const lo = wallTop + 0.14;
      const hi = wallTop + 0.48;
      b.box(x0, x1, lo, hi, face - 0.05, z, { ao: [0.75, 1], kind: KIND.carved });
      const mid = (x0 + x1) / 2;
      const s = 0.17;
      b.quad([mid - s, lo, z + 0.004], [mid + s, lo, z + 0.004], [mid + s, hi, z + 0.004], [mid - s, hi, z + 0.004], {
        kind: KIND.carved,
        glyph: { cell: k % 2 ? 39 : numeralCell(13), phase: (q * 5 + k) / 20 },
      });
    }
    // Roof crenellations, stepped like the site's dividers.
    const roof = wallTop + 0.72;
    const n = 7;
    for (let k = 0; k < n; k++) {
      const cx = ((k - (n - 1) / 2) / (n - 1)) * (w * 2 + 0.02);
      b.box(cx - 0.17, cx + 0.17, roof, roof + 0.15, face - 0.06, face + 0.08, { ao: [0.7, 1], kind: KIND.carved });
      b.box(cx - 0.085, cx + 0.085, roof + 0.15, roof + 0.32, face - 0.06, face + 0.08, { kind: KIND.carved });
    }
  }
  b.transform = null;
}

function plaza(b: MeshBuilder, longCount: number[]) {
  b.part = PLAZA_PART;
  for (const [x, y, z] of BRAZIERS) {
    b.box(x - 0.3, x + 0.3, -0.1, 0.12, z - 0.3, z + 0.3, { ao: [0.5, 0.9], kind: KIND.carved });
    b.box(x - 0.18, x + 0.18, 0.12, y - 0.24, z - 0.18, z + 0.18, { ao: [0.6, 0.9], kind: KIND.carved });
    b.box(x - 0.27, x + 0.27, y - 0.24, y - 0.04, z - 0.27, z + 0.27, { ao: [0.7, 1], kind: KIND.carved }, true);
    b.quad([x - 0.2, y - 0.03, z + 0.2], [x + 0.2, y - 0.03, z + 0.2], [x + 0.2, y - 0.03, z - 0.2], [x - 0.2, y - 0.03, z - 0.2], { kind: KIND.ember, seam: 1 });
  }

  // Stela carved with the visitor's Long Count date, turned to face the opening shot.
  const yaw = 0.62;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  b.transform = (p) => {
    const [x, y, z] = [p[0] * STELA_SCALE, p[1] * STELA_SCALE, p[2] * STELA_SCALE];
    return [STELA[0] + x * c + z * s, y, STELA[2] - x * s + z * c];
  };
  b.box(-0.75, 0.75, -0.2, 0.22, -0.5, 0.5, { ao: [0.5, 0.9] });
  b.box(-0.5, 0.5, 0.22, 3.2, -0.18, 0.18, { ao: [0.6, 1], kind: KIND.carved });
  b.box(-0.4, 0.4, 3.2, 3.36, -0.15, 0.15, { kind: KIND.carved });
  longCount.forEach((n, i) => {
    const top = 3.08 - i * 0.56;
    b.box(-0.41, 0.41, top - 0.5, top, 0.17, 0.215, { ao: 0.85, kind: KIND.carved });
    b.quad([-0.25, top - 0.5, 0.22], [0.25, top - 0.5, 0.22], [0.25, top, 0.22], [-0.25, top, 0.22], {
      kind: KIND.carved,
      glyph: { cell: numeralCell(n), phase: i / 5 },
    });
  });
  b.transform = null;
}

export const STELA: V3 = [11, 0, 10.6];
const STELA_SCALE = 0.64;

export function buildPyramid(longCount: number[]) {
  const b = new MeshBuilder();
  for (let i = 0; i < TERRACES; i++) terrace(b, i);
  temple(b);
  plaza(b, longCount);
  return b.build();
}
