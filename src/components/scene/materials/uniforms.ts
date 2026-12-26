import * as THREE from "three";
import { PART_COUNT } from "../geometry/pyramid";

/** Uniforms shared by reference across every scene material; SceneDirector writes them once a frame. */
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uDusk: { value: 0 },
  uOpen: { value: 0 },
  uGlyph: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunTint: { value: new THREE.Color() },
  /** Direction and colour × intensity of whichever body is lighting the scene. */
  uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
  uKeyColor: { value: new THREE.Color() },
  uSkyLight: { value: new THREE.Color() },
  uGroundLight: { value: new THREE.Color() },
  uZenith: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uFogColor: { value: new THREE.Color() },
  uFogSun: { value: new THREE.Color() },
  uFogDensity: { value: 0.02 },
  uFire: { value: 0 },
  uFirePos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  /** x = lift, y = turn, per moving part of the pyramid. */
  uParts: { value: Array.from({ length: PART_COUNT }, () => new THREE.Vector2()) },
  uNoise: { value: null as THREE.Texture | null },
  uAtlas: { value: null as THREE.Texture | null },
  uPixel: { value: 1 },
};

export const NOISE_SIZE = 256;

/** Tileable fbm in R/G (two seeds) and white noise in B/A. Replaces per-pixel noise maths. */
export function createNoiseTexture() {
  const n = NOISE_SIZE;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const fbm = () => {
    const out = new Float32Array(n * n);
    let amp = 0.5;
    let total = 0;
    for (let cells = 4; cells <= 128; cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, rand);
      for (let y = 0; y < n; y++) {
        const gy = (y / n) * cells;
        const y0 = Math.floor(gy);
        const fy = gy - y0;
        const wy = fy * fy * (3 - 2 * fy);
        const y1 = (y0 + 1) % cells;
        for (let x = 0; x < n; x++) {
          const gx = (x / n) * cells;
          const x0 = Math.floor(gx);
          const fx = gx - x0;
          const wx = fx * fx * (3 - 2 * fx);
          const x1 = (x0 + 1) % cells;
          const a = grid[y0 * cells + x0] * (1 - wx) + grid[y0 * cells + x1] * wx;
          const b = grid[y1 * cells + x0] * (1 - wx) + grid[y1 * cells + x1] * wx;
          out[y * n + x] += amp * (a * (1 - wy) + b * wy);
        }
      }
      total += amp;
      amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / total - 0.5) * 1.9 + 0.5));
    return out;
  };
  const r = fbm();
  const g = fbm();
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = r[i] * 255;
    data[i * 4 + 1] = g[i] * 255;
    data[i * 4 + 2] = rand() * 255;
    data[i * 4 + 3] = rand() * 255;
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export const AIR_GLSL = /* glsl */ `
uniform vec3 uFogColor;
uniform vec3 uFogSun;
uniform vec3 uSunDir;
uniform float uFogDensity;
float airAmount(vec3 wp) {
  float d = distance(wp, cameraPosition) * uFogDensity;
  float low = exp(-max(wp.y, 0.0) * 0.16);
  return 1.0 - exp(-d * d * (0.3 + 1.1 * low));
}
vec3 airColor(vec3 dir) {
  float s = max(dot(dir, uSunDir), 0.0);
  return mix(uFogColor, uFogSun, pow(s, 5.0) * 0.75);
}
vec3 applyAir(vec3 col, vec3 wp) {
  return mix(col, airColor(normalize(wp - cameraPosition)), airAmount(wp));
}
`;
