/** Quality tiers. Pure (no three.js) so the DOM controller can use it without pulling in the 3D bundle. */
export type Tier = "low" | "medium" | "high";
export interface Quality {
  tier: Tier;
  mobile: boolean;
  dpr: [number, number];
  bloom: boolean;
  antialias: boolean;
  /** Multiplier for instance counts and segment counts. */
  density: number;
  reduced: boolean;
}
export const TIER_SETTINGS: Record<Tier, { dpr: [number, number]; bloom: boolean; antialias: boolean; density: number }> = {
  low: { dpr: [1, 1.25], bloom: false, antialias: false, density: 0.45 },
  medium: { dpr: [1, 1.5], bloom: true, antialias: true, density: 0.75 },
  high: { dpr: [1, 2], bloom: true, antialias: true, density: 1 },
};
export const qualityFor = (tier: Tier, mobile: boolean, reduced: boolean): Quality => ({ tier, mobile, reduced, ...TIER_SETTINGS[tier] });

export function detectQuality(reduced: boolean): Quality {
  const w = typeof window === "undefined" ? 1280 : window.innerWidth;
  const coarse = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const nav = (typeof navigator === "undefined" ? {} : navigator) as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 4;
  const mobile = (coarse && w < 1024) || w < 700;
  const tier: Tier = mobile || mem <= 4 || cores <= 4 ? "low" : w >= 1600 && cores >= 8 ? "high" : "medium";
  return qualityFor(tier, mobile, reduced);
}
/** Scale a base count by the quality density, never below `min`. */
export const scaled = (q: Quality, n: number, min = 4): number => Math.max(min, Math.round(n * q.density));
