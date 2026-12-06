/**
 * Arrival sequence: a time-based dolly from the approach road, through the entrance
 * doors and corridor, into the central hall. It ends exactly on the tour's first
 * station so the hand-over to scroll control is seamless.
 */
import { chordParams, keyToPose, lerp, poseToKey, smoother, splineN } from "./math";
import type { Pose } from "./math";
import { HALL_ARRIVAL } from "./tour";

const K = (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number): Pose => ({
  pos: [px, py, pz],
  target: [tx, ty, tz],
  fov,
});

export const INTRO_POSES: Pose[] = [
  K(0, 5.2, 98, 0, 8, 0, 44),
  K(3, 4.4, 62, 0, 6.5, -2, 46),
  K(-2, 3.5, 30, 0, 5.5, -4, 48),
  K(0, 3.0, 11, 0, 4.2, -14, 50),
  K(0, 2.8, 1.0, 0, 4.0, -30, 52),
  K(0, 2.9, -7, 0, 4.8, -34, 53),
  K(0, 3.1, -14, 0, 6.2, -36, 54),
  HALL_ARRIVAL,
];

const keys = INTRO_POSES.map(poseToKey);
const params = chordParams(keys);

/** Seconds the full arrival takes when not skipped. */
export const INTRO_SECONDS = 17;

export function evaluateIntro(u: number): Pose {
  const x = Math.min(1, Math.max(0, u));
  const e = lerp(x, smoother(x), 0.7);
  const s = params[0] + e * (params[params.length - 1] - params[0]);
  return keyToPose(splineN(keys, params, s));
}

/** Fraction of the intro at which the camera crosses the door plane (z = 0.5). */
export function introDoorU(): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (evaluateIntro(mid).pos[2] > 0.5) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
