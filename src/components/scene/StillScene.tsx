import { useEffect, useRef } from "react";
import * as THREE from "three";
import { readScroll, measurePage } from "./stage";
import wideDay from "../../assets/scene/wide-day.webp";
import wideDusk from "../../assets/scene/wide-dusk.webp";
import wideNight from "../../assets/scene/wide-night.webp";
import tallDay from "../../assets/scene/tall-day.webp";
import tallDusk from "../../assets/scene/tall-dusk.webp";
import tallNight from "../../assets/scene/tall-night.webp";

const { smoothstep } = THREE.MathUtils;
const FRAMES = [
  { wide: wideDay, tall: tallDay, opacity: () => 1 },
  { wide: wideDusk, tall: tallDusk, opacity: (s: number) => smoothstep(s, 0.45, 0.95) },
  { wide: wideNight, tall: tallNight, opacity: (s: number) => smoothstep(s, 1.15, 1.75) },
];

/** Without WebGL: stills rendered from the live scene, crossfaded by the same scroll timeline. */
export function StillScene() {
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const update = () => {
      const { s } = readScroll();
      FRAMES.forEach((f, i) => {
        const el = refs.current[i];
        if (el) el.style.opacity = String(f.opacity(s));
      });
    };
    const remeasure = () => {
      measurePage();
      update();
    };
    remeasure();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", remeasure);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", remeasure);
    };
  }, []);

  return (
    <div className="canvas-root" aria-hidden="true">
      {FRAMES.map((f, i) => (
        <picture
          key={f.wide}
          className="scene-still"
          ref={(el) => {
            refs.current[i] = el;
          }}
          style={{ opacity: i === 0 ? 1 : 0 }}
        >
          <source media="(max-aspect-ratio: 4/5)" srcSet={f.tall} />
          <img src={f.wide} alt="" />
        </picture>
      ))}
    </div>
  );
}
