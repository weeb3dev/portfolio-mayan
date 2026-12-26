import * as THREE from "three";

const lin = (hex: string) => new THREE.Color(hex);
const { smoothstep } = THREE.MathUtils;

type Look = {
  s: number;
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogSun: THREE.Color;
  density: number;
  key: THREE.Color;
  keyPower: number;
  sky: THREE.Color;
  ground: THREE.Color;
  ambient: number;
  exposure: number;
};

const LOOKS: Look[] = [
  { s: 0, zenith: lin("#072a42"), mid: lin("#2f7d97"), horizon: lin("#f5c08a"), fog: lin("#8a9c96"), fogSun: lin("#ffc283"), density: 0.0128, key: lin("#ffc583"), keyPower: 7.2, sky: lin("#6ea4c2"), ground: lin("#5d4c30"), ambient: 0.5, exposure: 0.95 },
  { s: 0.62, zenith: lin("#0a3a58"), mid: lin("#3b87a0"), horizon: lin("#efcf9c"), fog: lin("#9db0a8"), fogSun: lin("#ffdca6"), density: 0.0125, key: lin("#ffe2b4"), keyPower: 6.2, sky: lin("#7db2cc"), ground: lin("#6a5838"), ambient: 0.55, exposure: 0.95 },
  { s: 1.04, zenith: lin("#101a3a"), mid: lin("#8a4247"), horizon: lin("#ff9546"), fog: lin("#a9654c"), fogSun: lin("#ff9f50"), density: 0.0165, key: lin("#ff9546"), keyPower: 5.2, sky: lin("#6a6590"), ground: lin("#5b3020"), ambient: 0.55, exposure: 0.95 },
  { s: 1.38, zenith: lin("#090f26"), mid: lin("#2f2450"), horizon: lin("#a84a38"), fog: lin("#3a2740"), fogSun: lin("#b5553c"), density: 0.0175, key: lin("#ff7a40"), keyPower: 0, sky: lin("#3b3b74"), ground: lin("#271823"), ambient: 0.55, exposure: 1 },
  { s: 1.8, zenith: lin("#02040c"), mid: lin("#070f26"), horizon: lin("#1a2c4e"), fog: lin("#0d1830"), fogSun: lin("#1a2c4e"), density: 0.0165, key: lin("#a9c0ec"), keyPower: 1.5, sky: lin("#22335f"), ground: lin("#0a0c16"), ambient: 0.6, exposure: 1.05 },
];

const blank = (): Look => ({
  s: 0, zenith: new THREE.Color(), mid: new THREE.Color(), horizon: new THREE.Color(), fog: new THREE.Color(), fogSun: new THREE.Color(),
  density: 0, key: new THREE.Color(), keyPower: 0, sky: new THREE.Color(), ground: new THREE.Color(), ambient: 0, exposure: 1,
});
const look = blank();
const COLORS = ["zenith", "mid", "horizon", "fog", "fogSun", "key", "sky", "ground"] as const;
const NUMBERS = ["density", "keyPower", "ambient", "exposure"] as const;

export function lookAt(s: number): Look {
  let i = 0;
  while (i < LOOKS.length - 2 && s > LOOKS[i + 1].s) i++;
  const a = LOOKS[i];
  const b = LOOKS[i + 1];
  const t = smoothstep(s, a.s, b.s);
  for (const k of COLORS) look[k].copy(a[k]).lerp(b[k], t);
  for (const k of NUMBERS) look[k] = THREE.MathUtils.lerp(a[k], b[k], t);
  return look;
}

/** +z is north, +x west: the sun rises on the left, sets on the right. */
const SUN: [number, number, number, number][] = [
  [0, -0.78, 0.46, 0.5],
  [0.62, 0.34, 0.78, 0.42],
  [0.9, 0.93, 0.34, -0.2],
  // Low and just south of west: the only window where terrace corners reach the balustrade.
  [1.03, 0.935, 0.215, -0.29],
  [1.16, 0.935, 0.16, -0.27],
  [1.38, 0.97, 0.02, -0.16],
  [1.8, 0.95, -0.3, -0.18],
];
const sun = new THREE.Vector3();
export function sunAt(s: number) {
  let i = 0;
  while (i < SUN.length - 2 && s > SUN[i + 1][0]) i++;
  const a = SUN[i];
  const b = SUN[i + 1];
  const t = THREE.MathUtils.clamp((s - a[0]) / (b[0] - a[0]), 0, 1);
  return sun.set(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t).normalize();
}

export type Shot = { az: number; dist: number; y: number; ty: number; sx: number; sy: number; fov: number };
type ShotKey = Shot & { s: number };

const WIDE: ShotKey[] = [
  { s: 0, az: 0.62, dist: 27, y: 2.6, ty: 6.3, sx: 0.14, sy: 0, fov: 34 },
  { s: 0.6, az: 0.78, dist: 24, y: 4.2, ty: 5.2, sx: 0.06, sy: 0, fov: 34 },
  { s: 1.05, az: 0.9, dist: 18.5, y: 3.4, ty: 4.0, sx: 0.07, sy: 0, fov: 34 },
  { s: 1.4, az: 0.8, dist: 24, y: 2.4, ty: 6.2, sx: 0, sy: 0, fov: 36 },
  { s: 1.8, az: 0.56, dist: 29, y: 1.9, ty: 8.6, sx: 0, sy: 0, fov: 38 },
  { s: 2.35, az: 0.46, dist: 31, y: 2.2, ty: 9.2, sx: 0.17, sy: 0, fov: 38 },
  { s: 3.4, az: 0.4, dist: 33, y: 2.4, ty: 10, sx: 0.17, sy: 0, fov: 38 },
];
const TALL: ShotKey[] = [
  { s: 0, az: 0.62, dist: 41, y: 3, ty: 6.6, sx: 0.02, sy: 0.215, fov: 46 },
  { s: 0.6, az: 0.76, dist: 34, y: 4.6, ty: 6, sx: 0, sy: 0.06, fov: 46 },
  { s: 1.05, az: 0.84, dist: 26, y: 3.8, ty: 5.2, sx: 0.12, sy: 0, fov: 46 },
  { s: 1.4, az: 0.8, dist: 33, y: 2.8, ty: 7, sx: 0, sy: 0, fov: 46 },
  { s: 1.8, az: 0.58, dist: 38, y: 2.2, ty: 9.5, sx: 0, sy: 0, fov: 47 },
  { s: 2.6, az: 0.46, dist: 40, y: 2.4, ty: 9.5, sx: 0, sy: 0.12, fov: 47 },
];
const FINALE: Shot = { az: 0.42, dist: 32, y: 2, ty: 23, sx: 0, sy: 0, fov: 44 };
const SHOT_KEYS = ["az", "dist", "y", "ty", "sx", "sy", "fov"] as const;
const shot: Shot = { ...FINALE };

function sample(keys: ShotKey[], s: number, k: keyof Shot) {
  let i = 0;
  while (i < keys.length - 2 && s > keys[i + 1].s) i++;
  // Catmull-Rom through the keys, so the camera never stops dead at one.
  const p1 = keys[i], p2 = keys[i + 1];
  const p0 = keys[i - 1] ?? p1, p3 = keys[i + 2] ?? p2;
  const t = THREE.MathUtils.clamp((s - p1.s) / (p2.s - p1.s), 0, 1);
  const span = p2.s - p1.s;
  const m1 = i > 0 ? ((p2[k] - p0[k]) / (p2.s - p0.s)) * span : 0;
  const m2 = i < keys.length - 2 ? ((p3[k] - p1[k]) / (p3.s - p1.s)) * span : 0;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2;
}

export function shotAt(s: number, finale: number, aspect: number): Shot {
  const tall = 1 - smoothstep(aspect, 0.65, 1.25);
  const f = finale * finale * (3 - 2 * finale);
  for (const k of SHOT_KEYS) {
    const v = THREE.MathUtils.lerp(sample(WIDE, s, k), sample(TALL, s, k), tall);
    shot[k] = THREE.MathUtils.lerp(v, FINALE[k], f);
  }
  return shot;
}
