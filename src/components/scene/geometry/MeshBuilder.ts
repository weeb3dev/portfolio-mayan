import * as THREE from "three";

export type V3 = readonly [number, number, number];

/** Surface kinds understood by the stone shader. */
export const KIND = { masonry: 0, carved: 1, floor: 2, ember: 3 } as const;

export type SurfaceOpts = {
  kind?: number;
  /** Occlusion at the quad's first edge (a–b) and second edge (d–c). */
  ao?: number | [number, number];
  /** Night seam light at the first and second edge. */
  seam?: number | [number, number];
  /** [cell, phase]: maps the quad's 0–1 square onto one atlas cell. */
  glyph?: { cell: number; phase: number; uv?: readonly [number, number][] };
};

const pair = (v: number | [number, number] | undefined, d: number): [number, number] =>
  v === undefined ? [d, d] : typeof v === "number" ? [v, v] : v;

/**
 * Accumulates flat-shaded quads with the per-vertex data the stone shader needs, so a whole
 * model stays in one draw call. `part` selects which moving section a vertex belongs to.
 */
export class MeshBuilder {
  private pos: number[] = [];
  private nrm: number[] = [];
  private data: number[] = [];
  private glyph: number[] = [];
  private idx: number[] = [];
  part = 0;
  transform: ((p: V3) => V3) | null = null;

  quad(a: V3, b: V3, c: V3, d: V3, opts: SurfaceOpts = {}) {
    if (this.transform) {
      const t = this.transform;
      a = t(a);
      b = t(b);
      c = t(c);
      d = t(d);
    }
    // Diagonals give a stable normal even when one edge collapses to a point.
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;

    const base = this.pos.length / 3;
    const [ao0, ao1] = pair(opts.ao, 1);
    const [s0, s1] = pair(opts.seam, 0);
    const kind = opts.kind ?? KIND.masonry;
    const uv = opts.glyph?.uv ?? [[0, 0], [1, 0], [1, 1], [0, 1]];
    const verts = [a, b, c, d];
    for (let i = 0; i < 4; i++) {
      this.pos.push(...verts[i]);
      this.nrm.push(nx, ny, nz);
      const first = i < 2;
      this.data.push(this.part, first ? ao0 : ao1, kind, first ? s0 : s1);
      if (opts.glyph) this.glyph.push(uv[i][0], uv[i][1], opts.glyph.cell, opts.glyph.phase);
      else this.glyph.push(0, 0, -1, 0);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, opts: SurfaceOpts = {}, bottom = false) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], opts);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], opts);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], opts);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], opts);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], { ...opts, ao: 1 });
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], opts);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("aData", new THREE.Float32BufferAttribute(this.data, 4));
    g.setAttribute("aGlyph", new THREE.Float32BufferAttribute(this.glyph, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Quarter turns about Y, used to repeat one side of the pyramid four times. */
export function quarterTurn(n: number): (p: V3) => V3 {
  const c = [1, 0, -1, 0][n];
  const s = [0, 1, 0, -1][n];
  return ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
}
