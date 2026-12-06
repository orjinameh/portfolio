/**
 * One small, distinctive installation per project. Each is an abstract mechanical model of
 * what the project does. They are illustrative sculptures: nothing here plays back project data.
 */
import * as THREE from "three";
import type { ExhibitId } from "@/lib/types";
import { COLORS, Inst, canvasTexture, fitText, grp, hdr, labelMesh, mk, rng, scaled } from "./kit";
import type { Lib, Quality } from "./kit";
import { pulseMaterial, scanMaterial } from "./shaders";

export interface Exhibit {
  group: THREE.Group;
  update: (t: number) => void;
}
type Builder = (lib: Lib, q: Quality) => Exhibit;

const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number, seg = 14) => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4));
const base = (lib: Lib, r = 1.3): THREE.Mesh => mk(cyl(r, r + 0.1, 0.12, 40), lib.dark, 0, 0.06, 0);
const ringMesh = (r: number, tube: number, mat: THREE.Material): THREE.Mesh => {
  const m = mk(new THREE.TorusGeometry(r, tube, 8, 64), mat);
  m.rotation.x = Math.PI / 2;
  return m;
};
const lineMat = (hex: string, k = 1.2) => new THREE.LineBasicMaterial({ color: hdr(hex, k) });
const limb = (len: number, r: number, mat: THREE.Material) => mk(cyl(r, r, len, 8), mat, 0, -len / 2, 0);
const fadeMat = (hex: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: hdr(hex, 1.8), transparent: true, depthWrite: false });

/** Computer-vision and verifiable competition: a skeleton figure performing reps inside a scanning frame, with a verification seal. */
const vision: Builder = (lib) => {
  const g = grp(base(lib));
  const seal = ringMesh(1.05, 0.03, lib.cyan);
  seal.position.y = 0.14;
  const seal2 = ringMesh(0.8, 0.02, lib.amber);
  seal2.position.y = 0.14;
  g.add(seal, seal2);
  const hip = new THREE.Group();
  hip.position.y = 1.0;
  g.add(hip);
  hip.add(mk(cyl(0.17, 0.14, 0.6, 10), lib.steel, 0, 0.3, 0), mk(ball(0.13), lib.alu, 0, 0.78, 0));
  const leg = (sx: number) => {
    const th = new THREE.Group();
    th.position.set(sx * 0.11, 0, 0);
    th.add(limb(0.48, 0.06, lib.steel));
    const sh = new THREE.Group();
    sh.position.y = -0.48;
    sh.add(limb(0.48, 0.05, lib.steel), mk(ball(0.06), lib.cyan, 0, 0, 0));
    th.add(sh);
    hip.add(th);
    return { th, sh };
  };
  const arm = (sx: number) => {
    const up = new THREE.Group();
    up.position.set(sx * 0.24, 0.52, 0);
    up.add(limb(0.3, 0.045, lib.steel));
    const lo = new THREE.Group();
    lo.position.y = -0.3;
    lo.add(limb(0.28, 0.04, lib.steel));
    up.add(lo);
    hip.add(up);
    return { up, lo };
  };
  const legs = [leg(-1), leg(1)];
  const arms = [arm(-1), arm(1)];
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(box(1.6, 2.2, 1.1)), lineMat(COLORS.cyan));
  frame.position.y = 1.2;
  g.add(frame);
  const scan = mk(new THREE.PlaneGeometry(1.6, 2.2), scanMaterial(COLORS.cyan), 0, 1.2, 0.56);
  g.add(scan);
  const cam = grp(mk(box(0.36, 0.26, 0.4), lib.dark, 0, 0, 0), mk(cyl(0.1, 0.1, 0.22, 14), lib.alu, 0, 0, 0.3));
  (cam.children[1] as THREE.Mesh).rotation.x = Math.PI / 2;
  cam.position.set(-1.45, 1.6, 0.2);
  cam.rotation.y = 0.9;
  g.add(cam, mk(cyl(0.05, 0.05, 1.5, 8), lib.steel, -1.45, 0.8, 0.2));
  return {
    group: g,
    update: (t) => {
      const s = 0.5 + 0.5 * Math.sin(t * 1.6);
      hip.position.y = 1.02 - 0.3 * s;
      hip.rotation.x = 0.28 * s;
      for (const l of legs) {
        l.th.rotation.x = -0.95 * s;
        l.sh.rotation.x = 1.6 * s;
      }
      for (const a of arms) {
        a.up.rotation.x = -1.3 * s;
        a.lo.rotation.x = -0.2 * s;
      }
      seal.rotation.z = t * 0.6;
      seal2.rotation.z = -t * 0.9;
      (scan.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
    },
  };
};

/** Embedded health monitor: a wrist device, its exploded circuit board and sensor LEDs. The trace is illustrative. */
const embedded: Builder = (lib) => {
  const g = grp(base(lib, 1.2));
  const face = canvasTexture(256, 288, (c, w, h) => {
    c.fillStyle = "#06080a";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(53,214,255,0.18)";
    c.lineWidth = 1;
    for (let x = 0; x < w; x += 16) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    for (let y = 0; y < h; y += 16) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.strokeStyle = "#35d6ff";
    c.lineWidth = 4;
    c.beginPath();
    const mid = h / 2;
    c.moveTo(0, mid);
    for (let k = 0; k < 3; k++) {
      const x0 = k * 86;
      c.lineTo(x0 + 14, mid);
      c.lineTo(x0 + 22, mid - 10);
      c.lineTo(x0 + 30, mid);
      c.lineTo(x0 + 36, mid + 12);
      c.lineTo(x0 + 42, mid - 70);
      c.lineTo(x0 + 48, mid + 26);
      c.lineTo(x0 + 54, mid);
      c.lineTo(x0 + 70, mid - 14);
      c.lineTo(x0 + 82, mid);
    }
    c.stroke();
    c.fillStyle = "#ffa51f";
    c.font = "600 18px monospace";
    c.fillText("ILLUSTRATIVE SIGNAL", 14, h - 14);
  });
  const watch = new THREE.Group();
  watch.position.set(0, 1.3, 0);
  watch.add(mk(box(0.9, 1.0, 0.16), lib.dark), mk(box(0.34, 0.9, 0.06), lib.carbon, 0, 0.95, -0.04), mk(box(0.34, 0.9, 0.06), lib.carbon, 0, -0.95, -0.04));
  const scr = mk(new THREE.PlaneGeometry(0.76, 0.86), new THREE.MeshBasicMaterial({ map: face, toneMapped: false }), 0, 0, 0.085);
  const sweep = mk(new THREE.PlaneGeometry(0.76, 0.86), scanMaterial(COLORS.cyan), 0, 0, 0.09);
  watch.add(scr, sweep);
  g.add(watch, mk(cyl(0.06, 0.1, 0.8, 10), lib.steel, 0, 0.5, -0.12));
  const plate = new THREE.Group();
  plate.position.set(0, 1.3, -0.55);
  const traces = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = "#101216";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#ffa51f";
    c.lineWidth = 2;
    const r = rng(3);
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      let x = r() * w;
      let y = r() * h;
      c.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        if (r() > 0.5) x = r() * w;
        else y = r() * h;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  plate.add(mk(box(0.86, 0.96, 0.03), new THREE.MeshStandardMaterial({ map: traces, metalness: 0.4, roughness: 0.5 })));
  for (const [x, y, w] of [[-0.2, 0.2, 0.22], [0.15, 0.25, 0.16], [0, -0.15, 0.3], [-0.22, -0.32, 0.12]]) plate.add(mk(box(w, w * 0.8, 0.05), lib.dark, x, y, 0.04));
  const led1 = mk(ball(0.05), lib.cyan, 0.28, -0.3, 0.06);
  const led2 = mk(ball(0.05), lib.amber, 0.28, -0.42, 0.06);
  plate.add(led1, led2);
  g.add(plate);
  return {
    group: g,
    update: (t) => {
      (sweep.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      plate.position.y = 1.3 + Math.sin(t * 0.9) * 0.04;
      const beat = 0.7 + 0.5 * Math.max(0, Math.sin(t * 7.5));
      led1.scale.setScalar(beat);
      led2.scale.setScalar(0.7 + 0.3 * Math.sin(t * 3));
    },
  };
};

/** Road sensing: a ribbon of 25 m segments shaded by roughness with a phone riding along it. */
const roads: Builder = (lib, q) => {
  const g = grp(base(lib, 1.7));
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.4, 0.12, 0.9), new THREE.Vector3(-0.5, 0.12, 0.2), new THREE.Vector3(0.3, 0.12, 0.7), new THREE.Vector3(1.0, 0.12, -0.2), new THREE.Vector3(1.4, 0.12, -0.95)]);
  const n = scaled(q, 22, 12);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const segs = new THREE.InstancedMesh(box(0.3, 0.05, 0.12), mat, n);
  segs.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const rough: number[] = [];
  const r = rng(9);
  const cC = new THREE.Color(COLORS.cyan).multiplyScalar(1.3);
  const cA = new THREE.Color(COLORS.amber).multiplyScalar(1.6);
  for (let i = 0; i < n; i++) {
    rough.push(Math.pow(r(), 1.8));
    segs.setColorAt(i, new THREE.Color().lerpColors(cC, cA, rough[i]));
  }
  g.add(segs);
  const grid = new THREE.GridHelper(3.6, 9, 0x35d6ff, 0x35d6ff);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.25;
  grid.position.y = 0.1;
  g.add(grid);
  const phone = grp(mk(box(0.22, 0.04, 0.4), lib.alu), mk(box(0.18, 0.01, 0.34), lib.amber, 0, 0.025, 0));
  g.add(phone);
  const tan = new THREE.Vector3();
  const p = new THREE.Vector3();
  return {
    group: g,
    update: (t) => {
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        curve.getPointAt(u, p);
        curve.getTangentAt(u, tan);
        dummy.position.copy(p);
        dummy.position.y += 0.03 + rough[i] * 0.07 * (0.5 + 0.5 * Math.sin(t * 9 + i * 1.7));
        dummy.rotation.set(0, Math.atan2(tan.x, tan.z) + Math.PI / 2, 0);
        dummy.updateMatrix();
        segs.setMatrixAt(i, dummy.matrix);
      }
      segs.instanceMatrix.needsUpdate = true;
      const u = (t * 0.07) % 1;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tan);
      phone.position.set(p.x, 0.55 + Math.sin(t * 16) * 0.012, p.z);
      phone.rotation.y = Math.atan2(tan.x, tan.z);
    },
  };
};

/** Adversarial personas circling a checkout console, with a contract lock. */
const agents: Builder = (lib) => {
  const g = grp(base(lib, 1.5));
  const console_ = grp(mk(box(0.8, 0.9, 0.5), lib.dark, 0, 0.55, 0), mk(box(0.7, 0.4, 0.04), lib.cyan, 0, 0.8, 0.27));
  g.add(console_);
  const lock = grp(ringMesh(0.2, 0.035, lib.amber), mk(box(0.22, 0.18, 0.1), lib.amber, 0, -0.05, 0));
  lock.rotation.x = 0;
  lock.children[0].rotation.x = 0;
  lock.position.set(0, 1.45, 0);
  g.add(lock);
  const figs: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const f = grp(mk(new THREE.CapsuleGeometry(0.1, 0.32, 4, 10), i === 4 ? lib.cyan : lib.steel, 0, 0.38, 0), mk(ball(0.1), lib.alu, 0, 0.78, 0));
    figs.push(f);
    g.add(f);
  }
  const ring = ringMesh(1.15, 0.015, lib.amberDim);
  ring.position.y = 0.14;
  g.add(ring);
  const pulse = ringMesh(0.5, 0.02, fadeMat(COLORS.amber));
  pulse.position.y = 0.16;
  g.add(pulse);
  return {
    group: g,
    update: (t) => {
      figs.forEach((f, i) => {
        const a = t * (0.35 + i * 0.07) + i * 1.26;
        const rad = 1.15 - (i % 2) * 0.12;
        f.position.set(Math.cos(a) * rad, 0.12, Math.sin(a) * rad);
        f.rotation.y = -a + Math.PI / 2;
        f.scale.y = 1 + (i === 0 ? 0.08 * Math.max(0, Math.sin(t * 9)) : 0);
      });
      const k = (t * 0.8) % 1;
      pulse.scale.setScalar(0.4 + k * 1.4);
      (pulse.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      lock.rotation.y = Math.sin(t * 0.7) * 0.4;
    },
  };
};

/** Bulls against Bears: a rope between two weighted ends with a marker that tugs both ways. */
const tug: Builder = (lib) => {
  const g = grp(base(lib, 1.7));
  const L = labelMesh("BULLS", 0.9, lib.fonts, { color: COLORS.cyan, aspect: 3, size: 70 });
  const R = labelMesh("BEARS", 0.9, lib.fonts, { color: COLORS.amber, aspect: 3, size: 70 });
  L.position.set(-1.35, 1.55, 0.1);
  R.position.set(1.35, 1.55, 0.1);
  g.add(L, R);
  for (const sx of [-1, 1]) {
    g.add(mk(box(0.24, 1.2, 0.24), lib.steel, sx * 1.35, 0.7, 0), mk(box(0.5, 0.3, 0.5), sx < 0 ? lib.cyan : lib.amber, sx * 1.35, 0.28, 0));
  }
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.35, 1.1, 0), new THREE.Vector3(-0.4, 0.95, 0), new THREE.Vector3(0.4, 0.95, 0), new THREE.Vector3(1.35, 1.1, 0)]);
  g.add(mk(new THREE.TubeGeometry(curve, 32, 0.035, 6, false), lib.alu));
  const flag = mk(new THREE.ConeGeometry(0.12, 0.3, 4), lib.white, 0, 0.72, 0);
  flag.rotation.x = Math.PI;
  const pole = mk(box(0.04, 0.5, 0.04), lib.steel, 0, 0.68, 0);
  g.add(flag, pole);
  const gauge = mk(box(2.4, 0.03, 0.08), lib.cyanDim, 0, 0.2, 0.7);
  const tick = mk(box(0.05, 0.14, 0.1), lib.amber, 0, 0.2, 0.7);
  g.add(gauge, tick);
  return {
    group: g,
    update: (t) => {
      const x = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 2.3) * 0.12;
      flag.position.x = x;
      pole.position.x = x;
      tick.position.x = x * 1.6;
    },
  };
};

/** One-versus-one duel with seven locked rounds. */
const duel: Builder = (lib) => {
  const g = grp(base(lib, 1.6));
  const fighter = (sx: number, mat: THREE.Material) => {
    const f = new THREE.Group();
    f.add(mk(box(0.34, 0.6, 0.26), mat, 0, 0.4, 0), mk(box(0.4, 0.5, 0.3), lib.steel, 0, 0.95, 0), mk(box(0.24, 0.24, 0.24), lib.alu, 0, 1.4, 0), mk(box(0.14, 0.14, 0.5), mat, sx * -0.3, 1.0, 0.2));
    f.position.set(sx * 0.9, 0.12, 0);
    f.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(f);
    return f;
  };
  const a = fighter(-1, lib.cyan);
  const b = fighter(1, lib.amber);
  const rounds: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const m = mk(cyl(0.07, 0.07, 0.05, 12), lib.amberDim, -0.6 + i * 0.2, 1.95, 0);
    m.rotation.x = Math.PI / 2;
    rounds.push(m);
    g.add(m);
  }
  const hpA = mk(box(1, 0.06, 0.06), lib.cyan, -0.9, 1.75, 0);
  const hpB = mk(box(1, 0.06, 0.06), lib.amber, 0.9, 1.75, 0);
  g.add(hpA, hpB);
  return {
    group: g,
    update: (t) => {
      const lunge = Math.max(0, Math.sin(t * 2.2));
      a.position.x = -0.9 + 0.35 * lunge;
      b.position.x = 0.9 - 0.35 * Math.max(0, Math.sin(t * 2.2 + 2.6));
      const lit = Math.floor((t * 0.5) % 8);
      rounds.forEach((r, i) => r.scale.setScalar(i < lit ? 1.5 : 0.8));
      hpA.scale.x = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(t * 0.5));
      hpB.scale.x = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.5));
    },
  };
};

/** Hidden-target board with a Merkle tree and a rotating signature seal. */
const arena: Builder = (lib) => {
  const g = grp(base(lib, 1.5));
  const cells = new Inst(box(0.34, 0.06, 0.34), lib.dark, 16);
  for (let i = 0; i < 16; i++) cells.add(-0.6 + (i % 4) * 0.4, 0.2, -0.6 + Math.floor(i / 4) * 0.4);
  g.add(cells.done());
  const target = mk(box(0.3, 0.08, 0.3), lib.amber, -0.2, 0.22, 0.2);
  const marker = mk(box(0.36, 0.1, 0.36), lib.cyanDim, 0, 0.24, 0);
  g.add(target, marker);
  const pts: number[] = [];
  const nodes: THREE.Vector3[][] = [];
  for (let lvl = 0; lvl < 4; lvl++) {
    const count = 1 << lvl;
    nodes.push(Array.from({ length: count }, (_, i) => new THREE.Vector3(((i + 0.5) / count - 0.5) * 1.8, 2.3 - lvl * 0.42, -0.2)));
  }
  for (let lvl = 0; lvl < 3; lvl++) {
    nodes[lvl].forEach((p, i) => {
      for (const c of [nodes[lvl + 1][i * 2], nodes[lvl + 1][i * 2 + 1]]) pts.push(p.x, p.y, p.z, c.x, c.y, c.z);
    });
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(lg, lineMat(COLORS.cyan, 0.9)));
  nodes.flat().forEach((p) => g.add(mk(ball(0.05, 8), lib.cyan, p.x, p.y, p.z)));
  const seal = grp(ringMesh(0.55, 0.025, lib.amber), mk(box(0.1, 0.1, 0.1), lib.amber, 0.55, 0, 0), mk(box(0.1, 0.1, 0.1), lib.amber, -0.55, 0, 0));
  seal.position.set(0, 1.25, -0.2);
  g.add(seal);
  return {
    group: g,
    update: (t) => {
      const k = Math.floor((t * 2.5) % 16);
      marker.position.set(-0.6 + (k % 4) * 0.4, 0.24, -0.6 + Math.floor(k / 4) * 0.4);
      seal.rotation.y = t * 0.8;
      seal.rotation.x = Math.sin(t * 0.5) * 0.3;
    },
  };
};

/** Two twin nodes holding a mesh of peers together with alternating heartbeats. */
const mesh: Builder = (lib, q) => {
  const g = grp(base(lib, 1.5));
  const twinA = grp(mk(ball(0.28, 20), lib.steel), mk(ball(0.12, 12), lib.cyan));
  const twinB = grp(mk(ball(0.28, 20), lib.steel), mk(ball(0.12, 12), lib.amber));
  twinA.position.set(-0.9, 1.2, 0);
  twinB.position.set(0.9, 1.2, 0);
  g.add(twinA, twinB);
  const r = rng(21);
  const peers: THREE.Vector3[] = [];
  const n = scaled(q, 14, 8);
  for (let i = 0; i < n; i++) peers.push(new THREE.Vector3((r() - 0.5) * 2.4, 0.6 + r() * 1.5, (r() - 0.5) * 1.2));
  const all = [twinA.position, twinB.position, ...peers];
  const p: number[] = [];
  const tt: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < all.length; i++) {
    const near = all.map((v, j) => ({ j, d: v.distanceTo(all[i]) })).filter((o) => o.j > i).sort((a, b) => a.d - b.d).slice(0, 2);
    for (const o of near) {
      const s = r();
      p.push(all[i].x, all[i].y, all[i].z, all[o.j].x, all[o.j].y, all[o.j].z);
      tt.push(0, 1);
      seed.push(s, s);
    }
  }
  p.push(twinA.position.x, twinA.position.y, 0, twinB.position.x, twinB.position.y, 0);
  tt.push(0, 1);
  seed.push(0.3, 0.3);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  lg.setAttribute("aT", new THREE.Float32BufferAttribute(tt, 1));
  lg.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  const pm = pulseMaterial(COLORS.cyan, 0.35);
  g.add(new THREE.LineSegments(lg, pm));
  peers.forEach((v) => g.add(mk(ball(0.05, 8), lib.alu, v.x, v.y, v.z)));
  const beatA = ringMesh(0.3, 0.012, fadeMat(COLORS.cyan));
  const beatB = ringMesh(0.3, 0.012, fadeMat(COLORS.amber));
  beatA.position.copy(twinA.position);
  beatB.position.copy(twinB.position);
  beatA.rotation.x = beatB.rotation.x = 0;
  g.add(beatA, beatB);
  return {
    group: g,
    update: (t) => {
      pm.uniforms.uTime.value = t;
      const ka = (t * 0.7) % 1;
      const kb = (t * 0.7 + 0.5) % 1;
      beatA.scale.setScalar(1 + ka * 2.4);
      beatB.scale.setScalar(1 + kb * 2.4);
      (beatA.material as THREE.MeshBasicMaterial).opacity = 1 - ka;
      (beatB.material as THREE.MeshBasicMaterial).opacity = 1 - kb;
    },
  };
};

/** One secret, two unlinkable pseudonyms: a veil hides the source while two desks receive different values. */
const quiet: Builder = (lib) => {
  const g = grp(base(lib, 1.6));
  g.add(mk(cyl(0.14, 0.14, 1.5, 14), lib.steel, 0, 0.9, -0.5));
  g.add(mk(ball(0.2), lib.cyan, 0, 1.75, -0.5));
  const veil = mk(box(2.2, 1.7, 0.02), lib.glass, 0, 1.0, -0.05);
  g.add(veil, mk(box(2.2, 0.04, 0.04), lib.amber, 0, 1.86, -0.05));
  const strips: Inst[] = [];
  const spots = [-0.9, 0.9];
  const names = ["EMPLOYER", "COURT"];
  spots.forEach((x, k) => {
    g.add(mk(box(0.8, 0.5, 0.5), lib.dark, x, 0.37, 0.55));
    const l = labelMesh(names[k], 0.7, lib.fonts, { color: k ? COLORS.amber : COLORS.cyan, aspect: 5, size: 44, family: "mono" });
    l.position.set(x, 0.75, 0.82);
    g.add(l);
    const bits = new Inst(box(0.07, 0.07, 0.04), k ? lib.amber : lib.cyan, 24);
    const rr = rng(40 + k * 17);
    for (let i = 0; i < 24; i++) if (rr() > 0.42) bits.add(x - 0.3 + (i % 8) * 0.085, 1.02 + Math.floor(i / 8) * 0.1, 0.55);
    strips.push(bits);
    g.add(bits.done());
  });
  const person = grp(mk(new THREE.CapsuleGeometry(0.12, 0.32, 4, 10), lib.carbon, 0, 0.5, 0), mk(ball(0.11), lib.carbon, 0, 0.92, 0));
  person.position.set(0, 0.12, -0.9);
  g.add(person);
  return {
    group: g,
    update: (t) => {
      veil.position.y = 1.0 + Math.sin(t * 0.8) * 0.02;
      strips[0].mesh.position.y = Math.sin(t * 1.2) * 0.015;
      strips[1].mesh.position.y = Math.sin(t * 1.2 + 2) * 0.015;
    },
  };
};

/** Milestone gates that open in order, a reviewer panel and a vault. */
const grants: Builder = (lib) => {
  const g = grp(base(lib, 1.7));
  const gates: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.8;
    g.add(mk(box(0.7, 0.2 + i * 0.22, 0.7), lib.dark, x, 0.12 + (0.2 + i * 0.22) / 2, 0));
    const bar = mk(box(0.06, 0.55, 0.6), lib.amber, x + 0.34, 0.4 + (0.2 + i * 0.22), 0);
    gates.push(bar);
    g.add(bar);
  }
  g.add(mk(box(0.7, 0.55, 0.7), lib.steel, 1.2, 1.05, 0), mk(box(0.5, 0.08, 0.5), lib.cyan, 1.2, 1.35, 0));
  const pillars: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    g.add(mk(cyl(0.1, 0.12, 0.7, 10), lib.dark, -1.3 + i * 0.28, 0.47, 0.95));
    const l = mk(ball(0.07, 10), lib.cyanDim, -1.3 + i * 0.28, 0.95, 0.95);
    pillars.push(l);
    g.add(l);
  }
  const hash = mk(box(0.16, 0.16, 0.16), lib.white, 0, 1.9, 0);
  g.add(hash);
  return {
    group: g,
    update: (t) => {
      const phase = (t * 0.35) % 5;
      gates.forEach((b, i) => {
        const open = Math.min(1, Math.max(0, phase - i));
        b.rotation.z = open * (Math.PI / 2.2);
        b.position.y = 0.4 + (0.2 + i * 0.22) + open * 0.1;
      });
      pillars.forEach((p, i) => p.scale.setScalar(phase > i + 1 ? 1.6 : 0.8));
      hash.rotation.y = t;
      hash.position.y = 1.9 + Math.sin(t * 1.3) * 0.06;
    },
  };
};

const generic: Builder = (lib) => {
  const g = grp(base(lib));
  const k = new THREE.LineSegments(new THREE.EdgesGeometry(box(1, 1, 1)), lineMat(COLORS.cyan));
  k.position.y = 1.1;
  g.add(k);
  return { group: g, update: (t) => (k.rotation.y = t * 0.5) };
};

const BUILDERS: Record<ExhibitId, Builder> = { vision, embedded, roads, agents, tug, duel, arena, mesh, quiet, grants, generic };
export const buildExhibit = (id: ExhibitId, lib: Lib, q: Quality): Exhibit => (BUILDERS[id] ?? generic)(lib, q);
export { fitText };
