import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { CalendarPyramid } from "./CalendarPyramid";
import { CalendarRound } from "./CalendarRound";
import { Birds, Flames, LightColumn, Mist, Motes, Smoke } from "./Atmosphere";
import { Jungle } from "./Jungle";
import { SceneDirector } from "./SceneDirector";
import { Sky } from "./Sky";
import { Stars } from "./Stars";
import { StillScene } from "./StillScene";
import { createNoiseTexture, U } from "./materials/uniforms";
import { createGlyphAtlas } from "./maya/glyphs";
import { mayaDate } from "./maya/calendar";
import { stage } from "./stage";
import { pickQuality, webglAvailable } from "./quality";

/** True while the text panel hides the scene, so rendering can stop. */
function useCovered() {
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const panel = document.querySelector<HTMLElement>(".codex");
    if (!panel) return;
    const check = () => {
      const y = window.scrollY;
      const opaqueFrom = panel.offsetTop + panel.offsetHeight * 0.24;
      const thinsAt = document.documentElement.scrollHeight - window.innerHeight * 2.4;
      setCovered(y > opaqueFrom && y < thinsAt);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  return covered;
}

function LiveScene({ onLost }: { onLost: () => void }) {
  const quality = useMemo(pickQuality, []);
  const today = useMemo(() => mayaDate(new Date()), []);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const covered = useCovered();
  const [ready, setReady] = useState(false);

  useMemo(() => {
    U.uNoise.value ??= createNoiseTexture();
    U.uAtlas.value ??= createGlyphAtlas(quality.atlasCell);
  }, [quality]);

  return (
    <div className="canvas-root" data-ready={ready} data-quality={quality.tier} aria-hidden="true">
      <Canvas
        dpr={[Math.min(1, quality.dprMax), quality.dprMax]}
        frameloop={covered ? "never" : reduced ? "demand" : "always"}
        gl={{ antialias: quality.antialias, alpha: false, stencil: false, powerPreference: "high-performance" }}
        camera={{ position: [15, 3, 21], fov: 34, near: 0.5, far: 220 }}
        shadows="percentage"
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", onLost, { once: true });
          // `?debug` exposes the renderer's own counters for budget checks.
          if (new URLSearchParams(window.location.search).has("debug")) Object.assign(window, { __scene: { gl, stage } });
          setReady(true);
        }}
      >
        <SceneDirector quality={quality} reduced={reduced} />
        <Sky />
        <Stars count={quality.stars} />
        <CalendarRound today={today} segments={quality.wheelSegments} />
        <CalendarPyramid today={today} />
        <Jungle near={quality.treesNear} far={quality.treesFar} cards={quality.leafCards} />
        <Mist layers={quality.mist} />
        <LightColumn />
        <Smoke puffs={quality.smoke} />
        <Flames />
        <Motes count={quality.motes} />
        <Birds count={quality.birds} />
      </Canvas>
    </div>
  );
}

export function CalendarScene() {
  const [live, setLive] = useState(webglAvailable);
  return live ? <LiveScene onLost={() => setLive(false)} /> : <StillScene />;
}
