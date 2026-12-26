import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  DoubleSide,
  LinearFilter,
  MathUtils,
  PerspectiveCamera,
  RepeatWrapping,
  TextureLoader,
  Vector2,
} from "three";
import canopyUrl from "../../assets/canopy.webp";
import patinaUrl from "../../assets/patina.webp";
import { skyFragment, skyVertex, templeFragment, templeVertex } from "./atmosphere";
import { sanctuary } from "./sanctuary";
import { SkyLife } from "./SkyLife";
import { Firelight } from "./Firelight";
import { Fronds } from "./Fronds";
import { SunShadow } from "./shadow";

const { smoothstep, lerp } = MathUtils;
const COVERED = 2.8;
// Seconds the scene takes to come to rest once nobody is touching the page.
const SETTLE = 2.4;

function Landscape({ low, reduced }: { low: boolean; reduced: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const setDpr = useThree((state) => state.setDpr);
  const [canopy, patina] = useLoader(TextureLoader, [canopyUrl, patinaUrl]);
  const temple = useMemo(() => sanctuary(low), [low]);
  const shadow = useMemo(() => new SunShadow(temple.shade, low ? 1024 : 2048), [temple, low]);
  useEffect(
    () => () => {
      shadow.dispose();
      temple.geometry.dispose();
      temple.shade.dispose();
    },
    [shadow, temple],
  );
  const idleAt = useRef(0);
  const pace = useRef({ speed: 1, cost: 0, frames: 0 });
  const uniforms = useMemo(() => {
    // The plate is never drawn smaller than its own size, so mipmaps would only cost memory.
    canopy.generateMipmaps = false;
    canopy.minFilter = LinearFilter;
    patina.wrapS = patina.wrapT = RepeatWrapping;
    return {
      canopy: { value: canopy },
      patina: { value: patina },
      focus: { value: new Vector2() },
      sun: { value: new Vector2() },
      moon: { value: new Vector2() },
      diskScale: { value: 1 },
      shadowMap: { value: shadow.map },
      shadowMatrix: { value: shadow.matrix },
      shadowTexel: { value: 1 / shadow.size },
      pixelRatio: { value: 1 },
      height: { value: 1 },
      time: { value: 0 },
      aspect: { value: 1 },
      portrait: { value: 0 },
      travel: { value: 0 },
      dusk: { value: 0 },
      night: { value: 0 },
      motion: { value: 0 },
    };
  }, [canopy, patina, shadow]);

  useEffect(() => {
    // Capture the last night frame once behind the copy, then sleep until uncovered.
    let covered = false;
    let timer: number;
    const idleDelay = low ? 10000 : 18000;
    const tick = () => {
      window.clearTimeout(timer);
      if (document.hidden || performance.now() >= idleAt.current + SETTLE * 1000) return;
      invalidate();
      if (!reduced && !covered) timer = window.setTimeout(tick, low ? 33 : 16);
    };
    const wake = () => {
      const wasIdle = performance.now() >= idleAt.current + SETTLE * 1000;
      idleAt.current = performance.now() + idleDelay;
      if (wasIdle && !covered && !reduced) tick();
    };
    const refresh = () => {
      const reading = window.scrollY > window.innerHeight * COVERED;
      if (reading && covered) return;
      covered = reading;
      idleAt.current = performance.now() + idleDelay;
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
    const { current: run } = pace;
    const step = Math.min(delta, 0.1);
    const awake = performance.now() < idleAt.current ? 1 : 0;
    run.speed += (awake - run.speed) * Math.min(1, step * 2.6);
    const time = reduced ? 0 : uniforms.time.value + step * run.speed;
    uniforms.dusk.value = smoothstep(page, 0.12, 0.94);
    uniforms.night.value = smoothstep(page, 1.0, 1.56);

    // Trade resolution for frame rate on GPUs that cannot keep up.
    // Single stalls and frames after a sleep must not count as a slow GPU.
    if (reduced || delta > 0.5) run.cost = run.frames = 0;
    else {
      run.cost += (Math.min(delta, 0.08) - run.cost) * 0.06;
      if (++run.frames > 50 && run.cost > (low ? 0.05 : 0.032) && gl.getPixelRatio() > 1) {
        setDpr(Math.max(1, gl.getPixelRatio() - 0.25));
        run.frames = 0;
      }
    }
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
      lerp(0.455, 0.66, portrait) - travel * portrait * 0.17,
    );
    const anchorX = (focus.x - 0.5) * aspect;
    const anchorY = focus.y - 0.5;
    const sink = smoothstep(page, 0.92, 1.36) * motion;
    uniforms.sun.value.set(
      anchorX - 0.43 * dusk * (1 - portrait) * motion,
      anchorY + lerp(0.257, 0.157 + 0.078 * travel, portrait) - 0.095 * dusk * motion - 0.4 * sink,
    );
    uniforms.moon.value.set(
      anchorX,
      anchorY + lerp(0.257, 0.157 + 0.078 * travel, portrait) - 0.36 * (1 - night) * motion,
    );
    uniforms.diskScale.value = 0.91 + (0.56 - 0.35 * travel) * portrait;
    shadow.update(gl, dusk);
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
      <mesh geometry={temple.geometry}>
        <shaderMaterial
          vertexShader={templeVertex}
          fragmentShader={templeFragment}
          args={[{ uniforms }]}
          side={DoubleSide}
        />
      </mesh>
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
  const low = mobile || navigator.hardwareConcurrency <= 4;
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
      root.current?.toggleAttribute("data-crossing", page > 0.18 && page < 0.95);
      root.current?.toggleAttribute("data-reading", page > 2.2);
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
          dpr={[1, low ? 1.5 : 1.75]}
          frameloop="demand"
          gl={{ antialias: true, alpha: false }}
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
