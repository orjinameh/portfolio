/** Central engineering hall: shell, floor, ceiling, gate frames, observation deck and the Integrated Experiences gallery. */
import * as THREE from "three";
import { DAIS, DECK, ENV_IDS, GALLERY, HALL, galleryLocal, gateAz, gateThreshold, hallVisibleFrom } from "../layout";
import type { EnvId, ZoneId } from "../layout";
import { DEG } from "../math";
import { COLORS, Inst, disposeTree, grp, hdr, labelMesh, mk, rng, scaled } from "./kit";
import type { Built, HitTarget, Lib, Machine, Quality } from "./kit";
import { gridMaterial, poolMaterial } from "./shaders";
import { buildTerminal } from "./terminal";
import type { Terminal, TerminalSpec } from "./terminal";

export interface HallOptions {
  gallery: TerminalSpec[];
  gateNames: Record<EnvId, { code: string; name: string }>;
  galleryName: string;
  onGate: (env: EnvId) => void;
  onProject: (slug: string) => void;
  getZone: () => ZoneId;
}

const OPENINGS_DEG = [0, 115, 180, 245];
const HALF = 11.5;

const arcs = (): [number, number][] => {
  const sorted = [...OPENINGS_DEG].sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 0; i < sorted.length; i++) {
    const a0 = sorted[i] + HALF;
    const a1 = (i + 1 < sorted.length ? sorted[i + 1] : 360) - HALF;
    out.push([a0, a1]);
  }
  // the last arc runs to 360 - HALF and the first opening starts at 0, so it is already correct
  return out;
};
const inOpening = (azDeg: number, margin: number): boolean => OPENINGS_DEG.some((o) => Math.min(Math.abs(azDeg - o), 360 - Math.abs(azDeg - o)) < HALF + margin);

export function buildHall(lib: Lib, q: Quality, opts: HallOptions): Built {
  const root = new THREE.Group();
  const machines: Machine[] = [];
  const hits: HitTarget[] = [];
  const C = new THREE.Vector3(HALL.cx, 0, HALL.cz);
  const at = (azDeg: number, r: number, y: number) => new THREE.Vector3(HALL.cx + r * Math.sin(azDeg * DEG), y, HALL.cz + r * Math.cos(azDeg * DEG));

  const wallMat = (m: THREE.MeshStandardMaterial, side: THREE.Side = THREE.BackSide) => {
    const c = m.clone();
    c.userData = {};
    c.side = side;
    return c;
  };
  const wallDark = wallMat(lib.dark);
  const wallSteel = wallMat(lib.steel);
  const glassBoth = wallMat(lib.glass, THREE.DoubleSide);

  /* floor */
  const floor = mk(new THREE.CircleGeometry(HALL.r + 0.3, 96), lib.floor, HALL.cx, 0, HALL.cz);
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);
  const grid = mk(new THREE.CircleGeometry(HALL.r, 96), gridMaterial(HALL.cx, HALL.cz, HALL.r, COLORS.amber), HALL.cx, 0.03, HALL.cz);
  grid.rotation.x = -Math.PI / 2;
  root.add(grid);
  for (const r of [12.2, 14.2, 19.5, 24.3]) {
    const ring = mk(new THREE.RingGeometry(r - 0.05, r + 0.05, 128), lib.amberDim, HALL.cx, 0.045, HALL.cz);
    ring.rotation.x = -Math.PI / 2;
    root.add(ring);
  }
  const pool = mk(new THREE.PlaneGeometry(34, 34), poolMaterial(COLORS.amber, 0.32), HALL.cx, 0.06, HALL.cz);
  pool.rotation.x = -Math.PI / 2;
  root.add(pool);

  /* wall arcs in three bands */
  const arcSegs = (len: number) => Math.max(4, Math.ceil(len / 3));
  for (const [a0, a1] of arcs()) {
    const len = a1 - a0;
    const mkBand = (y0: number, y1: number, mat: THREE.Material) => {
      const g = new THREE.CylinderGeometry(HALL.r, HALL.r, y1 - y0, arcSegs(len), 1, true, a0 * DEG, len * DEG);
      root.add(mk(g, mat, HALL.cx, (y0 + y1) / 2, HALL.cz));
    };
    mkBand(0, 4, wallDark);
    mkBand(4, 15, wallSteel);
    mkBand(15, HALL.h, wallDark);
    const trim = new THREE.CylinderGeometry(HALL.r - 0.05, HALL.r - 0.05, 0.14, arcSegs(len), 1, true, a0 * DEG, len * DEG);
    root.add(mk(trim, lib.amberDim, HALL.cx, 4, HALL.cz), mk(trim, lib.cyanDim, HALL.cx, 15, HALL.cz));
  }
  const ribs = new Inst(new THREE.BoxGeometry(0.8, HALL.h, 1.1), lib.dark, 60);
  const slitMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.05) });
  const slits = new Inst(new THREE.BoxGeometry(0.2, 3.6, 0.1), slitMat, 120);
  for (let a = 3; a < 360; a += 6) {
    if (inOpening(a, 1.5)) continue;
    const p = at(a, HALL.r - 0.5, HALL.h / 2);
    ribs.add(p.x, p.y, p.z, 0, a * DEG, 0);
    const s = at(a + 3, HALL.r - 0.12, 9.6);
    slits.add(s.x, s.y, s.z, 0, (a + 3) * DEG, 0);
  }
  root.add(ribs.done(), slits.done());

  /* ceiling, beams, ring lights */
  const ceil = mk(new THREE.RingGeometry(3.4, HALL.r + 0.3, 72), lib.dark, HALL.cx, HALL.h, HALL.cz);
  ceil.rotation.x = Math.PI / 2;
  root.add(ceil);
  const beams = new Inst(new THREE.BoxGeometry(0.55, 0.9, 22.8), lib.steel, 24);
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    const p = at(a, 14.9, HALL.h - 0.5);
    beams.add(p.x, p.y, p.z, 0, a * DEG, 0);
  }
  root.add(beams.done());
  for (const [r, y] of [[15, 21.0], [21, 20.5]]) {
    const t = mk(new THREE.TorusGeometry(r, 0.1, 8, 120), lib.amber, HALL.cx, y, HALL.cz);
    t.rotation.x = Math.PI / 2;
    root.add(t);
  }

  /* gate and entrance frames */
  const plugs: { mesh: THREE.Mesh; x: number; z: number }[] = [];
  const frame = (azDeg: number, kind: "entrance" | "gate", env?: EnvId) => {
    const f = new THREE.Group();
    const p = at(azDeg, HALL.r - 0.2, 0);
    f.position.copy(p);
    f.rotation.y = azDeg * DEG;
    for (const sx of [-1, 1]) {
      f.add(mk(new THREE.BoxGeometry(1.0, 10, 1.6), lib.steel, sx * 5.1, 5, 0));
      f.add(mk(new THREE.BoxGeometry(0.12, 9, 0.12), lib.amberDim, sx * 4.5, 4.5, -0.6));
    }
    f.add(mk(new THREE.BoxGeometry(11.2, 1.4, 1.6), lib.steel, 0, 10.2, 0));
    f.add(mk(new THREE.BoxGeometry(9.0, 0.12, 0.12), lib.amber, 0, 9.4, -0.6));
    if (kind === "gate" && env) {
      const n = opts.gateNames[env];
      const code = labelMesh(n.code, 3.2, lib.fonts, { color: COLORS.amber, aspect: 8, size: 40, family: "mono" });
      const name = labelMesh(n.name, 7.6, lib.fonts, { color: COLORS.warm, aspect: 8, size: 76, family: "display" });
      for (const m of [code, name]) m.rotation.y = Math.PI;
      code.position.set(0, 12.6, -0.85);
      name.position.set(0, 11.5, -0.85);
      f.add(code, name, mk(new THREE.BoxGeometry(8.6, 2.6, 0.3), lib.dark, 0, 12.1, -0.55));
      const proxy = mk(new THREE.BoxGeometry(10, 9, 1.4), new THREE.MeshBasicMaterial({ visible: false }), 0, 4.5, 0);
      proxy.visible = false;
      f.add(proxy);
      const plug = grp(mk(new THREE.BoxGeometry(9.6, 9.2, 0.5), lib.dark, 0, 4.6, 0.1), mk(new THREE.BoxGeometry(0.12, 8.6, 0.1), lib.amber, 0, 4.6, -0.2), mk(new THREE.BoxGeometry(9.2, 0.7, 0.1), lib.hazard, 0, 0.5, -0.2));
      f.add(plug);
      const gt = gateThreshold(env);
      plugs.push({ mesh: plug as unknown as THREE.Mesh, x: gt[0], z: gt[2] });
      hits.push({ id: `gate:${env}`, kind: "gate", proxy, label: n.name, enabled: () => opts.getZone() === "hall" || opts.getZone() === "deck", select: () => opts.onGate(env) });
    }
    root.add(f);
  };
  frame(0, "entrance");
  for (const env of ENV_IDS) frame((gateAz(env) / DEG + 360) % 360, "gate", env);

  /* observation deck */
  const n = 36;
  const shape = new THREE.Shape();
  for (let i = 0; i <= n; i++) {
    const a = -DECK.azHalf + (i / n) * DECK.azHalf * 2;
    const x = DECK.rIn * Math.sin(a);
    const y = -DECK.rIn * Math.cos(a);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const a = -DECK.azHalf + (i / n) * DECK.azHalf * 2;
    shape.lineTo(DECK.rOut * Math.sin(a), -DECK.rOut * Math.cos(a));
  }
  shape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: DECK.slab, bevelEnabled: false });
  deckGeo.rotateX(-Math.PI / 2);
  const deck = mk(deckGeo, lib.steel, HALL.cx, DECK.y - DECK.slab, HALL.cz);
  root.add(deck);
  const edge = new THREE.CylinderGeometry(DECK.rIn - 0.02, DECK.rIn - 0.02, 0.1, n, 1, true, -DECK.azHalf, DECK.azHalf * 2);
  root.add(mk(edge, lib.cyan, HALL.cx, DECK.y - DECK.slab + 0.05, HALL.cz));
  const rail = new THREE.CylinderGeometry(DECK.rIn - 0.1, DECK.rIn - 0.1, DECK.railH, n, 1, true, -DECK.azHalf, DECK.azHalf * 2);
  root.add(mk(rail, glassBoth, HALL.cx, DECK.y + DECK.railH / 2, HALL.cz));
  const topRail = new THREE.CylinderGeometry(DECK.rIn - 0.1, DECK.rIn - 0.1, 0.08, n, 1, true, -DECK.azHalf, DECK.azHalf * 2);
  root.add(mk(topRail, lib.amber, HALL.cx, DECK.y + DECK.railH, HALL.cz));
  for (const a of [-45, -20, 20, 45]) {
    const p = at(a, 21, (DECK.y - DECK.slab) / 2);
    root.add(mk(new THREE.CylinderGeometry(0.6, 0.7, DECK.y - DECK.slab, 14), lib.dark, p.x, p.y, p.z));
    root.add(mk(new THREE.CylinderGeometry(0.75, 0.75, 0.3, 14), lib.alu, p.x, DECK.y - DECK.slab - 0.15, p.z));
  }
  const screenMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 0.2) });
  for (let a = -36; a <= 36; a += 12) {
    const d = new THREE.Group();
    const p = at(a, 23.6, DECK.y + 0.5);
    d.position.copy(p);
    d.rotation.y = a * DEG + Math.PI;
    d.add(mk(new THREE.BoxGeometry(3.2, 1.0, 1.4), lib.dark));
    const s = mk(new THREE.PlaneGeometry(2.7, 0.85), screenMat, 0, 0.95, 0.15);
    s.rotation.x = -0.45;
    d.add(s, mk(new THREE.BoxGeometry(2.9, 0.06, 0.1), lib.amberDim, 0, 0.52, 0.72));
    root.add(d);
  }
  const deckSign = labelMesh("Observation centre", 6.5, lib.fonts, { color: COLORS.warm, aspect: 7, size: 70, family: "display" });
  const dp = at(0, 25.0, 12.6);
  deckSign.position.copy(dp);
  deckSign.rotation.y = Math.PI;
  root.add(deckSign);

  /* Integrated Experiences gallery: alcoves with project terminals */
  const terminals: Terminal[] = [];
  opts.gallery.slice(0, GALLERY.max).forEach((spec, i) => {
    const g = galleryLocal(i);
    const t = buildTerminal(lib, q, spec);
    t.root.position.set(g.x, 0, g.z);
    t.root.rotation.y = g.rotY;
    root.add(t.root);
    const back = at((g.az / DEG), HALL.r - 0.9, 3.2);
    const panel = mk(new THREE.BoxGeometry(6.4, 6.4, 0.35), lib.dark, back.x, back.y, back.z);
    panel.rotation.y = g.az;
    root.add(panel);
    const strip = mk(new THREE.BoxGeometry(6.0, 0.14, 0.12), lib.cyan, 0, 3.0, -0.22);
    strip.rotation.y = 0;
    panel.add(strip);
    terminals.push(t);
    hits.push({ id: spec.slug, kind: "terminal", proxy: t.proxy, label: spec.name, enabled: () => opts.getZone() === "hall" || opts.getZone() === "deck", select: () => opts.onProject(spec.slug) });
  });
  if (opts.gallery.length > 0) {
    const gs = labelMesh(opts.galleryName, 8, lib.fonts, { color: COLORS.cyan, aspect: 8, size: 70, family: "display" });
    const sp = at(82, HALL.r - 1.3, 8.6);
    gs.position.copy(sp);
    gs.rotation.y = 82 * DEG + Math.PI;
    root.add(gs);
  }

  /* dust motes drifting in the light */
  const dustN = scaled(q, 260, 80);
  const dpos = new Float32Array(dustN * 3);
  const r = rng(13);
  for (let i = 0; i < dustN; i++) {
    const a = r() * Math.PI * 2;
    const rr = 3 + Math.sqrt(r()) * 20;
    dpos[i * 3] = HALL.cx + Math.sin(a) * rr;
    dpos[i * 3 + 1] = 0.5 + r() * 20;
    dpos[i * 3 + 2] = HALL.cz + Math.cos(a) * rr;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ size: 0.07, color: 0xffe2b0, transparent: true, opacity: 0.45, depthWrite: false, sizeAttenuation: true }));
  dust.frustumCulled = false;
  root.add(dust);

  const baseAmber = new THREE.Color(COLORS.amber);
  const baseCyan = new THREE.Color(COLORS.cyan);
  machines.push({
    zone: "all",
    update: (c) => {
      const z: ZoneId = c.zone;
      const cp = c.cam.position;
      const here = hallVisibleFrom(z, [cp.x, cp.y, cp.z]);
      root.visible = here;
      if (!here) return;
      for (const pl of plugs) pl.mesh.visible = Math.hypot(cp.x - pl.x, cp.z - pl.z) > 15.5;
      const l = c.rt.introLight;
      slitMat.color.copy(baseAmber).multiplyScalar(0.05 + 1.5 * l);
      screenMat.color.copy(baseCyan).multiplyScalar(0.1 + 0.9 * l);
      if (z === "hall" || z === "deck") {
        const a = dust.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < dustN; i++) {
          let y = a.getY(i) + c.dt * 0.12;
          if (y > 21) y = 0.5;
          a.setY(i, y);
          a.setX(i, a.getX(i) + Math.sin(c.t * 0.2 + i) * c.dt * 0.05);
        }
        a.needsUpdate = true;
      }
      for (const t of terminals) t.update(c);
    },
  });

  return { root, machines, hits, dispose: () => disposeTree(root) };
}
export { grp, DAIS };
