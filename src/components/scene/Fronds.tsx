import { useEffect, useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type IUniform } from "three";
import { light, shared } from "./atmosphere";
import { randomStream } from "./sanctuary";

// Every leaf is one bent strip. The fragment shader cuts the outline, so edges stay
// smooth at any size and no leaf texture is downloaded.
function jungle(low: boolean) {
  const random = randomStream(71);
  const positions: number[] = [],
    leaf: number[] = [],
    grow: number[] = [],
    indices: number[] = [];

  // Lines from each guardian's eyes to the camera, along its whole sweep.
  const sightlines: { face: number; rx: number; ry: number; rz: number; length: number }[] = [];
  for (const face of [-1.87, -1.03, 1.03, 1.87]) {
    for (let k = 0; k <= 8; k++) {
      const orbit = 0.57 - k * 0.0975;
      for (const far of [30.5, 48.5]) {
        const rx = Math.sin(orbit) * far - face,
          ry = 5 + k * 0.53,
          rz = Math.cos(orbit) * far - 8.5;
        sightlines.push({ face, rx, ry, rz, length: rx * rx + ry * ry + rz * rz });
      }
    }
  }
  const hides = (x: number, y: number, z: number) => {
    if (z < 8.4) return false;
    const py = y - 0.7,
      pz = z - 8.5;
    for (const { face, rx, ry, rz, length } of sightlines) {
      const px = x - face;
      const t = (px * rx + py * ry + pz * rz) / length;
      if (t <= 0 || t >= 1) continue;
      const dx = px - rx * t,
        dy = py - ry * t,
        dz = pz - rz * t;
      if (dx * dx + dy * dy + dz * dz < 0.62 * 0.62) return true;
    }
    return false;
  };

  function plant(x: number, y: number, z: number, size: number, blades: number, joints: number) {
    const palm = size > 0.7 && random() < 0.24;
    for (let i = 0; i < blades; i++) {
      const angle = random() * 2 * Math.PI;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const radius = size * (0.34 + random() * 0.86);
      const height = size * (0.34 + random() * 0.56);
      const half = palm ? 0.12 + radius * 0.26 : radius * (0.075 + random() * 0.085);
      const seed = random() * 0.98;
      let blocked = false;
      for (let t = 0.2; y < 0 && t <= 1.01 && !blocked; t += 0.1) {
        const rise = y + height * t * (2.6 - 2.1 * t);
        for (const s of [-half, 0, half])
          blocked ||= hides(x + radius * dx * t + s * dz, rise, z + radius * dz * t - s * dx);
      }
      if (blocked) continue;
      for (let j = 0; j <= joints; j++) {
        const t = j / joints;
        const n = positions.length / 3;
        for (const s of [-1, 1]) {
          positions.push(
            x + radius * dx * t + s * dz * half,
            y + height * t * (2.6 - 2.1 * t) - half * 0.3,
            z + radius * dz * t - s * dx * half,
          );
          leaf.push(s, t, seed + (palm ? 1 : 0));
          grow.push(angle, (height * (2.6 - 4.2 * t)) / radius, size);
        }
        if (j) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
      }
    }
  }

  // Plants on the sightline from the camera to the stair stay ankle high.
  const open = (x: number, z: number) => {
    const angle = Math.atan2(x, z - 5.5);
    return angle > -0.36 && angle < 0.62;
  };
  for (let i = 0; i < (low ? 138 : 268); i++) {
    const x = (random() - 0.5) * 26;
    const z = random() * 16;
    const tall = random();
    // The road stays clear, and nothing grows inside the walls.
    if (Math.abs(x) < 2 || (Math.abs(x) < 6.2 && z < 6)) continue;
    const reach = Math.abs(x) > 6 ? 3.05 : open(x, z) ? 0.36 : 1.2;
    plant(x, -0.08, z, 0.68 + tall * reach, 10, low ? 4 : 6);
  }
  // Tall screens see the road run on towards the viewer.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const x = 1.65 + Math.pow(random(), 1.25) * (s > 0 ? 8.5 : 5.5);
      const size = 0.34 + Math.min(1.5, (x - 1.65) * (0.25 + random() * 0.24));
      plant(s * x, -0.08, 11.5 + random() * 13, size, 8, low ? 4 : 5);
    }
    // The sweep starts well to the right, so the near ground is planted along its arc.
    for (let i = 0; i < 40; i++) {
      const angle = s > 0 ? 0.1 + random() * 0.6 : -0.08 - random() * 0.35;
      const far = 21 + random() * 15;
      const x = Math.sin(angle) * far;
      if (Math.abs(x) < 2.3) continue;
      plant(x, -0.08, Math.cos(angle) * far, 0.55 + random() * 0.95, 7, low ? 4 : 5);
    }
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const half = (13.7 - i) / 2;
        const x = 1.75 + random() * (half - 1.9);
        plant(s * x, i * 0.8 + 0.8, half - 0.55, 0.18 + random() * 0.38, 9, 3);
      }
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("leaf", new Float32BufferAttribute(leaf, 3))
    .setAttribute("grow", new Float32BufferAttribute(grow, 3))
    .setIndex(indices);
}

const vertex =
  shared +
  light +
  `
  attribute vec3 leaf, grow;
  varying vec3 vLeaf, vPos, vNormal, vAcross;
  varying float vSun;
  void main() {
    vLeaf = leaf;
    vPos = position;
    vec3 along = normalize(vec3(cos(grow.x), grow.y, sin(grow.x)));
    vAcross = vec3(sin(grow.x), 0., -cos(grow.x));
    vNormal = cross(along, vAcross);
    vNormal *= sign(vNormal.y + .0001);
    vSun = sunlit(position + vec3(0.,.3,0.));
    vec3 p = position;
    float wind = sin(time*1.3 + grow.x + p.z*.28 + p.x*.2) + .38*sin(time*2.7 + p.x);
    p.xy += vec2(.05,.02) * leaf.y * leaf.y * wind * grow.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }
`;

const fragment =
  shared +
  light +
  `
  varying vec3 vLeaf, vPos, vNormal, vAcross;
  varying float vSun;
  void main() {
    float s = abs(vLeaf.x), t = clamp(vLeaf.y, 0., 1.);
    float palm = step(1., vLeaf.z);
    float seed = fract(vLeaf.z);

    // Slanted barbs: narrow tears on broad leaves, full gaps between palm leaflets.
    float barb = t * mix(7., 17., palm) - s * mix(1.1, 3.4, palm) + seed * 9.;
    float slot = abs(fract(barb) - .5);
    float outline = 2.42 * pow(t, .6) * pow(max(0., 1. - t), .75);
    outline *= 1. - (1. - palm) * .16 * smoothstep(.3, .5, slot);
    float inside = outline - s;
    float along = s / max(outline, .01);
    float gap = mix(.5 - .1 * smoothstep(.62, 1., along) * step(.45, seed), .5 - .36 * pow(along, .8), palm);
    float cut = min(inside / max(fwidth(vLeaf.x), .0001),
      (gap - slot) / max(fwidth(barb), .0001) + step(.4999, gap) * 9.);
    cut = max(cut, (.05 - s) / max(fwidth(vLeaf.x), .0001));
    float alpha = clamp(cut + .5, 0., 1.);
    if (alpha < .1) discard;

    // Folded along the midrib, so each half catches a different light.
    float side = smoothstep(-.06, .06, vLeaf.x);
    vec3 n = normalize(normalize(vNormal) + vAcross * (side - .5) * 1.1);
    vec3 green = mix(vec3(.1,.29,.225), vec3(.34,.62,.34), side);
    green *= .84 + .3 * seed;
    green *= 1. - .34 * smoothstep(.55, 1., along) * (1. - palm);
    green *= 1. + .16 * (.5 - slot) * smoothstep(.05, .3, s);
    float rib = 1. - smoothstep(.03, .075, s + .03 * t);
    green = mix(green, vec3(.52,.68,.38), rib * .4);

    vec3 ray = sunRay();
    float facing = dot(n, ray);
    float key = max(0., facing) + .34 * max(0., -facing);
    vec3 color = illuminate(green, n, key * mix(1., vSun, .85 * (1. - night)));
    // Light barely reaches the leaf bases and the floor of the thicket.
    color *= mix(.3, 1., smoothstep(0., .55, t)) * mix(.45, 1.06, smoothstep(0., 1.5, vPos.y + .9*portrait));
    color *= 1. - .54 * smoothstep(9., 15., vPos.z) * (1. - .6 * portrait);
    color += torchlight(vPos, 0.) * green * 1.6;
    gl_FragColor = vec4(valley(color, vPos.y), alpha);
  }
`;

export function Fronds({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const geometry = useMemo(() => jungle(low), [low]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        args={[{ uniforms }]}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={DoubleSide}
        alphaToCoverage
      />
    </mesh>
  );
}
