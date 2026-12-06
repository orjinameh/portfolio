/**
 * The guided journey. A tour is an ordered list of stations (where the camera rests)
 * joined by legs (spline paths with optional pass-through keys). Scroll progress maps
 * to a pose through `evaluate`; velocity is zero at every station, so each stop reads
 * as a deliberate shot. The tour is built from content (how many project bays each
 * wing needs) and from a mobile flag (shorter holds and legs).
 */
import { DEG, chordParams, clamp, keyToPose, poseToKey, smooth, splineN } from "./math";
import type { Pose, V3 } from "./math";
import { BAY, ENV_IDS, HALL, SIDE, bayPose, galleryPose, gateAz, hallCenter, hallPoint, toWorld } from "./layout";
import type { EnvId, ZoneId } from "./layout";

export type FocusId = "sense" | "think" | "verify";
export type StationKind = "hall" | "focus" | "wing" | "bay" | "profile";
export interface Station {
  id: string;
  kind: StationKind;
  zone: ZoneId;
  env: EnvId | null;
  focus: FocusId | null;
  slug: string | null;
  pose: Pose;
  /** Scroll length (in screens) the camera rests here. */
  hold: number;
}
export interface TourSegment {
  type: "hold" | "leg";
  start: number;
  end: number;
  station: number;
  next: number;
  keys?: number[][];
  params?: number[];
}
export interface TourSample {
  pose: Pose;
  /** Index of the nearest station. */
  station: number;
  moving: boolean;
}
export interface Tour {
  stations: Station[];
  segments: TourSegment[];
  /** Total scroll length in screens. */
  total: number;
  /** Progress (0..1) at the middle of each station's hold. */
  offsets: Record<string, number>;
  indexOf: (id: string) => number;
  evaluate: (progress: number) => TourSample;
}

export const HALL_ARRIVAL: Pose = { pos: hallPoint(0, 15.5, 3.3), target: hallCenter(7), fov: 54 };

export const gateDeg = (env: EnvId): number => (gateAz(env) / DEG + 360) % 360;

interface Item {
  station?: Station & { skipMobile: boolean };
  via?: Pose;
}

export function buildTour(opts: { bays: Record<EnvId, string[]>; gallery: string[]; mobile: boolean }): Tour {
  const { bays, gallery, mobile } = opts;
  const items: Item[] = [];
  const hp = hallPoint;
  const ctr = hallCenter;
  const P = (pos: V3, target: V3, fov = 54): Pose => ({ pos, target, fov });
  const S = (
    id: string,
    kind: StationKind,
    zone: ZoneId,
    env: EnvId | null,
    pose: Pose,
    hold: number,
    extra: { focus?: FocusId; slug?: string; skipMobile?: boolean } = {},
  ) =>
    items.push({
      station: { id, kind, zone, env, focus: extra.focus ?? null, slug: extra.slug ?? null, pose, hold, skipMobile: !!extra.skipMobile },
    });
  const V = (pose: Pose) => items.push({ via: pose });

  /* ---- central hall: arrival, then the SENSE -> THINK -> VERIFY orbit ---- */
  S("hall", "hall", "hall", null, HALL_ARRIVAL, 0.55);
  S("sense", "focus", "hall", null, P(hp(-38, 16, 5.0), ctr(9.0), 52), 0.38, { focus: "sense", skipMobile: true });
  S("think", "focus", "hall", null, P(hp(-78, 15.5, 8.0), ctr(11.0), 50), 0.38, { focus: "think" });
  S("verify", "focus", "hall", null, P(hp(-98, 15, 2.6), ctr(3.8), 52), 0.38, { focus: "verify" });

  /* ---- helpers for hall <-> wing travel ---- */
  const approachGate = (env: EnvId, fromGateDeg: number | null) => {
    const g = gateDeg(env);
    const wl = (x: number, y: number, z: number): V3 => toWorld(env, [x, y, z]);
    if (fromGateDeg !== null) {
      // orbit around the installation towards this gate
      const n = Math.max(1, Math.ceil(Math.abs(fromGateDeg - g) / 24));
      for (let j = 1; j < n; j++) {
        const az = fromGateDeg + ((g - fromGateDeg) * j) / n;
        V(P(hp(az, 19.5, 3.0), ctr(4.6), 54));
      }
    }
    V(P(hp(g + 8, 19.2, 3.0), hp(g - 22, 24.5, 3.4), 54));
    V(P(hp(g + 1.5, 23.0, 2.9), wl(0, 3.2, -6), 54));
    V(P(wl(0, 2.9, 9), wl(0, 3.4, -10), 54));
  };
  const leaveWing = (env: EnvId, lastCamZ: number) => {
    const side = SIDE[env];
    const g = gateDeg(env);
    const wl = (x: number, y: number, z: number): V3 => toWorld(env, [x, y, z]);
    V(P(wl(side * 2.0, 2.9, Math.min(lastCamZ + 6, -3)), wl(0, 3.4, 8), 54));
    V(P(wl(0, 3.0, -1.0), ctr(4.6), 54));
    V(P(wl(0, 2.9, 9), ctr(4.6), 54));
    V(P(hp(g, 21.5, 3.1), ctr(4.8), 54));
  };

  /* ---- the three wings ---- */
  let prevGate: number | null = null;
  const verifyAz = (-98 + 360) % 360;
  for (const env of ENV_IDS) {
    approachGate(env, prevGate === null ? verifyAz : prevGate);
    const wl = (x: number, y: number, z: number): V3 => toWorld(env, [x, y, z]);
    S(`env:${env}`, "wing", env, env, P(wl(0, 3.0, 3.5), wl(0, 4.0, -30), 56), 0.36);
    const slugs = bays[env];
    let lastCamZ = 3.5;
    slugs.forEach((slug, i) => {
      const b = bayPose(env, i);
      S(`bay:${slug}`, "bay", env, env, P(b.cam, b.look, 50), 0.42, { slug });
      lastCamZ = BAY.z0 - i * BAY.step + BAY.camDZ;
    });
    leaveWing(env, lastCamZ);
    prevGate = gateDeg(env);
  }

  /* ---- Integrated Experiences gallery, set into the hall wall ---- */
  const lastGate = prevGate ?? 115;
  if (gallery.length > 0) {
    const first = galleryPose(0);
    V(P(hp(lastGate - 1, 22.0, 3.0), hp(lastGate - 40, 22.5, 3.0), 54));
    V(P(hp(lastGate - 7, 18.6, 2.9), first.look, 54));
    gallery.forEach((slug, i) => {
      const g = galleryPose(i);
      S(`bay:${slug}`, "bay", "hall", null, P(g.cam, g.look, 50), 0.42, { slug });
    });
    V(P(hp(63, 17.2, 3.2), hp(36, 21.0, 3.0), 54));
    V(P(hp(46, 17.6, 3.5), hp(18, 19.0, 4.0), 54));
  } else {
    const n = Math.ceil((lastGate - 40) / 24);
    for (let j = 1; j <= n; j++) {
      const az = lastGate + ((40 - lastGate) * j) / n;
      V(P(hp(az, 19, 3.2), ctr(4.8), 54));
    }
  }

  /* ---- observation centre (engineer profile) ---- */
  V(P(hp(30, 15.2, 4.8), ctr(8.0), 54));
  V(P(hp(14, 15.8, 9.9), ctr(9.0), 54));
  V(P(hp(5, 17.3, 11.5), ctr(9.2), 54));
  S("profile", "profile", "deck", null, P(hp(0, 21.5, 10.7), ctr(9.2), 56), 0.9);

  /* ---- assemble stations and legs ---- */
  const stations: Station[] = [];
  const legVias: Pose[][] = [];
  let pending: Pose[] = [];
  for (const it of items) {
    if (it.via) {
      pending.push(it.via);
      continue;
    }
    const st = it.station as Station & { skipMobile: boolean };
    if (mobile && st.skipMobile) {
      pending.push(st.pose);
      continue;
    }
    if (stations.length > 0) legVias.push(pending);
    pending = [];
    const { skipMobile: _skip, ...clean } = st;
    void _skip;
    stations.push(clean);
  }

  const holdK = mobile ? 0.5 : 1;
  const legK = mobile ? 0.8 : 1;
  const segments: TourSegment[] = [];
  let cursor = 0;
  stations.forEach((st, i) => {
    const hold = st.hold * holdK;
    segments.push({ type: "hold", start: cursor, end: cursor + hold, station: i, next: i });
    cursor += hold;
    if (i < stations.length - 1) {
      const keys = [st.pose, ...legVias[i], stations[i + 1].pose].map(poseToKey);
      const params = chordParams(keys);
      const length = params[params.length - 1];
      const dur = clamp(0.17 + 0.0062 * length, 0.4, 3.4) * legK;
      segments.push({ type: "leg", start: cursor, end: cursor + dur, station: i, next: i + 1, keys, params });
      cursor += dur;
    }
  });
  const total = cursor;

  const offsets: Record<string, number> = {};
  for (const sg of segments) {
    if (sg.type === "hold") offsets[stations[sg.station].id] = (sg.start + sg.end) / 2 / total;
  }
  const idx: Record<string, number> = {};
  stations.forEach((s, i) => (idx[s.id] = i));

  const evaluate = (progress: number): TourSample => {
    const x = clamp(progress) * total;
    let seg = segments[segments.length - 1];
    for (let i = 0; i < segments.length; i++) {
      if (x <= segments[i].end) {
        seg = segments[i];
        break;
      }
    }
    if (seg.type === "hold") return { pose: stations[seg.station].pose, station: seg.station, moving: false };
    const t = clamp((x - seg.start) / (seg.end - seg.start));
    const keys = seg.keys as number[][];
    const params = seg.params as number[];
    const s = params[0] + smooth(t) * (params[params.length - 1] - params[0]);
    return { pose: keyToPose(splineN(keys, params, s)), station: t < 0.5 ? seg.station : seg.next, moving: true };
  };

  return { stations, segments, total, offsets, indexOf: (id) => (id in idx ? idx[id] : -1), evaluate };
}

/** Height of the scroll proxy (in screens) for a tour: one extra screen is the viewport itself. */
export const scrollScreens = (t: Tour): number => t.total + 1;
export const HALL_CENTER_XZ = { x: HALL.cx, z: HALL.cz };
