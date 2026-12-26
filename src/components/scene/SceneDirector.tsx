import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { BRAZIERS, LIFT, PLATFORM_Y, TEMPLE_PART, TERRACES } from "./geometry/pyramid";
import { U } from "./materials/uniforms";
import { measurePage, readScroll, stage } from "./stage";
import { lookAt, shotAt, sunAt } from "./timeline";
import type { Quality } from "./quality";

const { smoothstep, damp, clamp } = THREE.MathUtils;
const MOON_DIR = new THREE.Vector3(-0.24, 0.42, -0.97).normalize();
/** Seconds the terraces take to unlock, however fast the visitor scrolls. */
const OPEN_SECONDS = 4.2;

const target = new THREE.Vector3();
const keyDir = new THREE.Vector3();

function moveTerraces(open: number, time: number) {
  const parts = U.uParts.value;
  for (let i = 1; i < TERRACES; i++) {
    // The top unlocks first and the release runs down the pyramid.
    const start = ((TERRACES - 1 - i) / (TERRACES - 1)) * 0.38;
    const t = clamp((open - start) / 0.62, 0, 1);
    const lift = smoothstep(t, 0, 0.55);
    const turn = smoothstep(t, 0.22, 1);
    const breathe = Math.sin(time * 0.55 - i * 0.5) * 0.028 * lift;
    parts[i].set(i * LIFT * lift + breathe * i * 0.5, (i % 2 ? 1 : -1) * (Math.PI / 2) * turn);
  }
  parts[TEMPLE_PART].set(parts[TERRACES - 1].x + LIFT * smoothstep(open, 0, 0.3), 0);
}

export function SceneDirector({ quality, reduced }: { quality: Quality; reduced: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const { gl, setDpr, invalidate } = useThree();
  const state = useMemo(() => ({ s: -1, finale: 0, frames: 0, elapsed: 0, shadowKey: "" }), []);

  useEffect(() => {
    stage.still = reduced;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    measurePage();
    const refresh = () => {
      measurePage();
      invalidate();
    };
    // Fonts and embeds change the page height after load.
    const observer = new ResizeObserver(refresh);
    observer.observe(document.body);
    if (reduced) window.addEventListener("scroll", refresh, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", refresh);
    };
  }, [gl, reduced, invalidate]);

  useFrame(({ camera, size }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const goal = readScroll();
    if (state.s < 0 || reduced) {
      state.s = goal.s;
      state.finale = goal.finale;
    } else {
      state.s = damp(state.s, goal.s, 3.2, dt);
      state.finale = damp(state.finale, goal.finale, 3.2, dt);
    }
    if (reduced) stage.time = 24;
    else stage.time += dt;

    const s = state.s;
    stage.s = s;
    stage.finale = state.finale;
    stage.night = smoothstep(s, 1.12, 1.75);

    const openGoal = reduced || s < 1.42 ? 0 : 1;
    stage.open += clamp(openGoal - stage.open, -dt / (OPEN_SECONDS * 0.6), dt / OPEN_SECONDS);
    moveTerraces(stage.open, stage.time);

    const look = lookAt(s);
    // Burns lower once text starts to pass over it.
    const hush = 1 - (size.width < size.height ? 0.84 : 0.7) * smoothstep(s, 1.72, 2.2) * (1 - 0.6 * stage.finale);
    U.uTime.value = stage.time;
    U.uNight.value = stage.night;
    U.uDusk.value = smoothstep(s, 0.7, 1.05) * (1 - smoothstep(s, 1.15, 1.45));
    U.uOpen.value = reduced ? 0 : smoothstep(stage.open, 0, 0.5) * hush;
    U.uGlyph.value = smoothstep(s, 1.18, 1.65) * (0.25 + 0.75 * hush);
    U.uFire.value = smoothstep(s, 1.02, 1.35);
    U.uZenith.value.copy(look.zenith);
    U.uMid.value.copy(look.mid);
    U.uHorizon.value.copy(look.horizon);
    U.uFogColor.value.copy(look.fog);
    U.uFogSun.value.copy(look.fogSun);
    U.uPixel.value = gl.getPixelRatio();
    gl.toneMappingExposure = look.exposure;

    const sun = sunAt(s);
    U.uSunDir.value.copy(sun);
    U.uMoonDir.value.copy(MOON_DIR);
    U.uSunTint.value.copy(look.key);
    keyDir.copy(s < 1.38 ? sun : MOON_DIR);
    U.uKeyDir.value.copy(keyDir);
    U.uKeyColor.value.copy(look.key).multiplyScalar(look.keyPower / Math.PI);
    U.uSkyLight.value.copy(look.sky).multiplyScalar(look.ambient);
    U.uGroundLight.value.copy(look.ground).multiplyScalar(look.ambient);
    BRAZIERS.forEach(([x, y, z], i) => U.uFirePos.value[i].set(x, y + 0.35, z));
    U.uFirePos.value[2].set(0, PLATFORM_Y + 0.55 + U.uParts.value[TEMPLE_PART].x, 2.5);

    if (light.current && hemi.current) {
      light.current.color.copy(look.key);
      light.current.intensity = look.keyPower;
      light.current.position.copy(keyDir).multiplyScalar(30).add(light.current.target.position);
      hemi.current.color.copy(look.sky);
      hemi.current.groundColor.copy(look.ground);
      hemi.current.intensity = look.ambient * Math.PI;
      // The shadow map is only redrawn when the light or the terraces have moved.
      const key = `${keyDir.x.toFixed(3)},${keyDir.y.toFixed(3)},${stage.open.toFixed(3)}`;
      if (key !== state.shadowKey) {
        state.shadowKey = key;
        gl.shadowMap.needsUpdate = true;
      }
    }

    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    // Reduced motion keeps the opening viewpoint; only the light changes.
    const shot = shotAt(reduced ? 0 : s, reduced ? 0 : state.finale, aspect);
    U.uFogDensity.value = look.density * (27 / Math.max(27, shot.dist));
    const driftX = reduced ? 0 : Math.sin(stage.time * 0.11) * 0.012;
    const driftY = reduced ? 0 : Math.sin(stage.time * 0.17) * 0.07;
    cam.position.set(Math.sin(shot.az + driftX) * shot.dist, shot.y + driftY, Math.cos(shot.az + driftX) * shot.dist);
    cam.lookAt(target.set(0, shot.ty, 0));
    cam.fov = shot.fov;
    cam.setViewOffset(size.width, size.height, -shot.sx * size.width, shot.sy * size.height, size.width, size.height);

    if (!reduced && rawDelta < 0.5) {
      state.elapsed += rawDelta;
      if (++state.frames >= 45) {
        const ms = (state.elapsed / state.frames) * 1000;
        const dpr = gl.getPixelRatio();
        const cap = Math.min(quality.dprMax, window.devicePixelRatio);
        if (ms > 24 && dpr > quality.dprMin) setDpr(Math.max(quality.dprMin, dpr * 0.84));
        else if (ms < 17.5 && dpr < cap * 0.8) setDpr(Math.min(cap, dpr * 1.1));
        state.frames = 0;
        state.elapsed = 0;
      }
    }
  }, -1);

  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={light}
        castShadow
        target-position={[0, 3, 0]}
        shadow-mapSize={[quality.shadow, quality.shadow]}
        shadow-camera-near={5}
        shadow-camera-far={60}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={12}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0006}
        shadow-normalBias={0.015}
        shadow-radius={2}
      />
    </>
  );
}
