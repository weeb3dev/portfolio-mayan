import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DoubleSide, MathUtils, PerspectiveCamera, RepeatWrapping, TextureLoader, Vector2 } from "three";
import canopyUrl from "../../assets/canopy.webp";
import patinaUrl from "../../assets/patina.webp";
import { skyFragment, skyVertex, templeFragment, templeVertex } from "./atmosphere";
import { sanctuary } from "./sanctuary";
import { SkyLife } from "./SkyLife";

const { smoothstep, lerp } = MathUtils;

function Landscape({ low, reduced }: { low: boolean; reduced: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const [canopy, patina] = useLoader(TextureLoader, [canopyUrl, patinaUrl]);
  const temple = useMemo(() => sanctuary(low), [low]);
  const uniforms = useMemo(() => {
    patina.wrapS = patina.wrapT = RepeatWrapping;
    return {
      canopy: { value: canopy }, patina: { value: patina },
      focus: { value: new Vector2() }, pixelRatio: { value: 1 },
      time: { value: 0 }, aspect: { value: 1 }, portrait: { value: 0 },
      travel: { value: 0 }, dusk: { value: 0 }, night: { value: 0 },
    };
  }, [canopy, patina]);

  useEffect(() => {
    if (!reduced) return;
    const refresh = () => invalidate();
    window.addEventListener("scroll", refresh, { passive: true });
    return () => window.removeEventListener("scroll", refresh);
  }, [invalidate, reduced]);

  useFrame(({ clock, camera, size, gl }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { width, height } = size;
    const aspect = width / height;
    const portrait = 1 - smoothstep(aspect, 0.62, 1.34);
    // Stage sunset within the open interval before Story, independent of page length.
    const page = window.scrollY / height;
    const travel = reduced ? 0 : smoothstep(page, 0, 1.72);
    const time = reduced ? 0 : clock.elapsedTime;
    uniforms.dusk.value = smoothstep(page, 0.12, 0.98);
    uniforms.night.value = smoothstep(page, 0.97, 1.72);
    uniforms.aspect.value = aspect;
    uniforms.portrait.value = portrait;
    uniforms.time.value = time;
    uniforms.travel.value = travel;
    uniforms.pixelRatio.value = gl.getPixelRatio();

    const focus = uniforms.focus.value.set(
      0.5 + (1 - portrait) * 0.18 * (1 - travel),
      lerp(0.455, 0.66, portrait) - travel * portrait * 0.17,
    );
    const orbit = lerp(0.53, -0.19, travel) + 0.018 * Math.sin(time * 0.23);
    const distance = lerp(30.5, 33, travel) + portrait * (18 - 9 * travel);
    camera.position.set(Math.sin(orbit) * distance, 5.7 + travel * 4.2, Math.cos(orbit) * distance);
    camera.lookAt(0, 5.2, 0);
    camera.setViewOffset(width, height, width * (0.5 - focus.x), height * (focus.y - 0.5), width, height);
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment}
          args={[{ uniforms }]} depthWrite={false} />
      </mesh>
      <mesh geometry={temple}>
        <shaderMaterial vertexShader={templeVertex} fragmentShader={templeFragment}
          args={[{ uniforms }]} side={DoubleSide} />
      </mesh>
      <SkyLife low={low} uniforms={uniforms} />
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
  const [supported] = useState(() => {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  });
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = () => {
      const page = window.scrollY / window.innerHeight;
      root.current?.style.setProperty("--veil", String(1 - smoothstep(page, 0.18, 0.87)));
      root.current?.style.setProperty("--reading", String(smoothstep(page, 1.61, 2.48)));
    };
    refresh();
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
    return () => {
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, []);
  return (
    <div className="canvas-root" ref={root} aria-hidden="true">
      {supported && (
        <Canvas
          dpr={[1, low ? 1.15 : 1.6]}
          frameloop={reduced ? "demand" : "always"}
          gl={{ antialias: !low, alpha: false }}
          camera={{ fov: 34, near: 0.5, far: 100 }}
        >
          <Suspense fallback={null}>
            <Landscape low={low} reduced={reduced} />
          </Suspense>
        </Canvas>
      )}
    </div>
  );
}
