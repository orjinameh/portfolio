/**
 * Pure maths helpers shared by the facility layout, the camera director and the
 * verification scripts. No three.js import on purpose: everything in `src/world`
 * that is not under `gfx/` can run in plain Node.
 */
export type V3 = [number, number, number];
export interface Pose {
  pos: V3;
  target: V3;
  fov: number;
}

export const DEG = Math.PI / 180;

export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const smoother = (t: number): number => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
/** Frame-rate independent exponential smoothing. */
export const damp = (cur: number, target: number, lambda: number, dt: number): number =>
  lerp(cur, target, 1 - Math.exp(-lambda * dt));

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3): number => len(sub(a, b));
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Rotate a point about +Y by `yaw` (same convention as THREE.Object3D.rotation.y). */
export const rotY = (p: V3, yaw: number): V3 => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

/** Point on a circle around (cx, cz). az = 0 points to +Z (south, towards the visitor's entrance). */
export const polar = (cx: number, cz: number, az: number, r: number, y: number): V3 => [
  cx + r * Math.sin(az),
  y,
  cz + r * Math.cos(az),
];

const TENSION = 0.9;

/**
 * Chord-length parameters for a list of 7-component camera keys (pos, target, fov).
 * The parameter span between two keys is the distance the camera travels, plus a
 * damped share of the distance the look target travels, plus a "turning cost"
 * proportional to how far the view direction rotates. Legs that swing the view a lot
 * therefore receive more parameter length, and the tour gives them more scroll.
 */
export function chordParams(keys: number[][]): number[] {
  const out = [0];
  const dirOf = (k: number[]): V3 => norm([k[3] - k[0], k[4] - k[1], k[5] - k[2]]);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    const dp = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const dt = Math.hypot(b[3] - a[3], b[4] - a[4], b[5] - a[5]);
    const turn = Math.acos(clamp(dot(dirOf(a), dirOf(b)), -1, 1)) / DEG;
    out.push(out[i - 1] + Math.max(0.6, dp + dt * 0.25 + turn * TURN_COST));
  }
  return out;
}
/** Metres of path "charged" per degree of view rotation. */
export const TURN_COST = 0.6;

/**
 * C1 cubic Hermite spline through N-dimensional keys with non-uniform parameters.
 * Tangents come from neighbouring keys (finite differences), which keeps the path
 * smooth without the cusps a uniform Catmull-Rom produces on uneven spacing.
 */
export function splineN(keys: number[][], T: number[], s: number): number[] {
  const n = keys.length;
  if (n === 1) return keys[0].slice();
  const sc = clamp(s, T[0], T[n - 1]);
  let i = 0;
  while (i < n - 2 && sc > T[i + 1]) i++;
  const h = T[i + 1] - T[i];
  const u = h > 0 ? (sc - T[i]) / h : 0;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  const dim = keys[0].length;
  const out: number[] = new Array(dim);
  const tangent = (k: number, d: number): number => {
    if (k === 0) return (keys[1][d] - keys[0][d]) / (T[1] - T[0]);
    if (k === n - 1) return (keys[n - 1][d] - keys[n - 2][d]) / (T[n - 1] - T[n - 2]);
    return (keys[k + 1][d] - keys[k - 1][d]) / (T[k + 1] - T[k - 1]);
  };
  for (let d = 0; d < dim; d++) {
    const m0 = tangent(i, d) * TENSION;
    const m1 = tangent(i + 1, d) * TENSION;
    out[d] = h00 * keys[i][d] + h10 * h * m0 + h01 * keys[i + 1][d] + h11 * h * m1;
  }
  return out;
}

export const poseToKey = (p: Pose): number[] => [...p.pos, ...p.target, p.fov];
export const keyToPose = (k: number[]): Pose => ({ pos: [k[0], k[1], k[2]], target: [k[3], k[4], k[5]], fov: k[6] });
export const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  pos: mix(a.pos, b.pos, t),
  target: mix(a.target, b.target, t),
  fov: lerp(a.fov, b.fov, t),
});
