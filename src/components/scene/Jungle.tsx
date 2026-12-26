import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  buildClump,
  buildPalm,
  createFoliageMaterial,
  createGroundMaterial,
  createLeafTexture,
  createPalmMaterial,
} from "./materials/foliage";
import { stage } from "./stage";

type Tree = { x: number; y: number; z: number; scale: number; tint: THREE.Color };

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Bearing of the opening shot, in the same convention as the camera path. */
const VIEW_AZ = 0.6;

function plant(near: number, far: number) {
  const rand = seeded(20121221);
  const palette = ["#4c6b2b", "#5b7a30", "#3e5f2c", "#6f8436", "#36552d", "#7d8a3c"].map((c) => new THREE.Color(c));
  const make = (r: number, a: number, h: number, scale: number): Tree => ({
    x: Math.sin(a) * r,
    y: h,
    z: Math.cos(a) * r,
    scale,
    tint: palette[Math.floor(rand() * palette.length)].clone().multiplyScalar(0.75 + rand() * 0.5),
  });

  const front: Tree[] = [];
  while (front.length < near) {
    const a = rand() * Math.PI * 2;
    const r = 15 + rand() * 13;
    const off = Math.abs(THREE.MathUtils.euclideanModulo(a - VIEW_AZ + Math.PI, Math.PI * 2) - Math.PI);
    // Keep the corridor between camera and pyramid open.
    if (off < 0.62) continue;
    if (Math.abs(Math.sin(a) * r) < 3 && Math.cos(a) > 0) continue;
    const s = 1.1 + rand() * 1.5;
    front.push(make(r, a, s * (0.75 + rand() * 0.8), s));
  }
  // Low scrub breaking up the plaza edge; short enough to stay out of the view.
  for (let i = 0; i < near * 0.4; i++) {
    const a = VIEW_AZ + (rand() - 0.5) * 2.6;
    const r = 11.5 + rand() * 5.5;
    if (Math.abs(Math.sin(a) * r) < 2.4) continue;
    const s = 0.22 + rand() * rand() * 0.55;
    front.push(make(r, a, s * 0.45, s));
  }
  const back: Tree[] = [];
  while (back.length < far) {
    const a = rand() * Math.PI * 2;
    const off = Math.abs(THREE.MathUtils.euclideanModulo(a - VIEW_AZ + Math.PI, Math.PI * 2) - Math.PI);
    if (off < 1.15) continue;
    const r = 27 + Math.pow(rand(), 1.4) * 62;
    const s = 1.9 + rand() * 2.4;
    back.push(make(r, a, s * 0.55 + rand() * 1.6, s));
  }
  return { front, back };
}

function Clumps({ trees, geometry, material }: { trees: Tree[]; geometry: THREE.BufferGeometry; material: THREE.Material }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, trees.length);
    const o = new THREE.Object3D();
    trees.forEach((t, i) => {
      o.position.set(t.x, t.y, t.z);
      o.scale.set(t.scale, t.scale * 0.95, t.scale);
      o.rotation.y = i * 2.4;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, t.tint);
    });
    m.frustumCulled = false;
    return m;
  }, [trees, geometry, material]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
}

/** Palms held in camera space: they frame the first shot and slide away as the page moves. */
function Foreground() {
  const rig = useRef<THREE.Group>(null);
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const material = useMemo(createPalmMaterial, []);
  const leftGeo = useMemo(() => buildPalm(9, 30, 91, 2.9), []);
  const rightGeo = useMemo(() => buildPalm(7, 28, 417, 2.6), []);

  useFrame(({ camera }) => {
    const g = rig.current;
    if (!g || !left.current || !right.current) return;
    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);
    const cam = camera as THREE.PerspectiveCamera;
    const h = Math.tan((cam.fov * THREE.MathUtils.DEG2RAD) / 2) * 5;
    const w = h * cam.aspect;
    const out = THREE.MathUtils.smoothstep(stage.s, 0.1, 1.1);
    const narrow = cam.aspect < 0.8;
    left.current.position.set(-w * (narrow ? 0.7 : 0.82) - out * 1.4, -h * 1.1 - out * 0.9, -5);
    right.current.position.set(w * (narrow ? 0.95 : 0.98) + out * 1.2, -h * 1.2 - out * 0.7, -5);
    g.visible = out < 0.999;
  });

  return (
    <group ref={rig}>
      <mesh ref={left} geometry={leftGeo} material={material} scale={0.95} frustumCulled={false} />
      <mesh ref={right} geometry={rightGeo} material={material} scale={0.75} frustumCulled={false} />
    </group>
  );
}

export function Jungle({ near, far, cards }: { near: number; far: number; cards: number }) {
  const { front, back } = useMemo(() => plant(near, far), [near, far]);
  const material = useMemo(() => createFoliageMaterial(createLeafTexture()), []);
  const nearGeo = useMemo(() => buildClump(cards, 0.42), [cards]);
  const farGeo = useMemo(() => buildClump(Math.round(cards * 0.42), 0.58), [cards]);
  const ground = useMemo(createGroundMaterial, []);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} material={ground} receiveShadow>
        <circleGeometry args={[120, 48]} />
      </mesh>
      <Clumps trees={front} geometry={nearGeo} material={material} />
      <Clumps trees={back} geometry={farGeo} material={material} />
      <Foreground />
    </>
  );
}
