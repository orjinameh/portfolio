/**
 * Facility layout: the single source of truth for where architecture, machines and
 * project bays live. The 3D builders (`gfx/*`), the camera tour and the
 * verification script (`scripts/verify-camera.mjs`) all read from here, which is
 * what makes the "camera can never clip through architecture" check meaningful.
 *
 * World axes: +Y up, the visitor arrives from +Z (south) and looks towards -Z (north).
 * Wing rooms are authored in local space (entrance at local z = 0, room runs towards
 * local -Z, hall corridor towards local +Z) and rotated into place.
 */
import { DEG, polar, rotY } from "./math";
import type { V3 } from "./math";

export type EnvId = "physical" | "autonomous" | "trust";
export type ZoneId = "exterior" | "entrance" | "hall" | "deck" | EnvId;
export const ENV_IDS: readonly EnvId[] = ["physical", "autonomous", "trust"];

export const HALL = { cx: 0, cz: -36, r: 26, h: 22 } as const;
export const ENTRY = { halfW: 5, h: 9, len: 10 } as const;
export const GATE_HALF = 11 * DEG;
export const DAIS = { r: 10.5, h: 0.7 } as const;
export const HULL = { r: 9.4, top: 21 } as const;
export const DECK = { y: 8, rIn: 17.5, rOut: 25.4, azHalf: 58 * DEG, slab: 0.7, railH: 1.1 } as const;

export const WING = {
  dist: 42,
  corridorLen: 16,
  corridorHalfW: 4.5,
  corridorH: 7.5,
  halfW: 18,
  depth: 50,
  h: 14,
} as const;

/** Compass heading of each wing, clockwise from north (-Z). */
export const HEADING: Record<EnvId, number> = { physical: -65 * DEG, autonomous: 0, trust: 65 * DEG };
/** Which local side the project bays sit on (-1 = local left wall, +1 = local right wall). */
export const SIDE: Record<EnvId, 1 | -1> = { physical: -1, autonomous: 1, trust: -1 };

export const MAX_BAYS = 4;
export type HomeId = EnvId | "hall";

/**
 * The Integrated Experiences gallery: project installations set into the central hall's
 * wall between the trust gate and the observation deck. Terminals face the installation.
 */
export const GALLERY = { r: 22.4, azDeg: [98, 82, 66], camOffsetDeg: 13, camR: 15.4, camY: 2.5, lookY: 1.9, max: 3 } as const;
export const BAY = { x: 12.5, z0: -14, step: 10, camDX: 8, camY: 2.5, camDZ: 2.2, lookY: 1.9 } as const;

/* Machine placement per wing, in wing-local metres. Machines live on the side opposite the bays. */
export const PHYS = {
  bench: { x: 6.5, z: -8, hx: 3.2, hz: 1.3, h: 1.15 },
  arm: { x: 8, z: -24, r: 5.4, h: 6.5, base: 1.15 },
  lidar: { x: 8, z: -38.5, r: 1.8, h: 9.2 },
  gantryZ: -24,
} as const;
export const AUTO = {
  layers: { x: -8, z0: -12, step: 3.6, count: 5, hx: 3.8, hy: 6.2 },
  gantry: { x: -8, z: -38, hx: 4.5, hz: 3.5, h: 6.5 },
  table: { x: -8.5, z: -5.5, r: 3.4, h: 1.2 },
} as const;
export const TRUSTW = {
  chain: { x: 14.2, z0: -7, step: 3.2, count: 12 },
  merkle: { x: 6.5, z: -31, r: 3.2, h: 9 },
  globe: { x: 7.5, z: -43, r: 3.6, h: 8.5 },
  lock: { x: 6.5, z: -16, r: 2.4, h: 8 },
} as const;

/* ---------- coordinate helpers ---------- */
export const wingHeading = (env: EnvId): number => HEADING[env];
export const wingYaw = (env: EnvId): number => -HEADING[env];
export const wingOrigin = (env: EnvId): V3 => [
  HALL.cx + WING.dist * Math.sin(HEADING[env]),
  0,
  HALL.cz - WING.dist * Math.cos(HEADING[env]),
];
export const toWorld = (env: EnvId, p: V3): V3 => {
  const r = rotY(p, wingYaw(env));
  const o = wingOrigin(env);
  return [r[0] + o[0], r[1], r[2] + o[2]];
};
export const toLocal = (env: EnvId, w: V3): V3 => {
  const o = wingOrigin(env);
  return rotY([w[0] - o[0], w[1], w[2] - o[2]], -wingYaw(env));
};
/** Azimuth (around the hall centre, 0 = south) of a wing's gate. */
export const gateAz = (env: EnvId): number => Math.PI - HEADING[env];
export const hallPoint = (azDeg: number, r: number, y: number): V3 => polar(HALL.cx, HALL.cz, azDeg * DEG, r, y);
export const hallCenter = (y = 0): V3 => [HALL.cx, y, HALL.cz];

/* ---------- project bays ---------- */
export interface BayPlacement {
  /** Wing-local position of the terminal pedestal. */
  x: number;
  z: number;
  /** Rotation about Y (wing-local) that turns the terminal's +Z face towards the room. */
  rotY: number;
}
export const bayLocal = (env: EnvId, i: number): BayPlacement => {
  const side = SIDE[env];
  return { x: side * BAY.x, z: BAY.z0 - i * BAY.step, rotY: (-side * Math.PI) / 2 };
};
export interface BayPose {
  terminal: V3;
  cam: V3;
  look: V3;
  inspectCam: V3;
  inspectLook: V3;
  diveCam: V3;
}
export const bayPose = (env: EnvId, i: number): BayPose => {
  const side = SIDE[env];
  const z = BAY.z0 - i * BAY.step;
  const tx = side * BAY.x;
  return {
    terminal: toWorld(env, [tx, 0, z]),
    cam: toWorld(env, [side * (BAY.x - BAY.camDX), BAY.camY, z + BAY.camDZ]),
    look: toWorld(env, [tx, BAY.lookY, z]),
    inspectCam: toWorld(env, [side * (BAY.x - 4.1), 2.0, z + 0.5]),
    inspectLook: toWorld(env, [tx, 1.85, z]),
    diveCam: toWorld(env, [side * (BAY.x - 1.35), 1.9, z + 0.05]),
  };
};

export interface GalleryPlacement {
  x: number;
  z: number;
  /** Rotation about Y that turns the terminal's +Z face towards the hall centre. */
  rotY: number;
  az: number;
}
export const galleryLocal = (i: number): GalleryPlacement => {
  const az = GALLERY.azDeg[i] * DEG;
  const p = polar(HALL.cx, HALL.cz, az, GALLERY.r, 0);
  return { x: p[0], z: p[2], rotY: az + Math.PI, az };
};
export const galleryPose = (i: number): BayPose => {
  const az = GALLERY.azDeg[i] * DEG;
  const camAz = (GALLERY.azDeg[i] + GALLERY.camOffsetDeg) * DEG;
  return {
    terminal: polar(HALL.cx, HALL.cz, az, GALLERY.r, 0),
    cam: polar(HALL.cx, HALL.cz, camAz, GALLERY.camR, GALLERY.camY),
    look: polar(HALL.cx, HALL.cz, az, GALLERY.r, GALLERY.lookY),
    inspectCam: polar(HALL.cx, HALL.cz, az + 0.05, GALLERY.r - 4.1, 2.0),
    inspectLook: polar(HALL.cx, HALL.cz, az, GALLERY.r, 1.85),
    diveCam: polar(HALL.cx, HALL.cz, az + 0.01, GALLERY.r - 1.35, 1.9),
  };
};

/* ---------- solids (things the camera must stay clear of) ---------- */
export interface CylSolid { kind: "cyl"; name: string; x: number; z: number; r: number; y0: number; y1: number }
export interface BoxSolid { kind: "box"; name: string; cx: number; cz: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
export interface SectorSolid { kind: "sector"; name: string; r0: number; r1: number; a0: number; a1: number; y0: number; y1: number }
export type Solid = CylSolid | BoxSolid | SectorSolid;

const lBox = (env: EnvId, name: string, x: number, z: number, hx: number, hz: number, y0: number, y1: number): BoxSolid => {
  const c = toWorld(env, [x, 0, z]);
  return { kind: "box", name: `${env}:${name}`, cx: c[0], cz: c[2], hx, hz, yaw: wingYaw(env), y0, y1 };
};
const lCyl = (env: EnvId, name: string, x: number, z: number, r: number, y0: number, y1: number): CylSolid => {
  const c = toWorld(env, [x, 0, z]);
  return { kind: "cyl", name: `${env}:${name}`, x: c[0], z: c[2], r, y0, y1 };
};

export const buildSolids = (
  bayCounts: Record<EnvId, number> = { physical: MAX_BAYS, autonomous: MAX_BAYS, trust: MAX_BAYS },
  galleryCount: number = GALLERY.max,
): Solid[] => {
  const s: Solid[] = [];
  s.push({ kind: "cyl", name: "installation-hull", x: HALL.cx, z: HALL.cz, r: HULL.r, y0: 0, y1: HULL.top });
  s.push({ kind: "sector", name: "deck-slab", r0: DECK.rIn, r1: DECK.rOut, a0: -DECK.azHalf, a1: DECK.azHalf, y0: DECK.y - DECK.slab, y1: DECK.y + 0.3 });
  s.push({ kind: "sector", name: "deck-rail", r0: DECK.rIn - 0.3, r1: DECK.rIn + 0.1, a0: -DECK.azHalf, a1: DECK.azHalf, y0: DECK.y + 0.3, y1: DECK.y + 0.3 + DECK.railH });
  s.push({ kind: "sector", name: "deck-consoles", r0: 22.3, r1: 24.9, a0: -40 * DEG, a1: 40 * DEG, y0: DECK.y + 0.3, y1: DECK.y + 1.9 });
  for (const az of [-45, -20, 20, 45]) {
    const p = polar(HALL.cx, HALL.cz, az * DEG, 21, 0);
    s.push({ kind: "cyl", name: `deck-column${az}`, x: p[0], z: p[2], r: 0.7, y0: 0, y1: DECK.y - DECK.slab });
  }
  for (let i = 0; i < galleryCount; i++) {
    const g = galleryLocal(i);
    s.push({ kind: "cyl", name: `gallery${i}`, x: g.x, z: g.z, r: 1.9, y0: 0, y1: 3.4 });
  }
  // Physical wing
  s.push(lBox("physical", "bench", PHYS.bench.x, PHYS.bench.z, PHYS.bench.hx, PHYS.bench.hz, 0, PHYS.bench.h));
  s.push(lCyl("physical", "arm", PHYS.arm.x, PHYS.arm.z, PHYS.arm.r, 0, PHYS.arm.h));
  s.push(lCyl("physical", "lidar", PHYS.lidar.x, PHYS.lidar.z, PHYS.lidar.r, 0, PHYS.lidar.h));
  // Autonomous wing
  const L = AUTO.layers;
  s.push(lBox("autonomous", "neural-layers", L.x, L.z0 - ((L.count - 1) * L.step) / 2, L.hx, ((L.count - 1) * L.step) / 2 + 0.6, 0, L.hy + 0.6));
  s.push(lBox("autonomous", "vision-gantry", AUTO.gantry.x, AUTO.gantry.z, AUTO.gantry.hx, AUTO.gantry.hz, 0, AUTO.gantry.h));
  s.push(lCyl("autonomous", "agent-table", AUTO.table.x, AUTO.table.z, AUTO.table.r, 0, 3.2));
  // Trust wing
  const C = TRUSTW.chain;
  s.push(lBox("trust", "hash-chain", C.x, C.z0 - ((C.count - 1) * C.step) / 2, 1.2, ((C.count - 1) * C.step) / 2 + 1.4, 0, 4.2));
  s.push(lCyl("trust", "merkle", TRUSTW.merkle.x, TRUSTW.merkle.z, TRUSTW.merkle.r, 0, TRUSTW.merkle.h));
  s.push(lCyl("trust", "globe", TRUSTW.globe.x, TRUSTW.globe.z, TRUSTW.globe.r, 0, TRUSTW.globe.h));
  s.push(lCyl("trust", "lock", TRUSTW.lock.x, TRUSTW.lock.z, TRUSTW.lock.r, 0, TRUSTW.lock.h));
  // Bay pedestals
  for (const env of ENV_IDS) {
    for (let i = 0; i < bayCounts[env]; i++) {
      const b = bayLocal(env, i);
      s.push(lBox(env, `bay${i}`, b.x, b.z, 1.6, 1.6, 0, 3.4));
    }
  }
  return s;
};
export const SOLIDS: Solid[] = buildSolids();

/** Signed distance estimate from a point to a solid (negative = inside). */
export const clearance = (p: V3, s: Solid): number => {
  const dyv = Math.max(s.y0 - p[1], p[1] - s.y1);
  let dh: number;
  if (s.kind === "cyl") {
    dh = Math.hypot(p[0] - s.x, p[2] - s.z) - s.r;
  } else if (s.kind === "box") {
    const l = rotY([p[0] - s.cx, 0, p[2] - s.cz], -s.yaw);
    const dx = Math.abs(l[0]) - s.hx;
    const dz = Math.abs(l[2]) - s.hz;
    dh = dx > 0 || dz > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) : Math.max(dx, dz);
  } else {
    const dx = p[0] - HALL.cx;
    const dz = p[2] - HALL.cz;
    const r = Math.hypot(dx, dz);
    const az = Math.atan2(dx, dz);
    const dr = Math.max(s.r0 - r, r - s.r1);
    const da = (az < s.a0 ? s.a0 - az : az > s.a1 ? az - s.a1 : -1) * r;
    dh = dr > 0 || da > 0 ? Math.hypot(Math.max(dr, 0), Math.max(da, 0)) : Math.max(dr, da);
  }
  if (dh > 0 || dyv > 0) return Math.hypot(Math.max(dh, 0), Math.max(dyv, 0));
  return Math.max(dh, dyv);
};

/* ---------- free space (volumes the camera may occupy) ---------- */
export interface FreeVolume { name: string; test: (p: V3) => boolean }
export const FREE: FreeVolume[] = [
  { name: "exterior", test: (p) => p[2] >= 1.6 && p[2] <= 150 && Math.abs(p[0]) <= 95 && p[1] >= 0.9 && p[1] <= 70 },
  {
    name: "entrance",
    test: (p) => Math.abs(p[0]) <= ENTRY.halfW - 1.3 && p[2] <= 1.7 && p[2] >= HALL.cz + HALL.r - 2.5 && p[1] >= 0.9 && p[1] <= ENTRY.h - 1.0,
  },
  { name: "hall", test: (p) => Math.hypot(p[0] - HALL.cx, p[2] - HALL.cz) <= HALL.r - 1.6 && p[1] >= 0.9 && p[1] <= HALL.h - 1.5 },
];
for (const env of ENV_IDS) {
  FREE.push({
    name: `${env}-corridor`,
    test: (p) => {
      const l = toLocal(env, p);
      return Math.abs(l[0]) <= WING.corridorHalfW - 1.2 && l[2] >= -0.5 && l[2] <= WING.corridorLen + 1.8 && l[1] >= 0.9 && l[1] <= WING.corridorH - 0.9;
    },
  });
  FREE.push({
    name: `${env}-room`,
    test: (p) => {
      const l = toLocal(env, p);
      return Math.abs(l[0]) <= WING.halfW - 1.8 && l[2] >= -WING.depth + 2 && l[2] <= 0.3 && l[1] >= 0.9 && l[1] <= WING.h - 1.5;
    },
  });
}
export const inFree = (p: V3): string | null => {
  for (const v of FREE) if (v.test(p)) return v.name;
  return null;
};

/** Classify a world position (HUD environment indicator, lighting, culling). */
export const zoneAt = (p: V3): ZoneId => {
  const dx = p[0] - HALL.cx;
  const dz = p[2] - HALL.cz;
  const r = Math.hypot(dx, dz);
  if (r <= HALL.r + 0.2) {
    if (p[1] > DECK.y - 0.8 && r > DECK.rIn - 1.5 && Math.abs(Math.atan2(dx, dz)) <= DECK.azHalf + 0.1) return "deck";
    return "hall";
  }
  for (const env of ENV_IDS) {
    const l = toLocal(env, p);
    if (Math.abs(l[0]) <= WING.halfW && l[2] <= WING.corridorLen + 0.5 && l[2] >= -WING.depth - 0.5) return env;
  }
  if (Math.abs(p[0]) <= ENTRY.halfW + 0.5 && p[2] <= 1.5 && p[2] >= HALL.cz + HALL.r - 1) return "entrance";
  return "exterior";
};

/**
 * Should the central hall (and its installation) be drawn? Always when the camera is in or near the hall,
 * and also while the camera is in a wing's corridor, so the hall stays visible when looking back or ahead through the gate.
 */
export const hallVisibleFrom = (zone: ZoneId, p: V3): boolean => {
  if (zone === "hall" || zone === "deck" || zone === "entrance" || zone === "exterior") return true;
  const g = toWorld(zone as EnvId, [0, 0, WING.corridorLen]);
  return Math.hypot(p[0] - g[0], p[2] - g[2]) < 34;
};
/** World position of a wing's gate threshold (hall side of its corridor). */
export const gateThreshold = (env: EnvId): V3 => toWorld(env, [0, 0, WING.corridorLen]);
