/**
 * A small fixed pool of lights that relocates to whichever zone the camera is in. The light count never
 * changes (changing it would force shader recompiles), only positions, colours and intensities.
 */
import * as THREE from "three";
import { ENV_IDS, HALL, toWorld, zoneAt } from "../layout";
import type { EnvId, ZoneId } from "../layout";
import { damp } from "../math";
import type { V3 } from "../math";
import { COLORS } from "./kit";
import type { Quality } from "./kit";

interface PL {
  pos: V3;
  color: string;
  intensity: number;
  distance: number;
}
interface Preset {
  hemi: number;
  dir: number;
  points: PL[];
  spot: { pos: V3; target: V3; intensity: number; angle: number };
}

const hallPreset = (): Preset => ({
  hemi: 0.85,
  dir: 0.35,
  points: [
    { pos: [HALL.cx + 15, 13, HALL.cz + 6], color: COLORS.amber, intensity: 1100, distance: 55 },
    { pos: [HALL.cx - 15, 13, HALL.cz + 6], color: COLORS.cyan, intensity: 800, distance: 55 },
    { pos: [HALL.cx, 8, HALL.cz - 16], color: COLORS.warm, intensity: 800, distance: 50 },
    { pos: [HALL.cx, 3, HALL.cz + 16], color: COLORS.amber, intensity: 500, distance: 40 },
  ],
  spot: { pos: [HALL.cx, 21, HALL.cz], target: [HALL.cx, 2, HALL.cz], intensity: 9000, angle: 0.55 },
});
const exteriorPreset = (): Preset => ({
  hemi: 0.7,
  dir: 1.1,
  points: [
    { pos: [0, 7, 9], color: COLORS.amber, intensity: 1300, distance: 50 },
    { pos: [-18, 6, 14], color: COLORS.cyan, intensity: 500, distance: 40 },
    { pos: [18, 6, 14], color: COLORS.cyan, intensity: 500, distance: 40 },
    { pos: [0, 5, -5], color: COLORS.amber, intensity: 600, distance: 30 },
  ],
  spot: { pos: [0, 22, 42], target: [0, 5, 0], intensity: 12000, angle: 0.3 },
});
const entrancePreset = (): Preset => ({
  hemi: 0.6,
  dir: 0.2,
  points: [
    { pos: [0, 7.5, -2], color: COLORS.amber, intensity: 500, distance: 30 },
    { pos: [0, 7.5, -8], color: COLORS.amber, intensity: 600, distance: 30 },
    { pos: [0, 4, -14], color: COLORS.warm, intensity: 700, distance: 40 },
    { pos: [0, 3, 6], color: COLORS.cyan, intensity: 300, distance: 30 },
  ],
  spot: { pos: [0, 8.5, -5], target: [0, 0, -5], intensity: 1500, angle: 0.8 },
});
const wingPreset = (env: EnvId): Preset => {
  const w = (x: number, y: number, z: number): V3 => toWorld(env, [x, y, z]);
  return {
    hemi: 0.8,
    dir: 0.12,
    points: [
      { pos: w(-8, 10, -12), color: COLORS.amber, intensity: 1100, distance: 45 },
      { pos: w(8, 10, -24), color: env === "physical" ? COLORS.warm : COLORS.cyan, intensity: 1200, distance: 45 },
      { pos: w(-8, 10, -36), color: COLORS.amber, intensity: 1100, distance: 45 },
      { pos: w(0, 6, 6), color: COLORS.cyan, intensity: 450, distance: 30 },
    ],
    spot: { pos: w(8, 13, -26), target: w(8, 0, -26), intensity: 6000, angle: 0.7 },
  };
};

const presetFor = (z: ZoneId): Preset => {
  if (z === "exterior") return exteriorPreset();
  if (z === "entrance") return entrancePreset();
  if (z === "hall" || z === "deck") return hallPreset();
  return wingPreset(z as EnvId);
};

export class LightRig {
  private hemi: THREE.HemisphereLight;
  private dir: THREE.DirectionalLight;
  private points: THREE.PointLight[] = [];
  private spot: THREE.SpotLight;
  private presets = new Map<ZoneId, Preset>();
  private tmp = new THREE.Color();
  private count: number;
  group = new THREE.Group();

  constructor(q: Quality) {
    this.count = q.tier === "low" ? 2 : 4;
    this.hemi = new THREE.HemisphereLight(0x8c96aa, 0x1a140c, 0.5);
    this.dir = new THREE.DirectionalLight(0xaab8d8, 0.4);
    this.dir.position.set(-40, 30, 60);
    this.spot = new THREE.SpotLight(0xffffff, 0, 60, 0.5, 1, 2);
    this.group.add(this.hemi, this.dir, this.spot, this.spot.target);
    for (let i = 0; i < this.count; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 40, 2);
      this.points.push(p);
      this.group.add(p);
    }
    for (const z of ["exterior", "entrance", "hall", "deck", ...ENV_IDS] as ZoneId[]) this.presets.set(z, presetFor(z));
  }

  update(zone: ZoneId, dt: number, power: number): void {
    const pr = this.presets.get(zone) as Preset;
    const k = 2.6;
    const gain = 0.12 + 0.88 * power;
    this.hemi.intensity = damp(this.hemi.intensity, pr.hemi * (0.5 + 0.5 * power), k, dt);
    this.dir.intensity = damp(this.dir.intensity, pr.dir, k, dt);
    this.points.forEach((p, i) => {
      const t = pr.points[i];
      p.position.set(damp(p.position.x, t.pos[0], k, dt), damp(p.position.y, t.pos[1], k, dt), damp(p.position.z, t.pos[2], k, dt));
      p.intensity = damp(p.intensity, t.intensity * gain, k, dt);
      p.distance = damp(p.distance, t.distance, k, dt);
      this.tmp.set(t.color);
      p.color.lerp(this.tmp, Math.min(1, dt * k));
    });
    const s = pr.spot;
    this.spot.position.set(damp(this.spot.position.x, s.pos[0], k, dt), damp(this.spot.position.y, s.pos[1], k, dt), damp(this.spot.position.z, s.pos[2], k, dt));
    this.spot.target.position.set(damp(this.spot.target.position.x, s.target[0], k, dt), damp(this.spot.target.position.y, s.target[1], k, dt), damp(this.spot.target.position.z, s.target[2], k, dt));
    this.spot.intensity = damp(this.spot.intensity, s.intensity * gain, k, dt);
    this.spot.angle = damp(this.spot.angle, s.angle, k, dt);
    this.spot.distance = 70;
    this.spot.penumbra = 1;
  }

  /** Jump straight to a zone's preset (used after a cut so the first frame is correctly lit). */
  snap(zone: ZoneId, power: number): void {
    for (let i = 0; i < 40; i++) this.update(zone, 0.1, power);
  }
}
export { zoneAt };
