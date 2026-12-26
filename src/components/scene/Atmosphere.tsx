import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AIR_GLSL, U } from "./materials/uniforms";
import { BRAZIERS, PLATFORM_Y, TEMPLE_TOP } from "./geometry/pyramid";
import { stage } from "./stage";

function instancedQuads(count: number, attrs: Record<string, [number, (i: number) => number[]]>) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute("position", plane.attributes.position);
  g.setAttribute("uv", plane.attributes.uv);
  for (const [name, [size, fn]] of Object.entries(attrs)) {
    const data = new Float32Array(count * size);
    for (let i = 0; i < count; i++) data.set(fn(i), i * size);
    g.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
  }
  g.instanceCount = count;
  return g;
}

/** Layered mist sheets between the pyramid, the wheels and the tree line. */
export function Mist({ layers }: { layers: number }) {
  const { geometry, material } = useMemo(() => {
    // distance along the view bearing (negative = in front of the pyramid), height, width, tall
    const sheets = [
      [9.5, 1.5, 58, 5.2],
      [19, 2.6, 90, 7.5],
      [-12.5, 0.7, 44, 2.6],
      [32, 4.2, 130, 11],
      [14, 0.9, 70, 3.4],
    ];
    const geometry = instancedQuads(layers, { aSheet: [4, (i) => sheets[i]] });
    const material = new THREE.ShaderMaterial({
      uniforms: { ...U, uAz: { value: 0.6 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSheet;
        uniform float uAz;
        varying vec2 vUv;
        varying vec3 vWP;
        varying float vSeed;
        void main() {
          vUv = uv;
          vSeed = aSheet.x;
          vec3 right = vec3(cos(uAz), 0.0, -sin(uAz));
          vec3 back = vec3(-sin(uAz), 0.0, -cos(uAz));
          vWP = back * aSheet.x + right * position.x * aSheet.z;
          vWP.y = aSheet.y + position.y * aSheet.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWP;
        varying float vSeed;
        uniform sampler2D uNoise;
        uniform float uTime, uNight;
        ${AIR_GLSL}
        void main() {
          vec2 p = vec2(vUv.x * 2.2 + vSeed * 0.37, vUv.y * 0.5 + vSeed * 0.11);
          float a = texture2D(uNoise, p * 0.45 + vec2(uTime * 0.0045, 0.0)).r;
          float b = texture2D(uNoise, p * 1.3 - vec2(uTime * 0.008, uTime * 0.002)).g;
          float shape = smoothstep(0.32, 0.85, a * 0.65 + b * 0.45);
          float fade = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
          fade *= smoothstep(0.0, 0.2, vUv.x) * smoothstep(0.0, 0.2, 1.0 - vUv.x);
          vec3 col = airColor(normalize(vWP - cameraPosition)) * mix(1.12, 1.5, uNight);
          gl_FragColor = vec4(col, shape * fade * mix(vSeed < 0.0 ? 0.3 : 0.62, 0.45, uNight));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, [layers]);
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />;
}

/** Copal incense from the temple roof. */
export function Smoke({ puffs }: { puffs: number }) {
  const { geometry, material } = useMemo(() => {
    const geometry = instancedQuads(puffs, { aPhase: [1, (i) => [i / puffs]] });
    const material = new THREE.ShaderMaterial({
      uniforms: { ...U, uFrom: { value: new THREE.Vector3(0, TEMPLE_TOP + 0.05, 0) } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uFrom;
        uniform vec2 uParts[11];
        varying vec2 vUv;
        varying float vLife;
        varying float vSeed;
        varying vec3 vWP;
        void main() {
          vUv = uv;
          vSeed = aPhase;
          vLife = fract(uTime * 0.045 + aPhase);
          float t = vLife;
          vec3 c = uFrom;
          c.y += uParts[9].x + t * 5.2;
          c.x += t * t * 3.4 + sin(uTime * 0.3 + t * 7.0) * 0.32 * t;
          c.z += t * t * 1.2 + cos(uTime * 0.23 + t * 6.0) * 0.25 * t;
          float s = 0.35 + t * 2.7;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * s;
          vWP = c;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vLife;
        varying float vSeed;
        varying vec3 vWP;
        uniform sampler2D uNoise;
        uniform vec3 uSkyLight, uKeyColor;
        uniform float uTime, uFire;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float n = texture2D(uNoise, vUv * 0.35 + vSeed * 3.0 + vec2(0.0, -uTime * 0.015)).r;
          float n2 = texture2D(uNoise, vUv * 0.9 + vSeed * 5.0).g;
          float a = (1.0 - smoothstep(0.1, 0.95, r + (n - 0.5) * 0.7)) * smoothstep(0.22, 0.7, n * 0.6 + n2 * 0.5);
          a *= smoothstep(0.0, 0.07, vLife) * pow(1.0 - vLife, 1.3) * 0.85;
          vec3 col = vec3(0.75) * (uSkyLight * 1.3 + uKeyColor * 0.34) + vec3(1.0, 0.4, 0.12) * uFire * 0.55 * exp(-vLife * 9.0);
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, [puffs]);
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />;
}

export function Flames() {
  const ref = useRef<THREE.Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const geometry = instancedQuads(BRAZIERS.length * 2, {
      // Even instances are flames, odd ones their halo.
      aFlame: [4, (i) => [...BRAZIERS[Math.floor(i / 2)], i % 2]],
    });
    const material = new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aFlame;
        varying vec2 vUv;
        varying float vHalo;
        varying float vSeed;
        void main() {
          vUv = uv;
          vHalo = aFlame.w;
          vSeed = aFlame.x;
          vec4 mv = viewMatrix * vec4(aFlame.xyz, 1.0);
          vec2 size = mix(vec2(0.62, 1.05), vec2(3.6), vHalo);
          mv.xy += (position.xy + vec2(0.0, mix(0.45, 0.08, vHalo))) * size;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vHalo;
        varying float vSeed;
        uniform sampler2D uNoise;
        uniform float uTime, uFire;
        void main() {
          vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
          float n = texture2D(uNoise, vec2(p.x * 0.14 + vSeed, vUv.y * 0.2 - uTime * 0.42)).r - 0.5;
          float n2 = texture2D(uNoise, vec2(p.x * 0.34 + vSeed, vUv.y * 0.42 - uTime * 0.7)).g - 0.5;
          float x = p.x + (n * 1.0 + n2 * 0.6) * vUv.y;
          float w = 0.62 * pow(1.0 - vUv.y, 0.8) * smoothstep(-0.02, 0.14, vUv.y);
          float body = (1.0 - smoothstep(w * 0.25, w + 0.0001, abs(x))) * step(0.001, w);
          float heat = body * (1.0 - vUv.y * 0.6);
          vec3 flame = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.26), heat) * body * 1.5;
          float r = length(vUv - 0.5) * 2.0;
          float flick = 0.88 + 0.12 * sin(uTime * 9.0 + vSeed * 4.0);
          vec3 halo = vec3(1.0, 0.38, 0.1) * pow(max(1.0 - r, 0.0), 2.6) * 0.42 * flick;
          gl_FragColor = vec4(mix(flame, halo, vHalo) * uFire, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, []);
  useFrame(() => {
    if (ref.current) ref.current.visible = U.uFire.value > 0.01;
  });
  return <mesh ref={ref} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

/** One point cloud for three small lives: pollen by day, fireflies at dusk, sparks from the open terraces. */
export function Motes({ count }: { count: number }) {
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const kind = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const k = i % 5 === 0 ? 0 : i % 5 < 3 ? 1 : 2;
      const a = Math.random() * Math.PI * 2;
      if (k === 2) {
        const h = Math.random() * PLATFORM_Y;
        const half = 7.0 - h * 0.72;
        const side = Math.floor(Math.random() * 4) * (Math.PI / 2);
        const u = (Math.random() * 2 - 1) * half;
        pos.set([Math.cos(side) * half + Math.sin(side) * u, h, Math.sin(side) * half - Math.cos(side) * u], i * 3);
      } else {
        const r = 8 + Math.random() * 13;
        pos.set([Math.sin(a) * r, 0.4 + Math.random() * (k ? 2.6 : 5), Math.cos(a) * r], i * 3);
      }
      kind.set([k, Math.random()], i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aMote", new THREE.BufferAttribute(kind, 2));
    const material = new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec2 aMote;
        uniform float uTime, uNight, uOpen, uPixel;
        varying vec3 vCol;
        varying float vA;
        void main() {
          float ph = aMote.y * 6.283;
          vec3 p = position;
          float size;
          if (aMote.x < 0.5) {
            p += vec3(sin(uTime * 0.21 + ph), sin(uTime * 0.16 + ph * 2.0) * 0.6, cos(uTime * 0.18 + ph)) * 0.9;
            vCol = vec3(1.0, 0.86, 0.6);
            vA = (1.0 - uNight) * 0.3;
            size = 1.6;
          } else if (aMote.x < 1.5) {
            p += vec3(sin(uTime * 0.5 + ph) + sin(uTime * 0.23 + ph * 3.0), sin(uTime * 0.7 + ph * 2.0) * 0.5, cos(uTime * 0.43 + ph)) * 0.8;
            float blink = pow(max(sin(uTime * (0.9 + aMote.y * 0.8) + ph * 5.0), 0.0), 3.0);
            vCol = vec3(0.72, 1.0, 0.32);
            vA = blink * smoothstep(0.45, 0.85, uNight);
            size = 4.6;
          } else {
            float t = fract(uTime * (0.09 + aMote.y * 0.07) + aMote.y * 7.0);
            p.y += t * 5.0;
            p.xz *= 1.0 - t * 0.12;
            p.x += sin(uTime * 1.1 + ph + t * 5.0) * 0.3 * t;
            vCol = mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.26, 0.06), t);
            vA = uOpen * (1.0 - t) * smoothstep(0.0, 0.08, t) * 0.9;
            size = 2.6 * (1.0 - t * 0.6);
          }
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(size * uPixel * 24.0 / -mv.z, 1.0, 26.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vA;
        void main() {
          float r = length(gl_PointCoord * 2.0 - 1.0);
          float a = exp(-r * r * 5.0) * (1.0 - smoothstep(0.8, 1.0, r));
          gl_FragColor = vec4(vCol, a * vA);
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, [count]);
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

/** Column of light from the temple into the Milky Way: the World Tree's trunk. */
export function LightColumn() {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec3 to = cameraPosition - base;
            vec3 right = normalize(vec3(to.z, 0.0, -to.x));
            float w = mix(1.5, 5.0, uv.y);
            vec3 wp = base + right * position.x * w + vec3(0.0, uv.y * 42.0, 0.0);
            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform sampler2D uNoise;
          uniform float uOpen, uTime;
          void main() {
            float x = abs(vUv.x * 2.0 - 1.0);
            float n = texture2D(uNoise, vec2(vUv.x * 0.35, vUv.y * 0.5 - uTime * 0.02)).r;
            float n2 = texture2D(uNoise, vec2(vUv.x * 1.1, vUv.y * 0.22 - uTime * 0.035)).g;
            float core = exp(-x * x * 5.0) * (0.25 + n * n2 * 2.2);
            float fade = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.012, vUv.y);
            vec3 col = mix(vec3(1.0, 0.56, 0.2), vec3(0.42, 0.72, 0.86), smoothstep(0.0, 0.22, vUv.y));
            gl_FragColor = vec4(col * core * fade * (1.0 - smoothstep(0.7, 1.0, x)) * uOpen * 0.24, 1.0);
          }`,
      }),
    [],
  );
  useFrame(() => {
    if (!ref.current) return;
    ref.current.visible = U.uOpen.value > 0.02;
    ref.current.position.y = TEMPLE_TOP - 0.3 + U.uParts.value[9].x;
  });
  return (
    <mesh ref={ref} material={material} frustumCulled={false} renderOrder={3}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
}

/** Distant birds circling the wheels by day; they roost at dusk. */
export function Birds({ count }: { count: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const { geometry, material } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [0, 0, 0.16, 0, 0, -0.12, 0.5, 0, -0.02, 0.5, 0, -0.02, 0, 0, -0.12, 0.95, 0, -0.16, 0, 0, 0.16, -0.5, 0, -0.02, 0, 0, -0.12, -0.5, 0, -0.02, -0.95, 0, -0.16, 0, 0, -0.12],
        3,
      ),
    );
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seeds.set([Math.random(), Math.random(), Math.random(), i % 2], i * 4);
    g.setAttribute("aBird", new THREE.InstancedBufferAttribute(seeds, 4));
    g.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      uniforms: U,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 aBird;
        uniform float uTime, uNight;
        varying vec3 vWP;
        void main() {
          float a = uTime * (0.05 + aBird.w * 0.018) + aBird.w * 2.4 + aBird.x * 0.55;
          float r = 13.0 + aBird.y * 5.0;
          vec3 c = vec3(cos(a) * r - 4.0, 11.5 + aBird.z * 3.0 + sin(uTime * 0.3 + aBird.x * 9.0) * 0.6, sin(a) * r * 0.7 - 7.0);
          float glide = smoothstep(-0.2, 0.4, sin(uTime * 0.35 + aBird.y * 6.0));
          float flap = sin(uTime * 7.0 + aBird.x * 20.0) * glide * 0.75 + 0.12;
          vec3 p = position;
          p.y += abs(p.x) * flap * (0.6 + abs(p.x) * 0.5);
          vec2 fwd = vec2(-sin(a), cos(a) * 0.7);
          fwd = normalize(fwd);
          vec3 q = vec3(p.x * fwd.y + p.z * fwd.x, p.y, -p.x * fwd.x + p.z * fwd.y);
          vWP = c + q * 0.42 * (1.0 - smoothstep(0.35, 0.6, uNight));
          gl_Position = projectionMatrix * viewMatrix * vec4(vWP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWP;
        ${AIR_GLSL}
        void main() {
          gl_FragColor = vec4(applyAir(vec3(0.03, 0.035, 0.04), vWP), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { geometry: g, material };
  }, [count]);
  useFrame(() => {
    if (ref.current) ref.current.visible = stage.night < 0.6 && !stage.still;
  });
  return <mesh ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}
