# Alberto Jauregui — Portfolio (v0)

Hero-first creative-coding portfolio. Scroll drives a day→night cycle over El Castillo and a working Calendar Round: stone Haab' (365 teeth) and Tzolk'in (260 teeth) wheels set to today's date. At dusk the terraces cast the equinox serpent; at night they unlock and lift.

## Stack

- Vite + React + TypeScript
- Three.js / React Three Fiber / Drei
- GSAP ScrollTrigger + Lenis
- Deploy target: Cloudflare Pages (static)

## Dev

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Structure

- `src/components/scene/` — the 3D scene. Everything is procedural; no model or texture downloads
  - `SceneDirector.tsx`, `timeline.ts` — light, sky, camera and terrace motion as a function of scroll
  - `geometry/`, `materials/` — mesh builders and shaders
  - `maya/` — calendar maths (GMT 584283) and the glyph atlas
  - `quality.ts` — device tiers. Test with `?quality=high|mid|low`; `?debug` exposes `window.__scene` for renderer counts
  - `StillScene.tsx` — crossfaded stills (`src/assets/scene/`) shown only when WebGL is unavailable
- `src/components/Hero.tsx` — brand-first first viewport
- `src/components/CodexSections.tsx` — thin Story / Work / Contact (copy from albertojauregui.dev)
- `useScrollProgress` drives the Long Count rail from full-page scroll; the 3D scene has its own stage in `scene/stage.ts`, so nightfall finishes before the text panel covers it
