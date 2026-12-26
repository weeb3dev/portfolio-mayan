import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  DoubleSide,
  MathUtils,
  PerspectiveCamera,
  RepeatWrapping,
  TextureLoader,
  Vector2,
} from "three";
import canopyUrl from "../../assets/canopy.webp";
import frondsUrl from "../../assets/fronds.webp";
import patinaUrl from "../../assets/patina.webp";
import { skyFragment, skyVertex, templeFragment, templeVertex } from "./atmosphere";
import { sanctuary } from "./sanctuary";
import { SkyLife } from "./SkyLife";
import { Firelight } from "./Firelight";
import { Fronds } from "./Fronds";
import { Plumage } from "./Plumage";
import { inscription } from "./maya/inscription";

const { smoothstep, lerp } = MathUtils;
const COVERED = 2.8;

function Landscape({ low, reduced }: { low: boolean; reduced: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const [canopy, patina, fronds] = useLoader(TextureLoader, [canopyUrl, patinaUrl, frondsUrl]);
  const temple = useMemo(() => sanctuary(low), [low]);
  const date = useMemo(inscription, []);
  const uniforms = useMemo(() => {
    patina.wrapS = patina.wrapT = RepeatWrapping;
    return {
      canopy: { value: canopy },
      fronds: { value: fronds },
      inscription: { value: date.texture },
      patina: { value: patina },
      focus: { value: new Vector2() },
      sun: { value: new Vector2() },
      sunScale: { value: 1 },
      pixelRatio: { value: 1 },
      height: { value: 1 },
      time: { value: 0 },
      aspect: { value: 1 },
      portrait: { value: 0 },
      travel: { value: 0 },
      dusk: { value: 0 },
      night: { value: 0 },
      eclipse: { value: 0 },
      motion: { value: 0 },
    };
  }, [canopy, patina, fronds, date]);

  useEffect(() => {
    let midnight: number;
    const refresh = () => {
      window.clearTimeout(midnight);
      if (document.hidden) return;
      date.refresh();
      if (window.scrollY <= window.innerHeight * COVERED) invalidate();
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      midnight = window.setTimeout(refresh, next.getTime() - Date.now() + 100);
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(midnight);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      date.texture.dispose();
    };
  }, [date, invalidate]);

  useEffect(() => {
    // Capture the last night frame once behind the copy, then sleep until uncovered.
    let covered = false;
    let timer: number;
    let idleAt = 0;
    const idleDelay = low ? 10000 : 18000;
    const tick = () => {
      window.clearTimeout(timer);
      if (document.hidden || performance.now() >= idleAt) return;
      invalidate();
      if (!reduced && !covered) timer = window.setTimeout(tick, low ? 33 : 16);
    };
    const wake = () => {
      const wasIdle = performance.now() >= idleAt;
      idleAt = performance.now() + idleDelay;
      if (wasIdle && !covered && !reduced) tick();
    };
    const refresh = () => {
      const reading = window.scrollY > window.innerHeight * COVERED;
      if (reading && covered) return;
      covered = reading;
      idleAt = performance.now() + idleDelay;
      tick();
    };
    refresh();
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [invalidate, reduced, low]);

  useFrame(({ camera, size, gl }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { width, height } = size;
    const aspect = width / height;
    const portrait = 1 - smoothstep(aspect, 0.62, 1.34);
    // Stage sunset within the open interval before Story, independent of page length.
    const page = window.scrollY / height;
    const travel = reduced ? 0 : smoothstep(page, 0, 1.52);
    const time = reduced ? 0 : uniforms.time.value + Math.min(delta, 0.1);
    uniforms.dusk.value = smoothstep(page, 0.12, 0.9);
    uniforms.night.value = smoothstep(page, 0.98, 1.48);
    uniforms.eclipse.value = reduced ? 0 : smoothstep(page, 0.47, 0.94);
    uniforms.motion.value = reduced ? 0 : 1;
    uniforms.aspect.value = aspect;
    uniforms.portrait.value = portrait;
    uniforms.time.value = time;
    uniforms.travel.value = travel;
    uniforms.pixelRatio.value = gl.getPixelRatio();
    uniforms.height.value = height * gl.getPixelRatio();

    const reading = reduced ? 0 : smoothstep(page, 1.78, COVERED);
    const night = uniforms.night.value;
    const dusk = uniforms.dusk.value;
    const motion = uniforms.motion.value;
    const focus = uniforms.focus.value.set(
      0.5 + (1 - portrait) * (0.18 * (1 - travel) + 0.25 * reading),
      lerp(0.455, 0.66, portrait) - travel * portrait * 0.17 - 0.047 * night * motion,
    );
    // Use one path for the disk, its corona and the star occlusion mask.
    uniforms.sun.value.set(
      (focus.x - 0.5) * aspect - (0.43 * dusk + 0.102 * night) * (1 - portrait) * motion,
      focus.y -
        0.5 +
        lerp(0.262, 0.166 + 0.078 * travel, portrait) +
        motion *
          (lerp(-0.108, 0.032, portrait) * (dusk - night) +
            lerp(0.082, 0.132, portrait) * night +
            0.4 * reading),
    );
    uniforms.sunScale.value = 0.875 + (0.55 - 0.25 * travel) * portrait + 1.12 * night * motion;
    const orbit = lerp(0.53, -0.19, travel) + 0.018 * Math.sin(time * 0.23);
    const distance = lerp(30.5, 33, travel) + portrait * (18 - 9 * travel);
    camera.position.set(Math.sin(orbit) * distance, 5.7 + travel * 4.2, Math.cos(orbit) * distance);
    camera.lookAt(0, 5.2, 0);
    camera.setViewOffset(
      width,
      height,
      width * (0.5 - focus.x),
      height * (focus.y - 0.5),
      width,
      height,
    );
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          vertexShader={skyVertex}
          fragmentShader={skyFragment}
          args={[{ uniforms }]}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={temple}>
        <shaderMaterial
          vertexShader={templeVertex}
          fragmentShader={templeFragment}
          defines={low ? {} : { CAST_SHADOWS: 1 }}
          args={[{ uniforms }]}
          side={DoubleSide}
        />
      </mesh>
      <Plumage low={low} uniforms={uniforms} />
      <Fronds low={low} uniforms={uniforms} />
      <SkyLife low={low} uniforms={uniforms} />
      <Firelight low={low} uniforms={uniforms} />
    </>
  );
}

function useMedia(query: string) {
  const [value, setValue] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setValue(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return value;
}

export function PyramidScene() {
  const mobile = useMedia("(max-width: 760px), (pointer: coarse)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const weak = navigator.hardwareConcurrency <= 4;
  const low = mobile || weak;
  const [supported, setSupported] = useState(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  });
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => {
      const page = window.scrollY / window.innerHeight;
      root.current?.style.setProperty("--veil", String(1 - smoothstep(page, 0.5, 0.9)));
      root.current?.style.setProperty("--reading", String(smoothstep(page, 1.63, 2.28)));
      // The copy crosses the sun on tall screens before it leaves the viewport.
      const crossing = smoothstep(page, 0, 0.31) * (1 - smoothstep(page, 0.76, 0.94));
      root.current?.style.setProperty("--crossing", String(crossing));
      root.current?.toggleAttribute("data-crossing", page > 0.18 && page < 0.95);
      if (!supported)
        root.current?.style.setProperty("--nightfall", String(smoothstep(page, 0.4, 1.48)));
      root.current?.toggleAttribute("data-panorama", page > 0.82 && page < 1.82);
    };
    refresh();
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [supported]);
  return (
    <div className="canvas-root" ref={root} aria-hidden="true">
      {supported ? (
        <Canvas
          dpr={[1, weak ? 1 : mobile ? 1.4 : 1.6]}
          frameloop="demand"
          gl={{ antialias: !low, alpha: false }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", () => setSupported(false), {
              once: true,
            });
          }}
          camera={{ fov: 34, near: 0.5, far: 100 }}
        >
          <Suspense fallback={null}>
            <Landscape low={low} reduced={reduced} />
          </Suspense>
        </Canvas>
      ) : (
        <div className="temple-poster" />
      )}
    </div>
  );
}
