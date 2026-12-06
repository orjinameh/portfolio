/** Project display terminal: pad, pedestal, screen (canvas texture), hover ring, exhibit and an invisible hit proxy. */
import * as THREE from "three";
import type { ExhibitId } from "@/lib/types";
import { COLORS, canvasTexture, fitText, grp, hdr, mk } from "./kit";
import type { FrameCtx, Lib, Quality } from "./kit";
import { buildExhibit } from "./exhibits";

export interface TerminalSpec {
  slug: string;
  name: string;
  tagline: string | null;
  place: string;
  deployment: string;
  pending: boolean;
  exhibit: ExhibitId;
  lenses: string[];
}
export interface Terminal {
  root: THREE.Group;
  proxy: THREE.Mesh;
  update: (c: FrameCtx) => void;
}

const wrap = (g: CanvasRenderingContext2D, text: string, maxW: number): string[] => {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
};

export function buildTerminal(lib: Lib, q: Quality, spec: TerminalSpec): Terminal {
  const root = new THREE.Group();
  const { fonts } = lib;
  root.add(mk(new THREE.BoxGeometry(5.8, 0.22, 4.8), lib.dark, 0, 0.11, 0));
  const ringMat = new THREE.MeshBasicMaterial({ color: hdr(COLORS.amber, 0.5) });
  for (const [w, d, x, z] of [[5.8, 0.1, 0, 2.35], [5.8, 0.1, 0, -2.35], [0.1, 4.8, 2.85, 0], [0.1, 4.8, -2.85, 0]] as const) {
    root.add(mk(new THREE.BoxGeometry(w, 0.06, d), ringMat, x, 0.24, z));
  }

  // pedestal and screen
  const stand = grp(mk(new THREE.BoxGeometry(1.5, 0.95, 0.8), lib.steel, 0, 0.7, 0), mk(new THREE.BoxGeometry(0.5, 0.5, 0.4), lib.dark, 0, 1.4, -0.05));
  const W = 1024;
  const H = 576;
  const tex = canvasTexture(W, H, (g) => {
    g.fillStyle = "#0b0d10";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(255,165,31,0.55)";
    g.lineWidth = 3;
    g.strokeRect(14, 14, W - 28, H - 28);
    g.strokeStyle = "rgba(53,214,255,0.12)";
    g.lineWidth = 1;
    for (let x = 60; x < W; x += 60) {
      g.beginPath();
      g.moveTo(x, 18);
      g.lineTo(x, H - 18);
      g.stroke();
    }
    g.textBaseline = "alphabetic";
    g.fillStyle = COLORS.amber;
    fitText(g, spec.place.toUpperCase(), 48, 70, W - 96, 30, fonts.mono, "400");
    g.fillStyle = COLORS.warm;
    fitText(g, spec.name, 48, 190, W - 96, 132, fonts.display, "400");
    g.fillStyle = "#b9b2a5";
    g.font = `400 36px ${fonts.sans}`;
    const lines = wrap(g, spec.tagline ?? "Description pending.", W - 96).slice(0, 3);
    lines.forEach((l, i) => g.fillText(l, 48, 262 + i * 46));
    g.fillStyle = COLORS.cyan;
    fitText(g, spec.deployment, 48, H - 48, W - 96, 28, fonts.mono, "400");
    if (spec.pending) {
      g.fillStyle = COLORS.amber;
      g.fillRect(W - 372, H - 92, 324, 44);
      g.fillStyle = "#0b0d10";
      fitText(g, "CONTENT PENDING", W - 360, H - 60, 300, 26, fonts.mono, "700");
    }
  });
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xffffff });
  const screen = mk(new THREE.PlaneGeometry(2.7, 1.52), screenMat, 0, 1.95, 0.42);
  screen.rotation.x = -0.14;
  const bezel = mk(new THREE.BoxGeometry(2.9, 1.72, 0.1), lib.dark, 0, 1.95, 0.35);
  bezel.rotation.x = -0.14;
  stand.add(bezel, screen);
  stand.position.set(-1.1, 0.22, 0.7);
  root.add(stand);

  // exhibit
  const ex = buildExhibit(spec.exhibit, lib, q);
  ex.group.position.set(1.45, 0.22, -0.2);
  root.add(ex.group);

  const proxy = mk(new THREE.BoxGeometry(5.8, 4, 4.8), new THREE.MeshBasicMaterial({ visible: false }), 0, 2, 0);
  proxy.visible = false;
  root.add(proxy);

  const baseRing = new THREE.Color(COLORS.amber);
  let glow = 0;
  return {
    root,
    proxy,
    update: ({ t, dt, rt }) => {
      const hov = rt.hover === spec.slug ? 1 : 0;
      const sel = rt.selected === spec.slug ? 1 : 0;
      const lens = rt.lens && spec.lenses.includes(rt.lens) ? 0.7 : 0;
      const target = Math.max(hov * 0.85, sel, lens);
      glow += (target - glow) * Math.min(1, dt * 6);
      ringMat.color.copy(baseRing).multiplyScalar(0.45 + 3.0 * glow + 0.25 * Math.sin(t * 2));
      screenMat.color.setScalar(0.8 + 0.6 * glow);
      ex.update(t);
    },
  };
}
