/**
 * A wing: gate doors, corridor, a long room, the wing's signature machines and its project bays.
 * Built in wing-local space (entrance at z = 0, room towards -Z, hall corridor towards +Z) and rotated into place.
 */
import * as THREE from "three";
import { AUTO, BAY, PHYS, SIDE, TRUSTW, WING, bayLocal, toWorld, wingOrigin, wingYaw } from "../layout";
import type { EnvId } from "../layout";
import { COLORS, Inst, canvasTexture, disposeTree, grp, hdr, mk, rng, scaled } from "./kit";
import type { Built, HitTarget, Lib, Machine, Quality } from "./kit";
import { beamMaterial, gridMaterial, poolMaterial, pulseMaterial, scanMaterial } from "./shaders";
import { buildTerminal } from "./terminal";
import type { Terminal, TerminalSpec } from "./terminal";
import { damp } from "../math";

export interface WingOptions {
  env: EnvId;
  bays: TerminalSpec[];
  onProject: (slug: string) => void;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
const ball = (r: number, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4));
type Upd = (t: number, dt: number) => void;

function gearGeometry(teeth: number, rOut: number, rRoot: number, thick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [[a, rRoot], [a + step * 0.18, rOut], [a + step * 0.42, rOut], [a + step * 0.6, rRoot]];
    pts.forEach(([ang, rad], k) => {
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, rRoot * 0.35, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/* ---------------- physical intelligence ---------------- */
function physical(lib: Lib, q: Quality, room: THREE.Group, wingCenterXZ: [number, number]): Upd[] {
  const ups: Upd[] = [];
  const S = lib.steel;
  // test bench with encoder disc
  const bench = grp(mk(box(PHYS.bench.hx * 2, PHYS.bench.h, PHYS.bench.hz * 2), lib.dark, 0, PHYS.bench.h / 2, 0), mk(box(PHYS.bench.hx * 2 - 0.3, 0.06, PHYS.bench.hz * 2 - 0.3), S, 0, PHYS.bench.h + 0.03, 0));
  bench.position.set(PHYS.bench.x, 0, PHYS.bench.z);
  const disc = new THREE.Group();
  disc.position.set(-1.2, PHYS.bench.h + 0.7, 0);
  disc.add(mk(cyl(0.6, 0.6, 0.06, 40), lib.alu));
  const slits = new Inst(box(0.04, 0.02, 0.18), lib.dark, 36);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    slits.add(Math.cos(a) * 0.46, 0.035, Math.sin(a) * 0.46, 0, -a, 0);
  }
  disc.add(slits.done());
  disc.rotation.x = Math.PI / 2;
  bench.add(disc, mk(cyl(0.05, 0.05, 0.7, 8), S, -1.2, PHYS.bench.h + 0.35, 0), mk(box(1.2, 0.7, 0.8), lib.dark, 1.4, PHYS.bench.h + 0.35, 0), mk(box(0.9, 0.2, 0.04), lib.cyan, 1.4, PHYS.bench.h + 0.6, 0.42));
  room.add(bench);
  ups.push((t) => (disc.rotation.z = t * 2.2));

  // robot arm
  const arm = new THREE.Group();
  arm.position.set(PHYS.arm.x, 0, PHYS.arm.z);
  arm.add(mk(cyl(1.3, 1.5, 0.45, 28), lib.dark, 0, 0.22, 0), mk(cyl(0.9, 0.9, PHYS.arm.base, 24), S, 0, 0.7, 0));
  const j1 = new THREE.Group();
  j1.position.y = PHYS.arm.base;
  const l1 = mk(box(0.6, 2.2, 0.6), lib.alu, 0, 1.1, 0);
  const j2 = new THREE.Group();
  j2.position.y = 2.2;
  const l2 = mk(box(0.5, 2.8, 0.5), S, 0, 1.4, 0);
  const j3 = new THREE.Group();
  j3.position.y = 2.8;
  const l3 = mk(box(0.4, 1.9, 0.4), lib.alu, 0, 0.95, 0);
  const wrist = new THREE.Group();
  wrist.position.y = 1.9;
  wrist.add(mk(cyl(0.22, 0.22, 0.5, 14), lib.dark, 0, 0.1, 0), mk(box(0.12, 0.5, 0.12), lib.amber, 0.22, 0.45, 0), mk(box(0.12, 0.5, 0.12), lib.amber, -0.22, 0.45, 0));
  j3.add(l3, wrist);
  j2.add(l2, j3, mk(ball(0.42), lib.dark, 0, 0, 0));
  j1.add(l1, j2, mk(ball(0.5), lib.dark, 0, 0, 0));
  arm.add(j1);
  room.add(arm);
  const fence = mk(new THREE.TorusGeometry(5.9, 0.05, 6, 80), lib.amberDim, PHYS.arm.x, 0.5, PHYS.arm.z);
  fence.rotation.x = Math.PI / 2;
  room.add(fence);
  const posts = new Inst(cyl(0.07, 0.07, 1.1, 8), lib.alu, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    posts.add(PHYS.arm.x + Math.cos(a) * 5.9, 0.55, PHYS.arm.z + Math.sin(a) * 5.9);
  }
  room.add(posts.done());
  ups.push((t) => {
    j1.rotation.y = Math.sin(t * 0.5) * 1.1;
    j2.rotation.z = -0.5 + Math.sin(t * 0.8) * 0.45;
    j3.rotation.z = 0.9 + Math.sin(t * 1.1 + 1) * 0.5;
    wrist.rotation.y = t * 1.4;
  });

  // lidar tower with sweeping fan
  const tower = new THREE.Group();
  tower.position.set(PHYS.lidar.x, 0, PHYS.lidar.z);
  tower.add(mk(cyl(0.5, 0.8, 8, 16), lib.dark, 0, 4, 0));
  const head = new THREE.Group();
  head.position.y = 8.4;
  head.add(mk(cyl(0.95, 0.95, 1.1, 28), S), mk(cyl(0.97, 0.97, 0.2, 28), lib.dark, 0, 0.1, 0), mk(box(0.5, 0.18, 0.2), lib.amber, 0.9, 0.1, 0));
  const fan = mk(new THREE.PlaneGeometry(6.5, 5.5), scanMaterial(COLORS.amber), 3.3, -0.2, 0);
  fan.rotation.y = Math.PI / 2;
  (fan.material as THREE.ShaderMaterial).uniforms.uSpeed.value = 0.5;
  fan.rotation.set(0, 0, 0);
  const fanHolder = new THREE.Group();
  fanHolder.add(fan);
  fan.position.set(3.3, -2.4, 0);
  fan.rotation.x = -Math.PI / 2;
  head.add(fanHolder);
  tower.add(head);
  const ringFloor = mk(new THREE.RingGeometry(4.6, 4.75, 80), lib.amberDim, 0, 0.05, 0);
  ringFloor.rotation.x = -Math.PI / 2;
  tower.add(ringFloor);
  room.add(tower);
  ups.push((t) => {
    head.rotation.y = t * 1.3;
    (fan.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
  });

  // gear wall (right wall) and sensor wall (left wall)
  const gx = 17.4;
  room.add(mk(box(0.5, 8, 15), lib.dark, gx + 0.35, 4.6, -24));
  const gearDefs = [
    { t: 16, pr: 1.6, z: -20, y: 4, dir: 1 },
    { t: 24, pr: 2.4, z: -24, y: 4, dir: -1 },
    { t: 12, pr: 1.2, z: -24, y: 7.6, dir: 1 },
    { t: 20, pr: 2.0, z: -20.8, y: 7.6, dir: -1 },
  ];
  const gears = gearDefs.map((d) => {
    const m = mk(gearGeometry(d.t, d.pr + 0.18, d.pr - 0.22, 0.5), d.t % 8 === 0 ? lib.alu : S, gx, d.y, d.z);
    room.add(m);
    return { m, d };
  });
  ups.push((t) => gears.forEach(({ m, d }) => (m.rotation.x = d.dir * (t * 0.9 * (16 / d.t)))));
  const lens = new Inst(cyl(0.38, 0.38, 0.12, 20), lib.dark, 24);
  const eyes = new Inst(cyl(0.16, 0.16, 0.14, 12), lib.cyan, 24);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      const z = -14 - c * 5.2;
      const y = 2.2 + r * 2.1;
      lens.add(-17.5, y, z, 0, 0, Math.PI / 2);
      eyes.add(-17.42, y, z, 0, 0, Math.PI / 2);
    }
  }
  room.add(lens.done(), eyes.done());

  // PCB wall
  const traces = canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = "#0e1013";
    g.fillRect(0, 0, w, h);
    const r = rng(77);
    g.lineWidth = 3;
    for (let i = 0; i < 160; i++) {
      g.strokeStyle = i % 9 === 0 ? "#35d6ff" : "#c98a1c";
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        if (r() > 0.5) x += (r() - 0.5) * 260;
        else y += (r() - 0.5) * 160;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = "#e8a73a";
      g.fillRect(x - 4, y - 4, 8, 8);
    }
  });
  room.add(mk(box(30, 9, 0.4), new THREE.MeshBasicMaterial({ map: traces, color: 0xbbbbbb, toneMapped: false }), 0, 5.6, -49.6));
  const chips = new Inst(box(1, 0.9, 0.3), lib.dark, 14);
  const r = rng(5);
  for (let i = 0; i < 14; i++) chips.add(-13 + (i % 7) * 4.3 + r(), 3 + Math.floor(i / 7) * 3.8 + r(), -49.2, 0, 0, 0, 0.8 + r() * 1.3, 0.8 + r() * 0.9, 1);
  room.add(chips.done());

  // overhead gantry with trolley
  room.add(mk(box(36, 0.6, 0.8), S, 0, 10.5, PHYS.gantryZ));
  const trolley = grp(mk(box(1.6, 0.7, 1.4), lib.dark, 0, 0, 0), mk(cyl(0.04, 0.04, 3, 6), lib.alu, 0, -1.8, 0), mk(box(0.4, 0.3, 0.4), lib.amber, 0, -3.4, 0));
  trolley.position.set(0, 10.1, PHYS.gantryZ);
  room.add(trolley);
  ups.push((t) => (trolley.position.x = Math.sin(t * 0.25) * 12));
  void wingCenterXZ;
  return ups;
}

/* ---------------- autonomous intelligence ---------------- */
function autonomous(lib: Lib, q: Quality, room: THREE.Group): Upd[] {
  const ups: Upd[] = [];
  const L = AUTO.layers;
  const rows = 5;
  const cols = 6;
  const nodeGeo = ball(0.14, 8);
  const layerNodes: THREE.Vector3[][] = [];
  const layerInst: Inst[] = [];
  for (let i = 0; i < L.count; i++) {
    const z = L.z0 - i * L.step;
    room.add(mk(new THREE.PlaneGeometry(L.hx * 2, L.hy), new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 0.05), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), L.x, L.hy / 2 + 0.6, z));
    room.add(new THREE.LineSegments(new THREE.EdgesGeometry(box(L.hx * 2, L.hy, 0.06)), new THREE.LineBasicMaterial({ color: hdr(COLORS.cyan, 1.1) })).translateX(L.x).translateY(L.hy / 2 + 0.6).translateZ(z));
    const pts: THREE.Vector3[] = [];
    const inst = new Inst(nodeGeo, lib.cyan, rows * cols);
    for (let rI = 0; rI < rows; rI++) for (let c = 0; c < cols; c++) pts.push(new THREE.Vector3(L.x - L.hx + 0.7 + c * ((L.hx * 2 - 1.4) / (cols - 1)), 1.4 + rI * ((L.hy - 1.6) / (rows - 1)), z));
    pts.forEach((p) => inst.add(p.x, p.y, p.z));
    room.add(inst.done());
    layerNodes.push(pts);
    layerInst.push(inst);
  }
  const r = rng(31);
  const lp: number[] = [];
  const lt: number[] = [];
  const ls: number[] = [];
  for (let i = 0; i < L.count - 1; i++) {
    for (const a of layerNodes[i]) {
      for (let k = 0; k < 2; k++) {
        const b = layerNodes[i + 1][Math.floor(r() * layerNodes[i + 1].length)];
        const seed = (i * 0.2 + r() * 0.15) % 1;
        lp.push(a.x, a.y, a.z, b.x, b.y, b.z);
        lt.push(0, 1);
        ls.push(seed, seed);
      }
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
  lg.setAttribute("aT", new THREE.Float32BufferAttribute(lt, 1));
  lg.setAttribute("aSeed", new THREE.Float32BufferAttribute(ls, 1));
  const pm = pulseMaterial(COLORS.cyan, 0.22);
  room.add(new THREE.LineSegments(lg, pm));
  const dummy = new THREE.Object3D();
  ups.push((t) => {
    pm.uniforms.uTime.value = t;
    layerInst.forEach((inst, i) => {
      layerNodes[i].forEach((p, k) => {
        const a = 0.65 + 0.55 * Math.sin(t * 1.4 - i * 0.9 + k * 0.7);
        dummy.position.copy(p);
        dummy.scale.setScalar(a);
        dummy.updateMatrix();
        inst.mesh.setMatrixAt(k, dummy.matrix);
      });
      inst.mesh.instanceMatrix.needsUpdate = true;
    });
  });

  // vision gantry with a point-cloud specimen
  const G = AUTO.gantry;
  const gantry = new THREE.Group();
  gantry.position.set(G.x, 0, G.z);
  for (const sx of [-1, 1]) gantry.add(mk(box(0.6, G.h, 0.6), lib.dark, sx * G.hx, G.h / 2, 0));
  gantry.add(mk(box(G.hx * 2 + 0.6, 0.7, 0.9), lib.steel, 0, G.h, 0), mk(cyl(0.45, 0.6, 0.3, 24), lib.dark, 0, 0.15, 0));
  const knot = new THREE.TorusKnotGeometry(1.1, 0.34, scaled(q, 140, 60), 10, 2, 3);
  const kp = knot.attributes.position;
  const colors = new Float32Array(kp.count * 3);
  const cA = new THREE.Color(COLORS.cyan);
  const cB = new THREE.Color(COLORS.amber);
  for (let i = 0; i < kp.count; i++) {
    const c = new THREE.Color().lerpColors(cA, cB, (kp.getY(i) + 1.5) / 3);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  knot.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const cloud = new THREE.Points(knot, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, sizeAttenuation: true, transparent: true, opacity: 0.95 }));
  cloud.position.y = 2.4;
  const bounds = new THREE.LineSegments(new THREE.EdgesGeometry(box(3.2, 3.2, 3.2)), new THREE.LineBasicMaterial({ color: hdr(COLORS.amber, 1.4) }));
  bounds.position.y = 2.4;
  const sweep = mk(new THREE.PlaneGeometry(G.hx * 2, 3.4), scanMaterial(COLORS.cyan), 0, 2.4, 0);
  gantry.add(cloud, bounds, sweep);
  room.add(gantry);
  ups.push((t) => {
    cloud.rotation.y = t * 0.5;
    cloud.rotation.x = Math.sin(t * 0.3) * 0.3;
    const s = 1 + 0.06 * Math.sin(t * 2);
    bounds.scale.setScalar(s);
    (sweep.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
  });

  // agent table
  const T = AUTO.table;
  const table = new THREE.Group();
  table.position.set(T.x, 0, T.z);
  table.add(mk(cyl(T.r, T.r + 0.2, T.h, 40), lib.dark, 0, T.h / 2, 0), mk(cyl(T.r - 0.2, T.r - 0.2, 0.08, 40), lib.steel, 0, T.h + 0.04, 0));
  const tr = mk(new THREE.TorusGeometry(T.r - 0.3, 0.04, 6, 80), lib.cyan, 0, T.h + 0.1, 0);
  tr.rotation.x = Math.PI / 2;
  table.add(tr);
  const orbs: THREE.Mesh[] = [];
  const lineGeo = new THREE.BufferGeometry();
  const lpos = new Float32Array(6 * 2 * 3);
  lineGeo.setAttribute("position", new THREE.BufferAttribute(lpos, 3));
  for (let i = 0; i < 6; i++) {
    const o = mk(ball(0.22, 14), i % 2 ? lib.amber : lib.cyan);
    orbs.push(o);
    table.add(o);
  }
  table.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: hdr(COLORS.cyan, 1), transparent: true, opacity: 0.6 })));
  const packet = mk(ball(0.1, 8), lib.white);
  table.add(packet);
  room.add(table);
  ups.push((t) => {
    orbs.forEach((o, i) => {
      const a = t * 0.3 + (i / 6) * Math.PI * 2;
      o.position.set(Math.cos(a) * 2.1, 2.4 + Math.sin(t * 0.8 + i) * 0.25, Math.sin(a) * 2.1);
    });
    for (let i = 0; i < 6; i++) {
      const a = orbs[i].position;
      const b = orbs[(i + 1) % 6].position;
      lpos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    }
    (lineGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    const k = (t * 0.7) % 6;
    const i = Math.floor(k);
    packet.position.lerpVectors(orbs[i].position, orbs[(i + 1) % 6].position, k - i);
  });

  // racks along the left wall
  const racks = new Inst(box(1.1, 4.2, 1.2), lib.dark, 12);
  const leds = new Inst(box(0.04, 0.12, 0.7), lib.cyan, 36);
  for (let i = 0; i < 12; i++) {
    const z = -14 - i * 2.8;
    racks.add(-16.6, 2.1, z);
    for (let k = 0; k < 3; k++) leds.add(-15.98, 1.2 + k * 0.9, z);
  }
  room.add(racks.done(), leds.done());
  return ups;
}

/* ---------------- trust infrastructure ---------------- */
function trust(lib: Lib, q: Quality, room: THREE.Group): Upd[] {
  const ups: Upd[] = [];
  const C = TRUSTW.chain;
  const blocks: THREE.Mesh[] = [];
  for (let i = 0; i < C.count; i++) {
    const z = C.z0 - i * C.step;
    const b = mk(box(1.4, 3.6, 2.4), lib.dark, C.x, 1.8, z);
    room.add(b, mk(box(0.1, 2.8, 1.8), lib.cyanDim, C.x - 0.72, 1.9, z));
    blocks.push(b);
    if (i > 0) room.add(mk(box(0.12, 0.12, C.step - 2.4), lib.cyan, C.x, 2.6, z + C.step / 2));
  }
  const carry = mk(ball(0.2, 10), lib.white, C.x, 2.6, C.z0);
  room.add(carry);
  ups.push((t) => {
    const k = (t * 0.45) % C.count;
    carry.position.z = C.z0 - k * C.step;
    blocks.forEach((b, i) => (b.scale.y = 1 + (Math.abs(k - i) < 0.6 ? 0.06 : 0)));
  });

  // Merkle tree sculpture
  const M = TRUSTW.merkle;
  const tree = new THREE.Group();
  tree.position.set(M.x, 0, M.z);
  tree.add(mk(cyl(M.r, M.r + 0.3, 0.5, 32), lib.steel, 0, 0.25, 0));
  const levels = [8, 4, 2, 1];
  const nodePos: THREE.Vector3[][] = levels.map((n, l) => Array.from({ length: n }, (_, i) => new THREE.Vector3(((i + 0.5) / n - 0.5) * 5.6, 1.4 + l * 2.3, 0)));
  const tp: number[] = [];
  const tt: number[] = [];
  const ts: number[] = [];
  nodePos.forEach((lvl, l) => {
    lvl.forEach((p, i) => {
      tree.add(mk(ball(0.2 + l * 0.04, 12), lib.steel, p.x, p.y, p.z), mk(ball(0.1 + l * 0.02, 10), lib.cyan, p.x, p.y, p.z));
      if (l < levels.length - 1) {
        const parent = nodePos[l + 1][Math.floor(i / 2)];
        tp.push(p.x, p.y, p.z, parent.x, parent.y, parent.z);
        tt.push(0, 1);
        ts.push(l * 0.22, l * 0.22);
      }
    });
  });
  const tg = new THREE.BufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
  tg.setAttribute("aT", new THREE.Float32BufferAttribute(tt, 1));
  tg.setAttribute("aSeed", new THREE.Float32BufferAttribute(ts, 1));
  const tm = pulseMaterial(COLORS.cyan, 0.2);
  tree.add(new THREE.LineSegments(tg, tm));
  room.add(tree);
  ups.push((t) => (tm.uniforms.uTime.value = t));

  // network globe with bridged satellite chains
  const Gl = TRUSTW.globe;
  const globe = new THREE.Group();
  globe.position.set(Gl.x, 0, Gl.z);
  globe.add(mk(cyl(1.2, 1.6, 1.6, 24), lib.dark, 0, 0.8, 0));
  const orb = new THREE.Group();
  orb.position.y = 4.9;
  const ico = new THREE.IcosahedronGeometry(Gl.r, 1);
  orb.add(new THREE.LineSegments(new THREE.WireframeGeometry(ico), new THREE.LineBasicMaterial({ color: hdr(COLORS.cyan, 0.9), transparent: true, opacity: 0.55 })));
  const verts = ico.attributes.position;
  const nodes = new Inst(ball(0.1, 8), lib.cyan, verts.count);
  for (let i = 0; i < verts.count; i += 1) nodes.add(verts.getX(i), verts.getY(i), verts.getZ(i));
  orb.add(nodes.done());
  const rr = rng(9);
  const ap: number[] = [];
  const at_: number[] = [];
  const as: number[] = [];
  const arcN = scaled(q, 12, 6);
  for (let i = 0; i < arcN; i++) {
    const a = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize().multiplyScalar(Gl.r);
    const b = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize().multiplyScalar(Gl.r);
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(Gl.r * 1.5);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const pts = curve.getPoints(16);
    const seed = rr();
    for (let k = 0; k < pts.length - 1; k++) {
      ap.push(pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z);
      at_.push(k / 15, (k + 1) / 15);
      as.push(seed, seed);
    }
  }
  const ag = new THREE.BufferGeometry();
  ag.setAttribute("position", new THREE.Float32BufferAttribute(ap, 3));
  ag.setAttribute("aT", new THREE.Float32BufferAttribute(at_, 1));
  ag.setAttribute("aSeed", new THREE.Float32BufferAttribute(as, 1));
  const am = pulseMaterial(COLORS.amber, 0.3);
  orb.add(new THREE.LineSegments(ag, am));
  const sats: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const s = mk(ball(0.4, 14), i % 2 ? lib.amber : lib.cyan);
    sats.push(s);
    orb.add(s);
  }
  globe.add(orb);
  room.add(globe);
  ups.push((t) => {
    am.uniforms.uTime.value = t;
    orb.rotation.y = t * 0.15;
    sats.forEach((s, i) => {
      const a = t * 0.4 + (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * (Gl.r + 1.6), Math.sin(t * 0.5 + i) * 1.2, Math.sin(a) * (Gl.r + 1.6));
    });
  });

  // lock column with tumblers that align in sequence
  const K = TRUSTW.lock;
  const lock = new THREE.Group();
  lock.position.set(K.x, 0, K.z);
  lock.add(mk(cyl(0.45, 0.55, K.h, 16), lib.dark, 0, K.h / 2, 0));
  const discs: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Group();
    d.position.y = 1.0 + i * 1.1;
    d.add(mk(cyl(K.r, K.r, 0.5, 40), i % 2 ? lib.steel : lib.alu), mk(box(0.28, 0.54, 0.5), lib.amber, K.r - 0.1, 0, 0));
    discs.push(d);
    lock.add(d);
  }
  const slit = mk(box(0.12, 6.4, 0.12), new THREE.MeshBasicMaterial({ color: hdr(COLORS.cyan, 2.4), transparent: true }), K.r + 0.15, 4.2, 0);
  lock.add(slit);
  room.add(lock);
  const seeds = discs.map((_, i) => 1.3 + i * 0.77);
  ups.push((t) => {
    const cycle = (t % 9) / 9;
    discs.forEach((d, i) => {
      const settle = Math.min(1, Math.max(0, (cycle - 0.1 - i * 0.09) * 5));
      d.rotation.y = (1 - settle) * (t * 0.7 * seeds[i]) + settle * 0;
    });
    (slit.material as THREE.MeshBasicMaterial).opacity = Math.min(1, Math.max(0, (cycle - 0.7) * 6)) * (1 - Math.min(1, Math.max(0, (cycle - 0.95) * 20)));
  });
  return ups;
}

export function buildWing(lib: Lib, q: Quality, opts: WingOptions): Built {
  const { env } = opts;
  const root = new THREE.Group();
  const wing = new THREE.Group();
  const o = wingOrigin(env);
  wing.position.set(o[0], 0, o[2]);
  wing.rotation.y = wingYaw(env);
  root.add(wing);
  const hits: HitTarget[] = [];
  const machines: Machine[] = [];

  const hw = WING.halfW;
  const D = WING.depth;
  const cl = WING.corridorLen;
  const chw = WING.corridorHalfW;
  // corridor
  wing.add(mk(box(chw * 2 + 0.2, 0.4, cl + 0.6), lib.floor, 0, -0.2, cl / 2 + 0.1));
  for (const sx of [-1, 1]) wing.add(mk(box(0.8, WING.corridorH + 0.6, cl + 0.6), lib.dark, sx * (chw + 0.4), (WING.corridorH + 0.6) / 2 - 0.3, cl / 2 + 0.1));
  wing.add(mk(box(chw * 2 + 2, 0.7, cl + 0.6), lib.dark, 0, WING.corridorH + 0.35, cl / 2 + 0.1));
  const corrRibs = new Inst(box(chw * 2, 0.45, 0.35), lib.steel, 8);
  for (let i = 0; i < 6; i++) corrRibs.add(0, WING.corridorH - 0.2, 1.5 + i * 2.6);
  wing.add(corrRibs.done());
  const stripMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 1.4) });
  const strips = new Inst(box(0.2, 0.1, cl - 1), stripMat, 2);
  strips.add(-2.4, WING.corridorH - 0.15, cl / 2);
  strips.add(2.4, WING.corridorH - 0.15, cl / 2);
  wing.add(strips.done());
  for (const x of [-3.4, 3.4]) wing.add(mk(box(0.1, 0.03, cl), lib.cyanDim, x, 0.02, cl / 2));

  // gate doors at the hall end of the corridor
  const leaves: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const leaf = mk(box(4.8, WING.corridorH - 0.1, 0.5), lib.dark, sx * 2.4, (WING.corridorH - 0.1) / 2, cl - 0.4);
    leaf.add(mk(box(4.0, 0.14, 0.1), lib.amber, 0, 1.2, 0.28), mk(box(4.0, 0.5, 0.1), lib.hazard, 0, -(WING.corridorH / 2) + 0.4, 0.28));
    leaf.userData.sx = sx;
    leaves.push(leaf);
    wing.add(leaf);
  }

  // room shell
  const roomGroup = new THREE.Group();
  wing.add(roomGroup);
  roomGroup.add(mk(box(hw * 2 + 1, 0.4, D + 0.6), lib.floor, 0, -0.2, -D / 2));
  const center = toWorld(env, [0, 0, -D / 2]);
  const grid = mk(new THREE.PlaneGeometry(hw * 2, D), gridMaterial(center[0], center[2], 60, COLORS.amber), 0, 0.03, -D / 2);
  grid.rotation.x = -Math.PI / 2;
  roomGroup.add(grid);
  for (const sx of [-1, 1]) roomGroup.add(mk(box(0.8, WING.h, D + 0.6), lib.dark, sx * (hw + 0.4), WING.h / 2, -D / 2));
  roomGroup.add(mk(box(hw * 2 + 1.6, WING.h, 0.8), lib.dark, 0, WING.h / 2, -D - 0.4));
  for (const sx of [-1, 1]) roomGroup.add(mk(box(hw - chw, WING.h, 0.8), lib.dark, sx * (chw + (hw - chw) / 2), WING.h / 2, 0.4));
  roomGroup.add(mk(box(chw * 2, WING.h - WING.corridorH, 0.8), lib.dark, 0, WING.corridorH + (WING.h - WING.corridorH) / 2, 0.4));
  roomGroup.add(mk(box(hw * 2 + 1.6, 0.6, D + 1.2), lib.dark, 0, WING.h + 0.3, -D / 2));
  const cols = new Inst(box(0.7, WING.h, 0.9), lib.steel, 14);
  const wallSlits = new Inst(box(0.14, 3, 0.1), stripMat, 40);
  for (let z = -5; z > -D; z -= 8) for (const sx of [-1, 1]) cols.add(sx * (hw - 0.4), WING.h / 2, z);
  for (let z = -4; z > -D; z -= 3) for (const sx of [-1, 1]) wallSlits.add(sx * (hw - 0.1), 9.5, z);
  roomGroup.add(cols.done(), wallSlits.done());
  const trusses = new Inst(box(hw * 2, 0.5, 0.5), lib.steel, 10);
  for (let z = -4; z > -D; z -= 6) trusses.add(0, WING.h - 0.6, z);
  roomGroup.add(trusses.done());
  const ceilStrips = new Inst(box(0.2, 0.1, D - 4), stripMat, 4);
  for (const x of [-9, -3, 3, 9]) ceilStrips.add(x, WING.h - 0.35, -D / 2);
  roomGroup.add(ceilStrips.done());
  const pool = mk(new THREE.PlaneGeometry(30, 40), poolMaterial(COLORS.amber, 0.18), 0, 0.05, -D / 2);
  pool.rotation.x = -Math.PI / 2;
  roomGroup.add(pool);

  // signature machines
  const side = SIDE[env];
  void side;
  const ups = env === "physical" ? physical(lib, q, roomGroup, [o[0], o[2]]) : env === "autonomous" ? autonomous(lib, q, roomGroup) : trust(lib, q, roomGroup);

  // project bays
  const terminals: Terminal[] = [];
  opts.bays.forEach((spec, i) => {
    const b = bayLocal(env, i);
    const t = buildTerminal(lib, q, spec);
    t.root.position.set(b.x, 0, b.z);
    t.root.rotation.y = b.rotY;
    roomGroup.add(t.root);
    terminals.push(t);
    hits.push({ id: spec.slug, kind: "terminal", proxy: t.proxy, label: spec.name, enabled: () => wing.visible, select: () => opts.onProject(spec.slug) });
  });
  void BAY;

  const gateWorld = toWorld(env, [0, 3, cl]);
  let open = 0;
  const camV = new THREE.Vector3();
  machines.push({
    zone: "all",
    update: (c) => {
      camV.copy(c.cam.position);
      const d = Math.hypot(camV.x - gateWorld[0], camV.z - gateWorld[2]);
      const near = d < 16 || c.zone === env;
      open = damp(open, near ? 1 : 0, 3.2, c.dt);
      const e = open * open * (3 - 2 * open);
      for (const leaf of leaves) leaf.position.x = (leaf.userData.sx as number) * (2.4 + 4.4 * e);
      wing.visible = c.zone === env || open > 0.03;
      if (!wing.visible) return;
      stripMat.color.setScalar(1);
      stripMat.color.copy(new THREE.Color(COLORS.amber)).multiplyScalar(0.2 + 1.5 * c.rt.introLight);
      if (c.zone === env || open > 0.5) {
        for (const u of ups) u(c.t, c.dt);
        for (const t of terminals) t.update(c);
      }
    },
  });

  void beamMaterial;
  void scanMaterial;
  return { root, machines, hits, dispose: () => disposeTree(root) };
}
