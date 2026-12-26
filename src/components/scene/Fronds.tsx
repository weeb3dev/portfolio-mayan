import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type IUniform } from "three";
import { randomStream } from "./sanctuary";

// Each strip carries either a split palm or a broad banana leaf from one cutout atlas.
function grove(low: boolean) {
  const random = randomStream(71);
  const positions: number[] = [],
    uv: number[] = [],
    shade: number[] = [],
    indices: number[] = [];
  const joints = low ? 4 : 6;
  function plant(x: number, y: number, z: number, size: number, blades: number) {
    const broad = random() > 0.74;
    for (let i = 0; i < blades; i++) {
      const angle = random() * 2 * Math.PI;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const height = size * (0.45 + random() * 0.55);
      const radius = size * (0.48 + random() * 0.73);
      const width = size * (broad ? 0.115 : 0.218);
      const light = (0.46 + random() * 0.53) * Math.min(1, Math.max(0.35, 1.9 - z * 0.095));
      for (let j = 0; j <= joints; j++) {
        const t = j / joints;
        const n = positions.length / 3;
        for (const s of [-1, 1]) {
          positions.push(
            x + radius * dx * t + s * dz * width,
            y + height * t * (2.42 - 1.61 * t) + s * dx * width * 0.54,
            z + radius * dz * t - s * dx * width,
          );
          uv.push((broad ? 0.75 : 0.25) + 0.247 * s, t);
          shade.push(light * (0.13 + t * (1.76 - t * 0.9)), angle, size);
        }
        if (j) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
      }
    }
  }
  for (let i = 0; i < (low ? 76 : 135); i++) {
    const x = (random() - 0.5) * 27;
    const z = 4 + random() * 12;
    if (Math.abs(x) < 2.5 && z < 11) continue;
    plant(x, -0.18, z, 1.14 + random() * (Math.abs(x) > 6 ? 2.75 : 1.17), 8);
  }
  for (const s of [-1, 1]) {
    plant(s * 8.3, -0.2, 9.5, 4.75, 9);
    plant(s * 3.4, -0.1, 16.3, 3.62, 8);
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const x = 1.75 + random() * (4.95 - i * 0.5);
        plant(s * x, i * 0.8 + 0.78, 6.28 - i * 0.5, 0.13 + random() * 0.28, 5);
      }
    }
  }
  // The taller portrait crop sees the near edge of the floor at dusk.
  for (const side of [-1, 1]) {
    plant(side * 2.3, -0.2, 19.7, 2.9, 9);
    plant(side * 1.1, -0.2, 20.4, 1.7, 7);
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("uv", new Float32BufferAttribute(uv, 2))
    .setAttribute("shade", new Float32BufferAttribute(shade, 3))
    .setIndex(indices);
}

const vertex = `
  uniform float time;
  attribute vec3 shade;
  varying vec2 leaf;
  varying float light;
  void main() {
    leaf = uv;
    light = shade.x;
    vec3 p = position;
    float wind = sin(time*1.3 + shade.y + p.z*.28) + .38*sin(time*2.7 + p.x);
    p.xy += vec2(.056,.023) * uv.y * uv.y * wind * shade.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }
`;

const fragment = `
  uniform sampler2D fronds;
  uniform float dusk, night;
  varying vec2 leaf;
  varying float light;
  void main() {
    vec4 blade = texture2D(fronds,leaf);
    if (blade.a < .36) discard;
    vec3 base = mix(vec3(.015,.074,.076), vec3(.004,.022,.052), night);
    vec3 rim = mix(mix(vec3(.3,.67,.35),vec3(.53,.29,.19),dusk), vec3(.03,.31,.37),night);
    gl_FragColor = vec4(base + blade.g * light * rim, 1.);
  }
`;

export function Fronds({ low, uniforms }: { low: boolean; uniforms: Record<string, IUniform> }) {
  const geometry = useMemo(() => grove(low), [low]);
  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        args={[{ uniforms }]}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={DoubleSide}
      />
    </mesh>
  );
}
