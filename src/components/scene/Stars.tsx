import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { U } from "./materials/uniforms";
import { BAND, BAND_AXIS, stage } from "./stage";

const RADIUS = 100;

/** [right ascension in hours, declination in degrees, size, warmth] for the winter sky around Orion. */
const NAMED: [number, number, number, number][] = [
  [5.919, 7.41, 1.0, 1], // Betelgeuse
  [5.242, -8.2, 1.05, 0], // Rigel
  [5.419, 6.35, 0.75, 0.1], // Bellatrix
  [5.533, -0.3, 0.72, 0.1], // Mintaka
  [5.604, -1.2, 0.78, 0.1], // Alnilam
  [5.679, -1.94, 0.78, 0.1], // Alnitak
  [5.796, -9.67, 0.75, 0.1], // Saiph
  [4.599, 16.51, 0.9, 0.9], // Aldebaran
  [6.752, -16.72, 1.35, 0], // Sirius
  [7.655, 5.22, 0.95, 0.3], // Procyon
  [3.791, 24.1, 0.55, 0], // Pleiades: Tzab, the rattlesnake's rattle
  [3.819, 24.05, 0.42, 0],
  [3.748, 24.11, 0.42, 0],
  [3.763, 24.37, 0.42, 0],
  [3.772, 23.95, 0.4, 0],
  [3.754, 24.47, 0.38, 0],
];
/** The three hearthstones of creation in Maya tradition: Alnitak, Saiph and Rigel. */
const HEARTH = [5, 6, 1];

const SKY_AZ = 0.78;
const SKY_ALT = 0.62;

function placeNamed(ra: number, dec: number) {
  const a = -(ra - 5.6) * 15 * THREE.MathUtils.DEG2RAD;
  const d = (dec + 1) * THREE.MathUtils.DEG2RAD;
  const v = new THREE.Vector3(-Math.sin(a) * Math.cos(d), Math.sin(d), -Math.cos(a) * Math.cos(d));
  v.x *= -1;
  return v
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.45)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), SKY_ALT)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), SKY_AZ);
}

const VERT = /* glsl */ `
attribute vec4 aStar;
uniform float uTime, uNight, uPixel, uStarScale;
uniform vec3 uMoonDir;
varying vec3 vCol;
varying float vBig;
varying float vA;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 dir = normalize(wp.xyz - cameraPosition);
  // Low stars shine through more air, so they flicker harder and in colour.
  float low = 1.0 - smoothstep(0.05, 0.75, dir.y);
  float t = uTime * aStar.z;
  float s1 = sin(t + aStar.y * 6.283);
  float s2 = sin(t * 2.37 + aStar.y * 17.0);
  float s3 = sin(t * 0.43 + aStar.y * 41.0);
  float tw = 0.5 + 0.5 * (s1 * 0.5 + s2 * 0.3 + s3 * 0.2);
  float depth = mix(0.5, 0.88, low);
  float bright = 1.0 - depth + depth * tw * 1.7;

  // Brightest first as the sky darkens.
  float appear = smoothstep(0.75 - aStar.x * 0.5, 1.0 - aStar.x * 0.35, uNight);
  float moonWash = 1.0 - 0.7 * smoothstep(0.93, 1.0, dot(dir, uMoonDir));
  vA = bright * appear * moonWash * smoothstep(0.0, 0.16, dir.y) * mix(0.72, 1.0, min(aStar.x * 1.4, 1.0));

  vec3 cool = vec3(0.68, 0.8, 1.0), warm = vec3(1.0, 0.74, 0.48);
  vCol = mix(cool, warm, aStar.w);
  vCol += low * 0.35 * vec3(s2, s3, -s2);
  vBig = smoothstep(0.62, 1.0, aStar.x);
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_PointSize = (1.9 + aStar.x * 4.2 + vBig * 15.0 * (0.75 + 0.35 * tw)) * uPixel * uStarScale;
}
`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vBig;
varying float vA;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  float dot1 = 1.0 - smoothstep(0.35, 1.0, r);
  float core = exp(-r * r * 70.0) * 1.5 + exp(-r * r * 9.0) * 0.3;
  float spike = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.2) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 4.2);
  float a = mix(dot1, (core + spike * 0.5) * (1.0 - smoothstep(0.75, 1.0, r)), vBig);
  gl_FragColor = vec4(vCol, a * vA);
  #include <colorspace_fragment>
}
`;

function buildStars(count: number) {
  const pos = new Float32Array((count + NAMED.length) * 3);
  const star = new Float32Array((count + NAMED.length) * 4);
  const v = new THREE.Vector3();
  const across = BAND.clone().cross(BAND_AXIS);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    if (i % 5 < 2) {
      // Two in five crowd into the Milky Way, which gives it grain instead of smoke.
      const lon = Math.random() * Math.PI - 0.5;
      const lat = (Math.random() + Math.random() + Math.random() - 1.5) * 0.3;
      v.copy(BAND_AXIS).multiplyScalar(Math.cos(lon)).addScaledVector(across, -Math.sin(lon)).addScaledVector(BAND, lat);
      v.normalize().multiplyScalar(RADIUS);
    } else {
      const y = Math.random() * 1.15 - 0.15;
      const h = Math.sqrt(Math.max(0, 1 - y * y));
      v.set(Math.cos(a) * h, y, Math.sin(a) * h).multiplyScalar(RADIUS);
    }
    v.toArray(pos, i * 3);
    // Steep magnitude curve: many faint, very few bright.
    star.set([Math.pow(Math.random(), 4) * 0.8, Math.random(), 1.2 + Math.random() * 2.6, Math.pow(Math.random(), 1.6)], i * 4);
  }
  NAMED.forEach(([ra, dec, size, warm], k) => {
    const i = count + k;
    placeNamed(ra, dec).multiplyScalar(RADIUS).toArray(pos, i * 3);
    star.set([size * 0.95, Math.random(), 1.6 + Math.random() * 1.2, warm], i * 4);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aStar", new THREE.BufferAttribute(star, 4));
  return g;
}

function Meteor() {
  const ref = useRef<THREE.Mesh>(null);
  const shot = useRef({ next: 3, start: -10, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uLife: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform float uLife;
          void main(){ float w = 1.0 - abs(vUv.y * 2.0 - 1.0); float a = pow(vUv.x, 2.5) * w * w * uLife;
          gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * 1.4, a); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useFrame(({ camera }) => {
    const m = ref.current;
    if (!m) return;
    const s = shot.current;
    const t = stage.time;
    if (stage.night > 0.92 && !stage.still && t > s.next) {
      s.start = t;
      s.next = t + 6 + Math.random() * 7;
      const az = camera.rotation.y + (Math.random() - 0.5) * 0.9;
      const alt = 0.42 + Math.random() * 0.25;
      s.from.set(-Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)).multiplyScalar(90);
      const sway = Math.random() < 0.5 ? -1 : 1;
      s.dir.set(Math.cos(az) * sway, -0.55 - Math.random() * 0.3, -Math.sin(az) * sway).normalize();
    }
    const life = (t - s.start) / 0.95;
    m.visible = life >= 0 && life < 1;
    if (!m.visible) return;
    m.position.copy(s.from).addScaledVector(s.dir, life * 34);
    const z = m.position.clone().sub(camera.position).normalize().negate();
    const y = z.clone().cross(s.dir).normalize();
    m.matrix.makeBasis(s.dir, y, y.clone().cross(s.dir).negate());
    m.quaternion.setFromRotationMatrix(m.matrix);
    material.uniforms.uLife.value = Math.sin(Math.min(1, life) * Math.PI);
  });

  return (
    <mesh ref={ref} material={material} visible={false} frustumCulled={false}>
      <planeGeometry args={[11, 0.16]} />
    </mesh>
  );
}

export function Stars({ count }: { count: number }) {
  const group = useRef<THREE.Group>(null);
  const lines = useRef<THREE.LineBasicMaterial>(null);
  const geometry = useMemo(() => buildStars(count), [count]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...U, uStarScale: { value: 1 } },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const hearth = useMemo(() => {
    const pts = HEARTH.map((i) => placeNamed(NAMED[i][0], NAMED[i][1]).multiplyScalar(RADIUS - 1));
    return new THREE.BufferGeometry().setFromPoints([pts[0], pts[1], pts[1], pts[2], pts[2], pts[0]]);
  }, []);

  useFrame(({ camera, size }) => {
    if (!group.current) return;
    group.current.visible = stage.night > 0.02;
    group.current.position.copy(camera.position);
    group.current.rotation.y = stage.time * 0.0016;
    material.uniforms.uStarScale.value = THREE.MathUtils.clamp(size.height / 900, 0.8, 1.25);
    if (lines.current) lines.current.opacity = Math.max(0, stage.night - 0.7) * 1.1 * (0.75 + 0.25 * Math.sin(stage.time * 0.7));
  });

  return (
    <>
      <group ref={group}>
        <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-9} />
        <lineSegments geometry={hearth} frustumCulled={false} renderOrder={-9}>
          <lineBasicMaterial ref={lines} color="#8fd8c0" transparent opacity={0} depthWrite={false} />
        </lineSegments>
      </group>
      <Meteor />
    </>
  );
}
