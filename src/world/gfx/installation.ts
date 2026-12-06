/**
 * The Meridian Engine: the central installation. Three coaxial mechanisms stand for the three
 * disciplines. SENSE (outer gimbal rings with sensor heads and a scanning fan), THINK (a neural
 * lattice with travelling pulses) and VERIFY (a vault of notched plates that ratchet and lock).
 * Purely mechanical animation: nothing here represents live data.
 */
import * as THREE from "three";
import { DAIS, HALL, hallVisibleFrom } from "../layout";
import { COLORS, Inst, disposeTree, grp, hdr, labelMesh, mk, rng, scaled } from "./kit";
import type { Built, Lib, Machine, Quality } from "./kit";
import { beamMaterial, pulseMaterial, scanMaterial } from "./shaders";

const notchedPlate = (r: number, teeth: number, thick: number): THREE.BufferGeometry => {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.9;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.38, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
};

export function buildInstallation(lib: Lib, q: Quality): Built {
  const root = new THREE.Group();
  root.position.set(HALL.cx, 0, HALL.cz);
  const machines: Machine[] = [];

  // dais with machined rings and cable trenches
  root.add(mk(new THREE.CylinderGeometry(DAIS.r, DAIS.r + 0.4, DAIS.h, 64), lib.steel, 0, DAIS.h / 2, 0));
  for (const r of [10.1, 8.6, 6.0]) {
    const m = mk(new THREE.TorusGeometry(r, 0.04, 6, 96), lib.amberDim, 0, DAIS.h + 0.02, 0);
    m.rotation.x = Math.PI / 2;
    root.add(m);
  }
  const spokes = new Inst(new THREE.BoxGeometry(0.08, 0.04, 4.2), lib.dark, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spokes.add(Math.sin(a) * 8, DAIS.h + 0.03, Math.cos(a) * 8, 0, a, 0);
  }
  root.add(spokes.done());

  // spine and collars
  root.add(mk(new THREE.CylinderGeometry(0.5, 0.65, 20.6, 16), lib.dark, 0, 10.9, 0));
  for (const y of [3, 7, 13, 17, 20]) root.add(mk(new THREE.CylinderGeometry(0.85, 0.85, 0.35, 20), lib.alu, 0, y, 0));
  const pistons: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p = mk(new THREE.CylinderGeometry(0.16, 0.16, 3.4, 10), lib.alu, Math.sin(a) * 4.2, 2.4, Math.cos(a) * 4.2);
    root.add(p, mk(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 10), lib.dark, Math.sin(a) * 4.2, 1.1, Math.cos(a) * 4.2));
    pistons.push(p);
  }

  /* VERIFY: vault of notched plates */
  const vault = new THREE.Group();
  vault.position.y = 1.0;
  root.add(vault);
  const plates: THREE.Mesh[] = [];
  const plateGeo = notchedPlate(3.0, 16, 0.26);
  for (let i = 0; i < 7; i++) {
    const p = mk(plateGeo, i % 2 ? lib.steel : lib.alu, 0, i * 0.55, 0);
    plates.push(p);
    vault.add(p);
  }
  const core = mk(new THREE.CylinderGeometry(0.9, 0.9, 3.9, 20), new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 1.2) }), 0, 1.9, 0);
  vault.add(core);
  const coreMat = core.material as THREE.MeshBasicMaterial;
  const pins: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const pin = mk(new THREE.BoxGeometry(0.22, 3.6, 0.22), lib.amber, Math.sin(a) * 3.15, 1.9, Math.cos(a) * 3.15);
    pins.push(pin);
    vault.add(pin);
  }

  /* THINK: neural lattice */
  const lattice = new THREE.Group();
  lattice.position.y = 10.8;
  root.add(lattice);
  const r = rng(7);
  const shells = [1.1, 2.0, 2.9];
  const perShell = [scaled(q, 10, 6), scaled(q, 22, 10), scaled(q, 34, 14)];
  const pts: THREE.Vector3[] = [];
  const shellOf: number[] = [];
  shells.forEach((rad, s) => {
    const n = perShell[s];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / Math.max(1, n - 1)) * 2;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const th = i * 2.399963 + s;
      pts.push(new THREE.Vector3(Math.cos(th) * rr * rad, y * rad, Math.sin(th) * rr * rad));
      shellOf.push(s);
    }
  });
  const nodes = new Inst(new THREE.SphereGeometry(0.1, 8, 6), lib.cyan, pts.length);
  pts.forEach((p) => nodes.add(p.x, p.y, p.z));
  lattice.add(nodes.done());
  const ep: number[] = [];
  const et: number[] = [];
  const es: number[] = [];
  pts.forEach((p, i) => {
    const near = pts
      .map((v, j) => ({ j, d: v.distanceTo(p) }))
      .filter((o) => o.j !== i && o.j > i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const o of near) {
      const seed = r();
      ep.push(p.x, p.y, p.z, pts[o.j].x, pts[o.j].y, pts[o.j].z);
      et.push(0, 1);
      es.push(seed, seed);
    }
  });
  const eg = new THREE.BufferGeometry();
  eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  eg.setAttribute("aT", new THREE.Float32BufferAttribute(et, 1));
  eg.setAttribute("aSeed", new THREE.Float32BufferAttribute(es, 1));
  const pulse = pulseMaterial(COLORS.cyan, 0.3);
  lattice.add(new THREE.LineSegments(eg, pulse));
  const cage: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const c = mk(new THREE.TorusGeometry(3.5, 0.045, 6, 80), lib.alu);
    c.rotation.set((i * Math.PI) / 3, (i * Math.PI) / 5, 0);
    cage.push(c);
    lattice.add(c);
  }
  lattice.add(mk(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 1.6) })));

  /* SENSE: gimbal rings, ticks, sensor heads and a scanning fan */
  const gimbal = new THREE.Group();
  gimbal.position.y = 10.2;
  root.add(gimbal);
  const rings: THREE.Group[] = [];
  const specs: { r: number; tilt: number; speed: number }[] = [
    { r: 6.4, tilt: 0.0, speed: 0.12 },
    { r: 7.5, tilt: 0.5, speed: -0.09 },
    { r: 8.6, tilt: -0.35, speed: 0.07 },
  ];
  const tickN = scaled(q, 72, 24);
  const sensorGeo = new THREE.ConeGeometry(0.16, 0.5, 8);
  specs.forEach((s, i) => {
    const holder = new THREE.Group();
    holder.rotation.x = s.tilt + Math.PI / 2;
    holder.userData = s;
    const ring = mk(new THREE.TorusGeometry(s.r, 0.15 - i * 0.02, 10, 120), i === 1 ? lib.steel : lib.alu);
    holder.add(ring);
    const ticks = new Inst(new THREE.BoxGeometry(0.05, 0.05, 0.4), lib.amber, tickN);
    for (let k = 0; k < tickN; k++) {
      const a = (k / tickN) * Math.PI * 2;
      ticks.add(Math.cos(a) * (s.r + 0.2), Math.sin(a) * (s.r + 0.2), 0, 0, 0, a);
    }
    holder.add(ticks.done());
    const heads = new Inst(sensorGeo, lib.dark, 6);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + i;
      heads.add(Math.cos(a) * (s.r - 0.3), Math.sin(a) * (s.r - 0.3), 0, 0, 0, a + Math.PI / 2);
    }
    holder.add(heads.done());
    rings.push(holder);
    gimbal.add(holder);
  });
  const fan = mk(new THREE.PlaneGeometry(8.6, 9.5), scanMaterial(COLORS.amber), 0, -4.8, 0);
  fan.rotation.y = 0;
  (fan.material as THREE.ShaderMaterial).uniforms.uSpeed.value = 0.18;
  gimbal.add(fan);

  /* labels */
  const mkLabel = (text: string, y: number, color: string) => {
    const l = labelMesh(text, 3.2, lib.fonts, { color, aspect: 5, size: 72, family: "display" });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: (l.material as THREE.MeshBasicMaterial).map, transparent: true, depthWrite: false, toneMapped: false }));
    s.scale.set(3.2, 0.64, 1);
    s.position.set(0, y, 0);
    return s;
  };
  const sLab = mkLabel("SENSE", 16.4, COLORS.amber);
  const tLab = mkLabel("THINK", 13.9, COLORS.cyan);
  const vLab = mkLabel("VERIFY", 6.6, COLORS.warm);
  sLab.position.x = 9.8;
  tLab.position.x = 4.8;
  vLab.position.x = 5.0;
  root.add(sLab, tLab, vLab);

  // oculus light shaft and floor pool
  const shaft = mk(new THREE.CylinderGeometry(2.6, 7.5, 20.4, 40, 1, true), beamMaterial("#ffe2b0", 0.2), 0, 10.9, 0);
  shaft.renderOrder = 5;
  root.add(shaft);

  const baseAmber = new THREE.Color(COLORS.amber);
  const baseCyan = new THREE.Color(COLORS.cyan);
  const ratchet = plates.map((_, i) => ({ phase: i * 0.9, dir: i % 2 ? 1 : -1 }));
  machines.push({
    zone: "all",
    update: ({ t, rt, zone, cam }) => {
      root.visible = hallVisibleFrom(zone, [cam.position.x, cam.position.y, cam.position.z]);
      if (!root.visible) return;
      (shaft.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      (shaft.material as THREE.ShaderMaterial).uniforms.uI.value = 0.22 * rt.introLight;
      pulse.uniforms.uTime.value = t;
      const fs = rt.focus.sense;
      const ft = rt.focus.think;
      const fv = rt.focus.verify;
      pulse.uniforms.uBoost.value = (0.5 + 0.5 * rt.introLight) * (1 + ft * 1.3);
      coreMat.color.copy(baseCyan).multiplyScalar(0.4 + 1.2 * rt.introLight + 1.6 * fv);
      (lib.amber as THREE.MeshBasicMaterial).color.copy(baseAmber).multiplyScalar(0.3 + 1.9 * rt.introLight + 0.8 * fs);
      // SENSE
      rings.forEach((h, i) => {
        const s = h.userData as { speed: number };
        h.rotation.z = t * s.speed * (1 + fs * 2.5);
        h.rotation.y = Math.sin(t * 0.2 + i) * 0.08;
      });
      (fan.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      (fan.material as THREE.ShaderMaterial).uniforms.uGain.value = 0.45 + fs * 1.3;
      fan.rotation.y = t * 0.35;
      // THINK
      lattice.rotation.y = t * (0.12 + ft * 0.25);
      cage.forEach((c, i) => (c.rotation.z = t * (0.18 + i * 0.07)));
      lattice.position.y = 10.8 + Math.sin(t * 0.6) * 0.12;
      // VERIFY
      plates.forEach((p, i) => {
        const rt_ = ratchet[i];
        const step = Math.floor(t * 0.5 + rt_.phase);
        const frac = Math.min(1, (t * 0.5 + rt_.phase - step) * 3);
        const ease = frac * frac * (3 - 2 * frac);
        p.rotation.y = rt_.dir * ((step + ease) * (Math.PI / 8)) * (1 + fv * 0.6);
      });
      const lock = (Math.sin(t * 0.9) + 1) / 2;
      pins.forEach((pin, i) => (pin.position.y = 1.9 + (i % 2 ? lock : 1 - lock) * 0.5));
      pistons.forEach((p, i) => (p.position.y = 2.4 + Math.sin(t * 0.8 + i * 1.57) * 0.25));
    },
  });

  return { root, machines, hits: [], dispose: () => disposeTree(root) };
}
export { grp };
