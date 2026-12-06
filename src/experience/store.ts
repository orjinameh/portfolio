"use client";
/** Tiny external store (no extra dependency) for discrete experience state. Per-frame values live in `world/runtime`. */
import { useSyncExternalStore } from "react";
import type { EnvId, ZoneId } from "@/world/layout";
import type { LensId } from "@/lib/types";
export type { Tier };

import type { Tier } from "@/world/quality";
export interface HoverInfo {
  id: string;
  label: string;
  kind: "gate" | "terminal";
}
export interface ExperienceState {
  phase: "boot" | "intro" | "tour";
  ready: boolean;
  loadStage: string;
  loadProgress: number;
  webgl: "pending" | "ok" | "unsupported" | "error";
  reduced: boolean;
  tier: Tier;
  stationId: string;
  zone: ZoneId;
  hover: HoverInfo | null;
  selected: string | null;
  lens: LensId | null;
  menuOpen: boolean;
  transit: string | null;
  wingsReady: Record<EnvId, boolean>;
  waiting: boolean;
  announce: string;
}

const initial: ExperienceState = {
  phase: "boot",
  ready: false,
  loadStage: "Starting",
  loadProgress: 0,
  webgl: "pending",
  reduced: false,
  tier: "medium",
  stationId: "hall",
  zone: "exterior",
  hover: null,
  selected: null,
  lens: null,
  menuOpen: false,
  transit: null,
  wingsReady: { physical: false, autonomous: false, trust: false },
  waiting: false,
  announce: "",
};

let state: ExperienceState = initial;
const listeners = new Set<() => void>();

export const getState = (): ExperienceState => state;
export const setState = (patch: Partial<ExperienceState>): void => {
  let changed = false;
  for (const k of Object.keys(patch) as (keyof ExperienceState)[]) {
    if (state[k] !== patch[k]) changed = true;
  }
  if (!changed) return;
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const resetState = (): void => {
  state = initial;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useExperience<T>(selector: (s: ExperienceState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(initial),
  );
}
