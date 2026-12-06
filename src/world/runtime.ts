/** Mutable per-frame state shared between the DOM controller and the 3D scene (not React state). */
import type { Pose } from "./math";

export interface Runtime {
  /** 0..1 progress of the arrival dolly. */
  introT: number;
  introLight: number;
  doorUnlock: number;
  doorOpen: number;
  mode: "intro" | "tour";
  /** Scroll-driven tour progress: raw target and smoothed value. */
  target: number;
  progress: number;
  /** Inspect (project panel open) and dive (case-study transition) blends. */
  inspect: number;
  dive: number;
  inspectPose: Pose | null;
  divePose: Pose | null;
  pointer: { x: number; y: number };
  focus: { sense: number; think: number; verify: number };
  /** Lens currently highlighted in the world, or null. */
  lens: string | null;
  /** Slug of the terminal under the pointer. */
  hover: string | null;
  /** Slug of the terminal whose panel is open. */
  selected: string | null;
  /** When set, machines render at this fixed time (reduced motion). */
  frozenTime: number | null;
  invalidate: () => void;
}

export const runtime: Runtime = {
  introT: 0,
  introLight: 0,
  doorUnlock: 0,
  doorOpen: 0,
  mode: "intro",
  target: 0,
  progress: 0,
  inspect: 0,
  dive: 0,
  inspectPose: null,
  divePose: null,
  pointer: { x: 0, y: 0 },
  focus: { sense: 0, think: 0, verify: 0 },
  lens: null,
  hover: null,
  selected: null,
  frozenTime: null,
  invalidate: () => {},
};
