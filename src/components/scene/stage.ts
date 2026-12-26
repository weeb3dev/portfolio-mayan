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

/** The Milky Way's plane: along the bearing of the night shots, so it stands upright, leaning slightly. */
const BAND_AZ = 0.55;
export const BAND_AXIS = new THREE.Vector3(-Math.sin(BAND_AZ), 0.35, -Math.cos(BAND_AZ)).normalize();
export const BAND = new THREE.Vector3(Math.cos(BAND_AZ) * 0.96, 0.3, -Math.sin(BAND_AZ) * 0.96);
BAND.addScaledVector(BAND_AXIS, -BAND.dot(BAND_AXIS)).normalize();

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
