/** Arrival: sky, terrain, plaza, approach road, facade, mechanical entrance doors and the entrance corridor. */
import * as THREE from "three";
import { ENTRY, HALL } from "../layout";
import { COLORS, Inst, disposeTree, grp, hdr, labelMesh, mk, rng, scaled } from "./kit";
import type { Built, Lib, Machine, Quality } from "./kit";
import { gridMaterial, poolMaterial, skyMaterial } from "./shaders";
import { smooth } from "../math";

export function buildExterior(lib: Lib, q: Quality): Built {
  const root = new THREE.Group();
  const machines: Machine[] = [];
  const ext = new THREE.Group(); // visible only outside / entrance
  const ent = new THREE.Group();
  root.add(ext, ent);

  // sky
  const sky = mk(new THREE.SphereGeometry(900, 24, 12), skyMaterial());
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  root.add(sky);
  const skyMat = sky.material as THREE.ShaderMaterial;

  // terrain with a flat plateau and distant ridges
  const tg = new THREE.PlaneGeometry(1600, 1600, q.tier === "low" ? 40 : 72, q.tier === "low" ? 40 : 72);
  tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position as THREE.BufferAttribute;
  const r1 = rng(5);
  const phase = [r1() * 6, r1() * 6, r1() * 6];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rr = Math.hypot(x, z + 40);
    const n = Math.sin(x * 0.011 + phase[0]) * Math.cos(z * 0.009 + phase[1]) + 0.5 * Math.sin(x * 0.027 + z * 0.021 + phase[2]);
    const lift = Math.max(0, Math.min(1, (rr - 170) / 260));
    pos.setY(i, -0.35 + Math.max(0, n + 0.9) * 34 * lift * lift);
  }
  tg.computeVertexNormals();
  ext.add(mk(tg, new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.96, metalness: 0, envMapIntensity: 0.25 })));

  // plaza and approach road
  ext.add(mk(new THREE.BoxGeometry(170, 0.5, 150), lib.concrete, 0, -0.25, 70));
  const plazaGrid = mk(new THREE.PlaneGeometry(170, 150), gridMaterial(0, 40, 90, COLORS.amber));
  plazaGrid.rotation.x = -Math.PI / 2;
  plazaGrid.position.set(0, 0.03, 70);
  ext.add(plazaGrid);
  ext.add(mk(new THREE.BoxGeometry(14, 0.12, 300), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7, metalness: 0.1 }), 0, 0.02, 220));
  const pucks = new Inst(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), lib.amber, scaled(q, 72, 24));
  const dashes = new Inst(new THREE.BoxGeometry(0.25, 0.04, 3), lib.white, scaled(q, 36, 12));
  for (let i = 0; i < 36; i++) {
    const z = 10 + i * 8;
    pucks.add(-7.4, 0.1, z);
    pucks.add(7.4, 0.1, z);
    dashes.add(0, 0.09, z);
  }
  ext.add(pucks.mesh, dashes.mesh);
  const pool = mk(new THREE.PlaneGeometry(36, 30), poolMaterial(COLORS.amber, 0.55));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.06, 16);
  ext.add(pool);

  // facade: wings, header, frame, hazard band, louvers, sign
  const wingL = mk(new THREE.BoxGeometry(58, 26, 12), lib.dark, -34, 13, -6);
  const wingR = mk(new THREE.BoxGeometry(58, 26, 12), lib.dark, 34, 13, -6);
  const header = mk(new THREE.BoxGeometry(11, 15, 12), lib.dark, 0, 16.5, -6);
  ext.add(wingL, wingR, header);
  for (const sx of [-1, 1]) {
    ext.add(mk(new THREE.BoxGeometry(0.8, ENTRY.h, 1.4), lib.steel, sx * 5.4, ENTRY.h / 2, 0.1));
    ext.add(mk(new THREE.BoxGeometry(52, 1.0, 0.5), lib.hazard, sx * 34, 0.5, 0.25));
    ext.add(mk(new THREE.BoxGeometry(50, 0.35, 0.6), lib.steel, sx * 34, 12, 0.3));
    ext.add(mk(new THREE.BoxGeometry(50, 0.35, 0.6), lib.steel, sx * 34, 22, 0.3));
  }
  ext.add(mk(new THREE.BoxGeometry(11.6, 0.9, 1.4), lib.steel, 0, ENTRY.h + 0.45, 0.1));
  const slitMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.05) });
  const slits = new Inst(new THREE.BoxGeometry(0.16, 8, 0.12), slitMat, 64);
  for (let i = 0; i < 30; i++) {
    slits.add(-62 + i * 1.7 + 7, 17, 0.4);
    slits.add(62 - i * 1.7 - 7, 17, 0.4);
  }
  ext.add(slits.mesh);
  const sign = labelMesh("THE ENGINEERING FRONTIER", 11, lib.fonts, { color: "#ffffff", aspect: 9, size: 52, family: "display" });
  const signMat = sign.material as THREE.MeshBasicMaterial;
  sign.position.set(0, 16.6, 0.2);
  const sub = labelMesh("Research facility 01", 6, lib.fonts, { color: COLORS.amber, aspect: 10, size: 34, family: "mono" });
  sub.position.set(0, 14.9, 0.2);
  const subMat = sub.material as THREE.MeshBasicMaterial;
  ext.add(sign, sub);

  // beacons
  const beacons: THREE.MeshBasicMaterial[] = [];
  for (const [bx, bz] of [[-42, 24], [42, 24], [-42, 70], [42, 70]]) {
    ext.add(mk(new THREE.CylinderGeometry(0.22, 0.34, 26, 8), lib.steel, bx, 13, bz));
    const lamp = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.1) });
    beacons.push(lamp);
    ext.add(mk(new THREE.SphereGeometry(0.7, 12, 8), lamp, bx, 26.5, bz));
  }

  // doors: two leaves, locking bolts, status lamps, rams
  const leafGeo = new THREE.BoxGeometry(5.2, ENTRY.h, 0.8);
  const leaves: THREE.Group[] = [];
  const bolts: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.add(mk(leafGeo, lib.dark));
    for (let k = 0; k < 3; k++) leaf.add(mk(new THREE.BoxGeometry(4.2, 2.2, 0.12), lib.steel, 0, -2.8 + k * 2.9, 0.42));
    leaf.add(mk(new THREE.BoxGeometry(5.0, 0.5, 0.14), lib.hazard, 0, -ENTRY.h / 2 + 0.5, 0.43));
    leaf.add(mk(new THREE.BoxGeometry(0.12, ENTRY.h - 1, 0.14), lib.amberDim, -sx * 2.35, 0, 0.43));
    for (let k = 0; k < 4; k++) {
      const b = mk(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 10), lib.alu);
      b.rotation.z = Math.PI / 2;
      b.position.set(sx * 2.75, -3 + k * 2.2, 0);
      b.userData.sx = sx;
      leaf.add(b);
      bolts.push(b);
    }
    leaf.position.set(sx * 2.7, ENTRY.h / 2, -0.2);
    leaf.userData.sx = sx;
    leaves.push(leaf);
    ext.add(leaf);
  }
  const lampL = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.1) });
  const lampR = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.1) });
  ext.add(mk(new THREE.SphereGeometry(0.28, 10, 8), lampL, -4.0, ENTRY.h + 1.4, 0.7), mk(new THREE.SphereGeometry(0.28, 10, 8), lampR, 4.0, ENTRY.h + 1.4, 0.7));
  for (const sx of [-1, 1]) {
    const ram = mk(new THREE.CylinderGeometry(0.22, 0.22, 4.5, 10), lib.alu, sx * 3.6, ENTRY.h - 0.8, 0.9);
    ram.rotation.z = Math.PI / 2;
    ext.add(ram);
  }

  // entrance corridor
  const L = ENTRY.len;
  ent.add(mk(new THREE.BoxGeometry(ENTRY.halfW * 2, 0.4, L + 1), lib.floor, 0, -0.2, -L / 2));
  for (const sx of [-1, 1]) ent.add(mk(new THREE.BoxGeometry(0.8, ENTRY.h + 1, L + 1), lib.dark, sx * (ENTRY.halfW + 0.4), (ENTRY.h + 1) / 2 - 0.5, -L / 2));
  ent.add(mk(new THREE.BoxGeometry(ENTRY.halfW * 2 + 2, 0.8, L + 1), lib.dark, 0, ENTRY.h + 0.4, -L / 2));
  const ribs = new Inst(new THREE.BoxGeometry(ENTRY.halfW * 2 + 0.6, 0.5, 0.35), lib.steel, 6);
  const stripMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.05) });
  const strips = new Inst(new THREE.BoxGeometry(0.22, 0.12, L - 1), stripMat, 4);
  for (let i = 0; i < 5; i++) ribs.add(0, ENTRY.h - 0.2, -1 - i * 2);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) strips.add(x, ENTRY.h - 0.15, -L / 2);
  ent.add(ribs.done(), strips.done());
  const floorLine = new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 0.05) });
  for (const x of [-3.4, 3.4]) ent.add(mk(new THREE.BoxGeometry(0.1, 0.03, L), floorLine, x, 0.02, -L / 2));

  const baseAmber = new THREE.Color(COLORS.amber);
  const baseCyan = new THREE.Color(COLORS.cyan);
  machines.push({
    zone: "all",
    update: ({ t, rt, zone }) => {
      const showExt = zone === "exterior" || zone === "entrance";
      ext.visible = showExt;
      ent.visible = showExt || zone === "hall";
      sky.visible = true;
      skyMat.uniforms.uTime.value = t;
      skyMat.uniforms.uLight.value = rt.introLight;
      if (!showExt && zone !== "hall") return;
      const l = rt.introLight;
      slitMat.color.copy(baseAmber).multiplyScalar(0.05 + 2.0 * l);
      stripMat.color.copy(baseAmber).multiplyScalar(0.05 + 1.8 * l);
      floorLine.color.copy(baseCyan).multiplyScalar(0.05 + 1.2 * l);
      signMat.color.setScalar(0.04 + 1.1 * l);
      subMat.color.setScalar(0.04 + 1.1 * l);
      const blink = 0.4 + 0.6 * (Math.sin(t * 2.4) > 0.6 ? 1 : 0.15);
      for (const b of beacons) b.color.copy(baseAmber).multiplyScalar(0.1 + 2.2 * l * blink);
      const u = rt.doorUnlock;
      const o = smooth(rt.doorOpen);
      for (const b of bolts) b.position.x = (b.userData.sx as number) * (2.75 + 0.55 * (1 - u) - 0.5 * u);
      for (const leaf of leaves) {
        const sx = leaf.userData.sx as number;
        const jitter = o > 0.02 && o < 0.98 ? Math.sin(t * 60) * 0.008 : 0;
        leaf.position.x = sx * (2.7 + 4.6 * o) + jitter;
      }
      const flash = u < 1 && u > 0 ? (Math.sin(t * 14) > 0 ? 1 : 0.2) : 1;
      const done = u >= 1;
      lampL.color.copy(done ? baseCyan : baseAmber).multiplyScalar((0.1 + 2.4 * l) * flash);
      lampR.color.copy(done ? baseCyan : baseAmber).multiplyScalar((0.1 + 2.4 * l) * flash);
    },
  });

  return { root, machines, hits: [], dispose: () => disposeTree(root) };
}

export const EXTERIOR_NOTES = { hallEdgeZ: HALL.cz + HALL.r };
export { grp };
