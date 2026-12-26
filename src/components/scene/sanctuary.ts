import { BufferGeometry, Float32BufferAttribute } from "three";

type Point = [number, number, number];
const plaster = 0xf3d4a1;
const stone = 0xd6a574;
const shadow = 0x5b3935;
const red = 0xb74524;
const jade = 0x238c85;
const gold = 0xffbc54;
const dark = 0x182332;

export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// All surfaces share one indexed buffer. The fourth tint channel marks firelit inlays.
export function sanctuary(low: boolean) {
  const random = randomStream(7);
  const positions: number[] = [];
  const tints: number[] = [];
  const indices: number[] = [];

  function quad(a: Point, b: Point, c: Point, d: Point, color: number, ao = 1, glow = 0) {
    const start = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    const variation = (0.9 + random() * 0.15) / 255;
    for (let i = 0; i < 4; i++) {
      const k = variation * (i < 2 ? ao : 1);
      tints.push((color >> 16) * k, ((color >> 8) & 255) * k, (color & 255) * k, glow);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  // Origin is the centre of the footprint. Inset gives the batter of the walls.
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    inset = 0,
    ao = 0.76,
    glow = 0,
  ) {
    const ring = (height: number, cut: number): Point[] => {
      const l = x - w / 2 + cut,
        r = x + w / 2 - cut;
      const f = z + d / 2 - cut,
        b = z - d / 2 + cut;
      return [
        [l, height, f],
        [r, height, f],
        [r, height, b],
        [l, height, b],
      ];
    };
    const floor = ring(y, 0),
      roof = ring(y + h, inset);
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      quad(floor[i], floor[next], roof[next], roof[i], color, ao, glow);
    }
    quad(roof[0], roof[1], roof[2], roof[3], color, 1, glow);
    quad(floor[3], floor[2], floor[1], floor[0], color);
  }

  function plant(x: number, y: number, z: number, size: number, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = random() * 6.28;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const r = size * (0.3 + random() * 0.9);
      const h = size * (0.3 + random() * 0.59);
      const w = r * (0.055 + random() * 0.095);
      const segments = low ? 3 : 4;
      for (const s of [-1, 1]) {
        let spine: Point = [x, y, z],
          edge = spine;
        for (let j = 1; j <= segments; j++) {
          const t = j / segments;
          const half = w * Math.sin(Math.PI * t);
          const tip: Point = [x + dx * r * t, y + h * t * (2.6 - 2.2 * t), z + dz * r * t];
          const side: Point = [
            tip[0] + dz * half * s,
            tip[1] - half * 0.68,
            tip[2] - dx * half * s,
          ];
          quad(spine, edge, side, tip, s === 1 ? 0x20523f : 0x549455, j === 1 ? 0.32 : 0.96);
          spine = tip;
          edge = side;
        }
      }
    }
  }

  function disk(x: number, y: number, z: number, r: number, color: number, glow = 0) {
    const count = low ? 8 : 14;
    const rim = (i: number, depth: number): Point => {
      const angle = (Math.PI * 2 * i) / count;
      return [x + r * Math.cos(angle), y + r * Math.sin(angle), depth];
    };
    for (let i = 0; i < count; i++) {
      const back = z - r * 0.48;
      quad(rim(i, back), rim(i + 1, back), rim(i + 1, z), rim(i, z), color, 0.58, glow);
      quad([x, y, z], rim(i, z), rim(i + 1, z), [x, y, z], color, 1, glow);
    }
  }

  // Nine terraces, inset wall panels, projecting cornices and corner pilasters.
  for (let i = 0; i < 9; i++) {
    const y = i * 0.8;
    const w = 13.7 - i,
      d = w - 0.65;
    block(0, y, 0, w, 0.61, d, stone, 0.17, 0.59);
    block(0, y + 0.51, 0, w - 0.22, 0.12, d - 0.22, shadow);
    block(0, y + 0.62, 0, w - 0.12, 0.15, d - 0.12, plaster, -0.06);
    block(0, y + 0.77, 0, w, 0.03, d, red);
    for (const s of [-1, 1]) {
      for (let k = 0; k < Math.floor(w / 2) - 1; k++) {
        const x = s * (w / 2 - k - 0.54);
        block(x, y + 0.045, d / 2 - 0.14, 0.93, 0.44, 0.32, k ? stone : red, 0.08);
        if (!k || !low) block(x, y + 0.16, d / 2, 0.54, 0.22, 0.045, k ? 0xba835d : gold);
      }
      for (let k = 0; k < d - 1; k++) {
        block(
          s * (w / 2 - 0.13),
          y + 0.04,
          d / 2 - 0.6 - k,
          0.3,
          0.45,
          0.93,
          k % 4 ? stone : red,
          0.07,
        );
      }
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const x = 1.75 + random() * (w / 2 - 1.9);
        plant(s * x, y + 0.8, d / 2 - 0.23, 0.18 + random() * 0.38, 9);
      }
    }
  }

  // Central stair is continuous, with its own steeper profile above the terraces.
  const rise = 7.2 / 54,
    tread = 4.85 / 54;
  for (let i = 0; i < 54; i++) {
    block(0, i * rise, 7.28 - i * tread, 2.12, rise, 1.35, plaster, 0, 0.54);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const z = 7.87 - i * tread * 3;
      const x = s * 1.27;
      block(x, i * 0.4, z - 0.63, 0.44, 0.56, 1.32, stone);
      block(x, i * 0.4 + 0.47, z - 0.1, 0.5, 0.12, 0.39, plaster);
      block(x, i * 0.4 + 0.16, z + 0.04, 0.26, 0.28, 0.04, red);
      if (i % 2) disk(x, i * 0.4 + 0.3, z + 0.092, 0.096, gold, 0.83);
    }
  }

  // The summit house has a deep doorway, painted jambs and a mosaic lintel.
  block(0, 7.2, 0, 5.3, 0.2, 4.8, plaster);
  block(0, 7.4, -0.44, 4.65, 1.72, 2.6, red, 0.09);
  block(0, 7.4, 0.92, 1.5, 1.72, 0.2, dark, 0, 0.3);
  block(0, 7.4, 1.47, 0.78, 0.42, 0.61, shadow, -0.07);
  block(0, 7.82, 1.47, 1.06, 0.09, 0.74, gold);
  for (const s of [-1, 1]) {
    block(s * 1.5, 7.4, 1.36, 1.61, 1.74, 1.34, red, 0.07);
    for (const x of [0.77, 1.14, 2.14]) {
      block(s * x, 7.4, 2.02, 0.24, 1.71, 0.26, x === 1.14 ? jade : plaster);
      for (const y of [7.4, 8.89]) block(s * x, y, 2.04, 0.34, 0.21, 0.38, gold);
    }
    for (let j = 0; j < 4; j++) {
      block(2.32 * s, 7.4, 1.62 - j, 0.2, 1.66, 0.25, plaster);
    }
  }

  function mask(x: number, y: number, z: number, scale: number) {
    function tile(u: number, v: number, depth: number, w: number, h: number, c: number, light = 0) {
      block(
        x + u * scale,
        y + v * scale,
        z + depth * scale,
        w * scale,
        h * scale,
        0.19 * scale,
        c,
        0,
        0.85,
        light,
      );
    }
    tile(0, 0, 0, 1.48, 1.19, shadow);
    tile(0, 0.07, 0.09, 1.29, 1.08, jade);
    tile(0, 0.12, 0.22, 0.98, 0.28, red);
    tile(0, 0.17, 0.26, 0.89, 0.19, dark);
    for (let i = -2; i <= 2; i++) tile(i * 0.135, 0.24, 0.3, 0.115, 0.11, plaster);
    for (const s of [-1, 1]) {
      tile(0.39 * s, 0.12, 0.35, 0.085, 0.21, plaster);
      tile(0.38 * s, 0.49, 0.18, 0.44, 0.4, dark);
      disk(x + scale * s * 0.38, y + scale * 0.69, z + scale * 0.35, scale * 0.18, plaster);
      disk(x + scale * s * 0.38, y + scale * 0.69, z + scale * 0.38, scale * 0.105, dark, 0.86);
      tile(0.4 * s, 0.9, 0.23, 0.63, 0.1, gold);
      tile(0.76 * s, 0.14, 0.1, 0.16, 0.68, jade);
      disk(x + scale * s * 0.8, y + scale * 0.61, z + scale * 0.24, scale * 0.244, gold);
      disk(x + scale * s * 0.8, y + scale * 0.61, z + scale * 0.28, scale * 0.135, red);
    }
    tile(0, 0.44, 0.34, 0.18, 0.46, gold);
    tile(0, 0.42, 0.42, 0.34, 0.13, gold);
    tile(0, 1, 0.18, 0.34, 0.26, red);
  }
  for (const s of [-1, 1]) {
    mask(s * 1.63, 7.82, 2.06, 0.58);
    block(s * 1.45, 0, 7.8, 1.37, 1.02, 1.23, stone);
    mask(s * 1.45, 0.02, 8.39, 0.83);
  }
  block(0, 9.1, 0, 5.04, 0.17, 4.59, shadow);
  block(0, 9.27, 0, 5.3, 0.18, 4.78, plaster);
  block(0, 9.45, 0, 4.88, 0.48, 4.44, jade, 0.06);
  for (let i = -7; i <= 7; i++) {
    block(i * 0.32, 9.49, 2.21, 0.18, 0.38, 0.13, i % 3 ? gold : red);
  }
  block(0, 9.93, 0, 5.12, 0.18, 4.64, plaster, -0.05);
  block(0, 10.11, 0, 4.89, 0.16, 4.39, red);
  for (let i = -4; i <= 4; i++) {
    const h = 1.42 - Math.abs(i) * 0.19;
    block(i * 0.46, 10.27, 0.53, 0.28, h, 0.88, stone, 0.03);
    block(i * 0.46, 10.24 + h, 0.53, 0.51, 0.14, 1, red);
  }
  mask(0, 10.26, 1, 1.24);
  block(0, 11.76, 0.54, 1.45, 0.19, 1.03, plaster);
  for (let i = -7; i <= 7; i++) {
    const angle = i * 0.179;
    const ray = (u: number, r: number, z: number): Point => [
      r * Math.sin(angle + u),
      10.87 + r * Math.cos(angle + u),
      z,
    ];
    const radius = 1.94 - Math.abs(i) * 0.069;
    quad(
      ray(-0.072, 0.82, 0.83),
      ray(0.072, 0.82, 0.83),
      ray(0.055, radius, 0.55),
      ray(-0.055, radius, 0.55),
      i % 2 ? jade : gold,
      0.58,
    );
    quad(
      ray(-0.056, radius - 0.12, 0.62),
      ray(0.056, radius - 0.12, 0.62),
      ray(0.055, radius, 0.57),
      ray(-0.055, radius, 0.57),
      plaster,
    );
  }
  disk(0, 11.89, 1.26, 0.36, gold);
  disk(0, 11.89, 1.31, 0.26, red);
  disk(0, 11.89, 1.34, 0.14, gold, 0.75);

  // Near foliage closes the gap between model and painted canopy.
  block(0, -21, 7, 17, 20.99, 27, 0x16312d);
  for (let i = 0; i < (low ? 145 : 272); i++) {
    const x = (random() - 0.5) * 26;
    const z = random() * 16;
    if (Math.abs(x) < 2 && z < 9) continue;
    plant(x, -0.08, z, 0.68 + random() * (Math.abs(x) > 6 ? 3.05 : 1.65), 10);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("tint", new Float32BufferAttribute(tints, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
