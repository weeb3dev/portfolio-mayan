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
    // Carve nested convex outlines into the face. A deep cut and a fine bevel
    // catch different light as the camera crosses the front of the shrine.
    type Outline = [number, number][];
    function carve(path: Outline, depth: number, color: number, s = 1) {
      const cx = path.reduce((sum, [u]) => sum + u, 0) / path.length;
      const cy = path.reduce((sum, [, v]) => sum + v, 0) / path.length;
      const point = ([u, v]: number[], shrink: number, dz: number): Point => [
        x + s * (u + (cx - u) * shrink) * scale,
        y + (v + (cy - v) * shrink) * scale,
        z + (depth + dz) * scale,
      ];
      const loop = s > 0 ? path : [...path].reverse();
      for (const [i, a] of loop.entries()) {
        const b = loop[(i + 1) % loop.length];
        quad(
          point(a, 0, -0.16),
          point(b, 0, -0.16),
          point(b, 0, -0.045),
          point(a, 0, -0.045),
          color,
          0.35,
        );
        quad(point(a, 0, -0.045), point(b, 0, -0.045), point(b, 0.23, 0), point(a, 0.23, 0), color);
        const centre = point([cx, cy], 0, 0.03);
        quad(point(a, 0.23, 0), point(b, 0.23, 0), centre, centre, color);
      }
    }
    carve(
      [
        [-0.42, 0],
        [0.42, 0],
        [0.78, 0.47],
        [0.74, 1.02],
        [0, 1.34],
        [-0.74, 1.02],
        [-0.78, 0.47],
      ],
      0.14,
      shadow,
    );
    carve(
      [
        [-0.41, 0.02],
        [0.41, 0.02],
        [0.57, 0.26],
        [0, 0.54],
        [-0.57, 0.26],
      ],
      0.28,
      jade,
    );
    carve(
      [
        [-0.27, 0.09],
        [0.27, 0.09],
        [0.44, 0.26],
        [0, 0.42],
        [-0.44, 0.26],
      ],
      0.36,
      dark,
    );
    carve(
      [
        [-0.32, 0.21],
        [0, 0.13],
        [0.32, 0.21],
        [0, 0.25],
      ],
      0.42,
      gold,
    );
    for (const s of [-1, 1]) {
      carve(
        [
          [0.58, 0.06],
          [0.8, 0.19],
          [0.93, 0.59],
          [0.64, 0.63],
          [0.49, 0.33],
        ],
        0.22,
        jade,
        s,
      );
      carve(
        [
          [0.22, 0.45],
          [0.52, 0.24],
          [0.72, 0.53],
          [0.46, 0.77],
        ],
        0.35,
        jade,
        s,
      );
      carve(
        [
          [0.13, 0.65],
          [0.38, 0.48],
          [0.62, 0.63],
          [0.6, 0.92],
          [0.22, 0.94],
        ],
        0.32,
        dark,
        s,
      );
      carve(
        [
          [0.12, 0.71],
          [0.61, 0.91],
          [0.79, 1.17],
          [0.53, 1.21],
          [0.1, 0.95],
        ],
        0.42,
        jade,
        s,
      );
      carve(
        [
          [0.11, 0.79],
          [0.64, 1.07],
          [0.56, 1.13],
          [0.12, 0.91],
        ],
        0.46,
        gold,
        s,
      );
      carve(
        [
          [0.05, 0.33],
          [0.42, 0.28],
          [0.55, 0.39],
          [0.19, 0.51],
        ],
        0.45,
        red,
        s,
      );
      carve(
        [
          [0.34, 0.07],
          [0.43, 0.29],
          [0.3, 0.3],
        ],
        0.47,
        plaster,
        s,
      );
      carve(
        [
          [0.2, 0.65],
          [0.36, 0.56],
          [0.58, 0.7],
          [0.55, 0.78],
        ],
        0.39,
        gold,
        s,
      );
      carve(
        [
          [0.25, 0.65],
          [0.37, 0.61],
          [0.52, 0.72],
        ],
        0.425,
        dark,
        s,
      );
      const ear = x + scale * s * 0.85;
      disk(ear, y + scale * 0.66, z + scale * 0.25, scale * 0.235, gold);
      disk(ear, y + scale * 0.66, z + scale * 0.28, scale * 0.175, red);
      disk(ear, y + scale * 0.66, z + scale * 0.33, scale * 0.094, jade);
      disk(x + scale * s * 0.13, y + scale * 0.5, z + scale * 0.57, scale * 0.1, gold);
    }
    carve(
      [
        [0, 0.67],
        [0.31, 1.05],
        [0, 1.32],
        [-0.31, 1.05],
      ],
      0.4,
      red,
    );
    carve(
      [
        [0, 0.37],
        [0.19, 0.5],
        [0.09, 0.94],
        [-0.09, 0.94],
        [-0.19, 0.5],
      ],
      0.56,
      jade,
    );
  }
  // Mirror the stepped fret on the doorposts and at the foot of the stair.
  function fret(s: number, x: number, y: number, z: number, k: number) {
    block(s * x, y, z, k, k * 0.92, 0.14, shadow, 0.05);
    block(s * x, y + 0.05, z + 0.05, k * 0.86, k * 0.78, 0.14, jade, 0.035);
    const strokes = [
      [0, 0, 6, 1],
      [0, 1, 1, 4],
      [1, 4, 5, 1],
      [5, 2, 1, 2],
      [2, 2, 3, 1],
    ];
    for (const [u, v, w, h] of strokes) {
      const unit = k * 0.118;
      block(
        s * (x + (u + w / 2 - 3) * unit),
        y + (0.16 + v * 0.118) * k,
        z + 0.135,
        w * unit,
        h * unit,
        0.1,
        gold,
        0.012,
      );
    }
  }
  for (const s of [-1, 1]) {
    fret(s, 1.63, 7.79, 2.14, 0.84);
    block(s * 1.45, 0, 7.8, 1.37, 1.02, 1.23, stone);
    fret(s, 1.45, 0.02, 8.42, 1.1);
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
    const h = 1.42 - Math.abs(i) * 0.24;
    block(i * 0.46, 10.27, 0.53, 0.28, h, 0.88, stone, 0.03);
    block(i * 0.46, 10.24 + h, 0.53, 0.51, 0.14, 1, red);
  }
  mask(0, 10.26, 1, 1.36);
  disk(0, 11.89, 1.62, 0.26, gold);
  disk(0, 11.89, 1.68, 0.16, red);
  disk(0, 11.89, 1.72, 0.1, gold, 0.75);

  // Dark ground below the canopy.
  block(0, -21, 7, 17, 20.99, 27, 0x16312d);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("tint", new Float32BufferAttribute(tints, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
