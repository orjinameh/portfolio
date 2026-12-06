#!/usr/bin/env node
// Regenerates the generated static assets: the favicon and the facility plan diagram.
// Everything else (3D geometry, textures, shaders) is generated in the browser at runtime.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AMBER = "#ffa51f";
const CYAN = "#35d6ff";
const WARM = "#f3ece0";
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="6" fill="#0b0d10"/>
  <circle cx="16" cy="16" r="12" fill="none" stroke="${WARM}" stroke-width="1.6"/>
  <circle cx="16" cy="16" r="7.5" fill="none" stroke="${AMBER}" stroke-width="1.6" stroke-dasharray="3 2.2"/>
  <circle cx="16" cy="16" r="2.8" fill="${CYAN}"/>
</svg>
`;
mkdirSync(path.join(root, "public"), { recursive: true });
writeFileSync(path.join(root, "public", "favicon.svg"), favicon);
console.log("wrote public/favicon.svg");
mkdirSync(path.join(root, "docs"), { recursive: true });
const r = spawnSync(process.execPath, [path.join(root, "scripts", "verify-camera.mjs"), "--plan", path.join(root, "docs", "facility-plan.svg")], { stdio: "inherit" });
process.exit(r.status ?? 0);
