export type Tier = "high" | "mid" | "low";

export type Quality = {
  tier: Tier;
  dprMax: number;
  dprMin: number;
  shadow: number;
  atlasCell: number;
  wheelSegments: number;
  stars: number;
  treesNear: number;
  treesFar: number;
  leafCards: number;
  mist: number;
  smoke: number;
  motes: number;
  birds: number;
  antialias: boolean;
};

const TIERS: Record<Tier, Omit<Quality, "tier">> = {
  high: { dprMax: 1.75, dprMin: 0.9, shadow: 2048, atlasCell: 128, wheelSegments: 146, stars: 3200, treesNear: 150, treesFar: 300, leafCards: 72, mist: 5, smoke: 14, motes: 260, birds: 16, antialias: true },
  mid: { dprMax: 1.5, dprMin: 0.85, shadow: 1024, atlasCell: 128, wheelSegments: 110, stars: 1900, treesNear: 95, treesFar: 200, leafCards: 56, mist: 4, smoke: 10, motes: 160, birds: 12, antialias: true },
  low: { dprMax: 1, dprMin: 0.6, shadow: 1024, atlasCell: 72, wheelSegments: 73, stars: 1000, treesNear: 60, treesFar: 120, leafCards: 40, mist: 2, smoke: 6, motes: 80, birds: 8, antialias: true },
};

type NavigatorHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** `?quality=high|mid|low` overrides detection, for testing on a given device. */
export function pickQuality(): Quality {
  const forced = new URLSearchParams(window.location.search).get("quality");
  if (forced === "high" || forced === "mid" || forced === "low") return { tier: forced, ...TIERS[forced] };

  const nav = navigator as NavigatorHints;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 8;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  let tier: Tier = touch ? "mid" : "high";
  if (cores <= 2 || memory <= 3 || nav.connection?.saveData) tier = "low";
  else if (!touch && cores <= 4) tier = "mid";
  return { tier, ...TIERS[tier] };
}

export function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
