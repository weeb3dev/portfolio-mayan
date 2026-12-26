import * as THREE from "three";

/**
 * Where the visitor is in the scene. `s` counts the open stage from 0 (top) to STAGE_END (the
 * text panel reaches the top of the window), whatever the page length. Mapping day to night onto
 * the whole page would put nightfall behind the panel, where nobody sees it.
 */
export const STAGE_END = 2.6;

export const stage = {
  time: 0,
  s: 0,
  /** 0 → 1 over the last screen of the page, for the closing sky shot. */
  finale: 0,
  night: 0,
  /** 0 = terraces shut, 1 = unlocked. */
  open: 0,
  /** Reduced motion: light may change, nothing moves by itself. */
  still: false,
};

let panelTop = 0;
let maxScroll = 0;

export function measurePage() {
  const panel = document.querySelector<HTMLElement>(".codex");
  panelTop = panel ? panel.offsetTop : window.innerHeight * STAGE_END;
  maxScroll = document.documentElement.scrollHeight - window.innerHeight;
}

export function readScroll() {
  if (!panelTop) measurePage();
  const y = window.scrollY;
  const s = (y / Math.max(1, panelTop)) * STAGE_END;
  const finale = THREE.MathUtils.clamp(1 - (maxScroll - y) / (window.innerHeight * 1.1), 0, 1);
  return { s, finale };
}
