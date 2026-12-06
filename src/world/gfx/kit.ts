/** Shared three.js kit: quality tiers, materials, procedural textures, environment map and small helpers. */
import * as THREE from "three";
import type { ZoneId } from "../layout";
import type { Runtime } from "../runtime";

import type { Quality } from "../quality";
export type { Quality, Tier } from "../quality";
export { TIER_SETTINGS, detectQuality, qualityFor, scaled } from "../quality";

export const COLORS = { amber: "#ffa51f", cyan: "#35d6ff", warm: "#f3ece0", graphite: "#0b0d10" } as const;

export interface FrameCtx {
  t: number;
  dt: number;
  cam: THREE.Camera;
  q: Quality;
  rt: Runtime;
  zone: ZoneId;
}
export interface Machine {
  zone: ZoneId | "all";
  update: (c: FrameCtx) => void;
}
export interface HitTarget {
  id: string;
  kind: "gate" | "terminal";
  proxy: THREE.Object3D;
  label: string;
  enabled: () => boolean;
  select: () => void;
}
export interface Built {
  root: THREE.Group;
  machines: Machine[];
  hits: HitTarget[];
  dispose: () => void;
}

/* ---------- small helpers ---------- */
export const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
export const grp = (...kids: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  for (const k of kids) g.add(k);
  return g;
};
export const hdr = (hex: string, k: number): THREE.Color => new THREE.Color(hex).multiplyScalar(k);

/** Instanced mesh builder. */
export class Inst {
  mesh: THREE.InstancedMesh;
  private d = new THREE.Object3D();
  private i = 0;
  private cap: number;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, count: number) {
    this.cap = Math.max(1, count);
    this.mesh = new THREE.InstancedMesh(geo, mat, this.cap);
    this.mesh.frustumCulled = false;
  }
  add(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): number {
    if (this.i >= this.cap) return this.cap - 1;
    const d = this.d;
    d.position.set(x, y, z);
    d.rotation.set(rx, ry, rz);
    d.scale.set(sx, sy, sz);
    d.updateMatrix();
    this.mesh.setMatrixAt(this.i, d.matrix);
    return this.i++;
  }
  done(): THREE.InstancedMesh {
    this.mesh.count = Math.max(1, this.i);
    this.mesh.instanceMatrix.needsUpdate = true;
    return this.mesh;
  }
}

/** Deterministic pseudo-random generator so rebuilds look identical. */
export const rng = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, aniso = 4): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export interface Fonts {
  display: string;
  sans: string;
  mono: string;
}
const cssVar = (name: string, fallback: string): string => {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};
export const readFonts = (): Fonts => ({
  display: cssVar("--f-display", "Impact, 'Arial Narrow', sans-serif"),
  sans: cssVar("--f-sans", "system-ui, sans-serif"),
  mono: cssVar("--f-mono", "ui-monospace, monospace"),
});

/** Draw text shrunk to fit `maxW`. */
export function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, family: string, weight = "400"): void {
  let s = size;
  g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && s > 8) {
    s -= 2;
    g.font = `${weight} ${s}px ${family}`;
  }
  g.fillText(text, x, y);
}

export interface Lib {
  q: Quality;
  fonts: Fonts;
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  alu: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  amber: THREE.MeshBasicMaterial;
  amberDim: THREE.MeshBasicMaterial;
  cyan: THREE.MeshBasicMaterial;
  cyanDim: THREE.MeshBasicMaterial;
  white: THREE.MeshBasicMaterial;
  env: THREE.Texture;
  dispose: () => void;
}

export function createLib(gl: THREE.WebGLRenderer, q: Quality): Lib {
  const fonts = readFonts();
  const tex: THREE.Texture[] = [];
  const size = q.tier === "low" ? 128 : 256;

  const brushed = canvasTexture(size, size, (g, w, h) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < w * 2; i++) {
      const v = 90 + Math.floor(r() * 100);
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(Math.floor(r() * w), 0, 1, h);
    }
  });
  brushed.colorSpace = THREE.NoColorSpace;
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
  tex.push(brushed);

  const twill = canvasTexture(size, size, (g, w, h) => {
    g.fillStyle = "#101215";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#23272d";
    g.lineWidth = 3;
    for (let i = -h; i < w; i += 8) {
      g.beginPath();
      g.moveTo(i, h);
      g.lineTo(i + h, 0);
      g.stroke();
    }
  });
  twill.wrapS = twill.wrapT = THREE.RepeatWrapping;
  twill.repeat.set(3, 3);
  tex.push(twill);

  const stripes = canvasTexture(size, size, (g, w, h) => {
    g.fillStyle = "#14110a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d98a12";
    for (let i = -h; i < w; i += 32) {
      g.beginPath();
      g.moveTo(i, h);
      g.lineTo(i + 16, h);
      g.lineTo(i + 16 + h, 0);
      g.lineTo(i + h, 0);
      g.fill();
    }
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  tex.push(stripes);

  // Environment map: a dark studio with amber and cyan strip lights, baked once with PMREM.
  const envScene = new THREE.Scene();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const addBox = (w: number, h: number, d: number, color: string | number, k: number, x: number, y: number, z: number, back = false) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: back ? THREE.BackSide : THREE.FrontSide });
    geos.push(geo);
    mats.push(mat);
    envScene.add(mk(geo, mat, x, y, z));
  };
  addBox(80, 40, 80, 0x08090b, 1, 0, 10, 0, true);
  for (let i = -2; i <= 2; i++) addBox(2.2, 0.4, 50, COLORS.amber, 7, i * 10, 17, 0);
  addBox(0.6, 12, 40, COLORS.cyan, 5, -30, 6, 0);
  addBox(0.6, 12, 40, COLORS.cyan, 5, 30, 6, 0);
  addBox(18, 9, 0.6, COLORS.warm, 6, 0, 9, -34);
  addBox(10, 0.5, 30, COLORS.warm, 2.4, 0, -6, 6);
  const pmrem = new THREE.PMREMGenerator(gl);
  const envRT = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());

  const std = (color: number, metalness: number, roughness: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1, ...extra });

  const steel = std(0x8a9099, 0.9, 0.4, { roughnessMap: brushed, envMapIntensity: 1.15 });
  const dark = std(0x23272d, 0.85, 0.5, { roughnessMap: brushed });
  const alu = std(0xb4bac2, 1, 0.3, { roughnessMap: brushed });
  const carbon = std(0x14161a, 0.5, 0.42, { map: twill });
  const floor = std(0x17191d, 0.6, 0.3, { envMapIntensity: 0.9 });
  const concrete = std(0x1c1f23, 0.12, 0.85);
  const rubber = std(0x0e0f11, 0, 0.9);
  const hazard = std(0xffffff, 0.2, 0.6, { map: stripes });
  const glass = std(0x9ad8ff, 0.1, 0.05, { transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.6 });
  const basic = (hex: string, k: number) => new THREE.MeshBasicMaterial({ color: hdr(hex, k) });
  const amber = basic(COLORS.amber, 2.2);
  const amberDim = basic(COLORS.amber, 0.85);
  const cyan = basic(COLORS.cyan, 2.0);
  const cyanDim = basic(COLORS.cyan, 0.8);
  const white = basic(COLORS.warm, 2.4);

  const all: THREE.Material[] = [steel, dark, alu, carbon, floor, concrete, rubber, hazard, glass, amber, amberDim, cyan, cyanDim, white];
  all.forEach((m) => (m.userData.shared = true));
  tex.forEach((t) => (t.userData.shared = true));

  return {
    q,
    fonts,
    steel,
    dark,
    alu,
    carbon,
    floor,
    concrete,
    rubber,
    hazard,
    glass,
    amber,
    amberDim,
    cyan,
    cyanDim,
    white,
    env: envRT.texture,
    dispose: () => {
      all.forEach((m) => m.dispose());
      tex.forEach((t) => t.dispose());
      envRT.dispose();
    },
  };
}

/** Dispose geometries, materials and textures under a root, skipping anything flagged shared. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    const list = mat ? (Array.isArray(mat) ? mat : [mat]) : [];
    for (const x of list) {
      if (x.userData.shared) continue;
      const mm = x as THREE.MeshBasicMaterial;
      if (mm.map && !mm.map.userData.shared) mm.map.dispose();
      x.dispose();
    }
  });
}

/** A planar text label drawn to a canvas texture. */
export function labelMesh(text: string, width: number, fonts: Fonts, opts: { color?: string; size?: number; family?: "display" | "sans" | "mono"; aspect?: number; bg?: string; weight?: string } = {}): THREE.Mesh {
  const aspect = opts.aspect ?? 4;
  const w = 512;
  const h = Math.round(w / aspect);
  const family = fonts[opts.family ?? "display"];
  const tex = canvasTexture(w, h, (g) => {
    if (opts.bg) {
      g.fillStyle = opts.bg;
      g.fillRect(0, 0, w, h);
    }
    g.fillStyle = opts.color ?? COLORS.warm;
    g.textBaseline = "middle";
    g.textAlign = "center";
    fitText(g, text, w / 2, h / 2 + 2, w - 24, opts.size ?? Math.round(h * 0.6), family, opts.weight ?? "400");
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width / aspect), mat);
}
