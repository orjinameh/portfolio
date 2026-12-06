#!/usr/bin/env node
/**
 * Camera safety check. Samples the arrival path and the scroll tour (desktop and
 * mobile variants) and verifies that the camera:
 *   - is always inside a free volume of the facility (never inside a wall),
 *   - keeps a clearance margin from every solid (machines, deck, bays, installation),
 *   - never sits closer than a few metres to its own look target,
 *   - turns and travels at a sane rate per screen of scroll.
 * It also checks tour integrity (every project bay has a station, offsets increase).
 *
 *   node scripts/verify-camera.mjs                 run checks
 *   node scripts/verify-camera.mjs --plan out.svg  also write a top-down plan of the facility and camera paths
 *
 * Needs the `typescript` dev dependency (installed by `npm install`) or Node >= 22.13.
 */
import { createRequire } from "node:module";
import * as nodeModule from "node:module";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
let ts = null;
try {
  ts = require("typescript");
} catch {
  ts = null;
}
const strip = typeof nodeModule.stripTypeScriptTypes === "function" ? nodeModule.stripTypeScriptTypes : null;

function transpile(src) {
  if (ts) return ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  if (strip) return strip(src);
  throw new Error("verify-camera needs the 'typescript' package (run npm install) or Node >= 22.13.");
}

async function loadWorld() {
  const tmp = mkdtempSync(path.join(tmpdir(), "ef-world-"));
  for (const f of ["math", "layout", "tour", "intro"]) {
    let code = transpile(readFileSync(path.join(root, "src/world", `${f}.ts`), "utf8"));
    code = code.replace(/from\s+["'](\.\/[\w-]+)["']/g, 'from "$1.mjs"');
    writeFileSync(path.join(tmp, `${f}.mjs`), code);
  }
  const imp = (f) => import(pathToFileURL(path.join(tmp, `${f}.mjs`)).href);
  return { math: await imp("math"), layout: await imp("layout"), tour: await imp("tour"), intro: await imp("intro") };
}

const args = process.argv.slice(2);
const planIdx = args.indexOf("--plan");
const planOut = planIdx >= 0 ? args[planIdx + 1] : null;

const { math, layout, tour: tourMod, intro } = await loadWorld();
const { DEG, sub, len, norm, dot } = math;

// ---- content: which bays exist per environment
const projectsDir = path.join(root, "content", "projects");
const bays = { physical: [], autonomous: [], trust: [] };
const gallery = [];
const projects = readdirSync(projectsDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(projectsDir, f), "utf8")))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
for (const p of projects) {
  if (p.home === "hall") gallery.push(p.slug);
  else if (bays[p.home]) bays[p.home].push(p.slug);
  else throw new Error(`project ${p.slug}: unknown home "${p.home}"`);
}

const failures = [];
const notes = [];
const fail = (m) => failures.push(m);

const solids = layout.buildSolids({ physical: Math.max(1, bays.physical.length), autonomous: Math.max(1, bays.autonomous.length), trust: Math.max(1, bays.trust.length) }, Math.max(1, gallery.length));

function checkPath(label, sampleCount, evalPose, screens, describe = () => "", limits = { turn: 420, speed: 260 }) {
  let worstClear = Infinity;
  let worstClearAt = "";
  let minTarget = Infinity;
  let maxTurn = 0;
  let maxTurnAt = "";
  let maxSpeed = 0;
  let prev = null;
  let outside = 0;
  let firstOutside = "";
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const pose = evalPose(u);
    const free = layout.inFree(pose.pos);
    if (!free) {
      outside++;
      if (!firstOutside) firstOutside = `u=${u.toFixed(4)} pos=[${pose.pos.map((n) => n.toFixed(1)).join(", ")}] zone=${layout.zoneAt(pose.pos)}`;
    }
    for (const s of solids) {
      const c = layout.clearance(pose.pos, s);
      if (c < worstClear) {
        worstClear = c;
        worstClearAt = `${s.name} at u=${u.toFixed(4)} pos=[${pose.pos.map((n) => n.toFixed(1)).join(", ")}]`;
      }
    }
    minTarget = Math.min(minTarget, len(sub(pose.target, pose.pos)));
    const dir = norm(sub(pose.target, pose.pos));
    if (prev) {
      const dScreens = screens / sampleCount;
      const turn = (Math.acos(Math.max(-1, Math.min(1, dot(dir, prev.dir)))) / DEG) / dScreens;
      const speed = len(sub(pose.pos, prev.pos)) / dScreens;
      if (turn > maxTurn) {
        maxTurn = turn;
        maxTurnAt = `u=${u.toFixed(4)} ${describe(u)}`;
      }
      maxSpeed = Math.max(maxSpeed, speed);
    }
    prev = { dir, pos: pose.pos };
  }
  notes.push(`${label}: min solid clearance ${worstClear.toFixed(2)} m (${worstClearAt}); min look distance ${minTarget.toFixed(1)} m; max turn ${maxTurn.toFixed(0)} deg/screen (${maxTurnAt}); max speed ${maxSpeed.toFixed(0)} m/screen`);
  if (outside) fail(`${label}: ${outside} samples outside free space, first ${firstOutside}`);
  if (worstClear < 0.9) fail(`${label}: camera within ${worstClear.toFixed(2)} m of ${worstClearAt}`);
  if (minTarget < 2.5) fail(`${label}: look target closer than 2.5 m (${minTarget.toFixed(2)} m)`);
  if (maxTurn > limits.turn) fail(`${label}: camera turns ${maxTurn.toFixed(0)} deg per screen (limit ${limits.turn})`);
  if (maxSpeed > limits.speed) fail(`${label}: camera travels ${maxSpeed.toFixed(0)} m per screen (limit ${limits.speed})`);
  return { maxTurn, maxSpeed };
}

const paths = [];

// ---- arrival path
{
  const seconds = intro.INTRO_SECONDS;
  checkPath("intro", 3000, (u) => intro.evaluateIntro(u), seconds / 4);
  const end = intro.evaluateIntro(1);
  const start = tourMod.HALL_ARRIVAL;
  const d = len(sub(end.pos, start.pos)) + len(sub(end.target, start.target));
  if (d > 1e-6) fail(`intro does not end on the first tour station (delta ${d.toFixed(4)})`);
  const doorU = intro.introDoorU();
  notes.push(`intro: door plane crossed at ${(doorU * 100).toFixed(0)}% (${(doorU * seconds).toFixed(1)} s of ${seconds} s)`);
  paths.push({ id: "intro", color: "#35d6ff", pts: Array.from({ length: 400 }, (_, i) => intro.evaluateIntro(i / 399).pos) });
}

// ---- guided tour (desktop + mobile)
for (const mobile of [false, true]) {
  const label = mobile ? "tour-mobile" : "tour-desktop";
  const tour = tourMod.buildTour({ bays, gallery, mobile });
  checkPath(label, 12000, (u) => tour.evaluate(u).pose, tour.total, (u) => { const sm = tour.evaluate(u); return `near ${tour.stations[sm.station].id}${sm.moving ? " (moving)" : " (hold)"}`; }, mobile ? { turn: 700, speed: 360 } : { turn: 520, speed: 280 });
  notes.push(`${label}: ${tour.stations.length} stations, ${tour.total.toFixed(1)} screens of scroll`);
  let last = -1;
  for (const s of tour.stations) {
    const o = tour.offsets[s.id];
    if (!(o > last)) fail(`${label}: station offsets not increasing at ${s.id}`);
    last = o;
  }
  const ids = new Set(tour.stations.map((s) => s.id));
  if (ids.size !== tour.stations.length) fail(`${label}: duplicate station ids`);
  for (const env of layout.ENV_IDS) {
    if (!ids.has(`env:${env}`)) fail(`${label}: missing wing station for ${env}`);
    for (const slug of bays[env]) if (!ids.has(`bay:${slug}`)) fail(`${label}: missing bay station for ${slug}`);
  }
  for (const slug of gallery) if (!ids.has(`bay:${slug}`)) fail(`${label}: missing gallery station for ${slug}`);
  for (const id of ["hall", "verify", "profile"]) if (!ids.has(id)) fail(`${label}: missing station ${id}`);
  // the evaluator must land exactly on station poses
  for (const s of tour.stations) {
    const p = tour.evaluate(tour.offsets[s.id]).pose;
    const d = len(sub(p.pos, s.pose.pos));
    if (d > 1e-6) fail(`${label}: evaluate() at ${s.id} is ${d.toFixed(4)} m off its station pose`);
  }
  if (!mobile) {
    paths.push({ id: "tour", color: "#ffa51f", pts: Array.from({ length: 1500 }, (_, i) => tour.evaluate(i / 1499).pose.pos), stations: tour.stations });
  }
}

// ---- layout sanity: wing footprints must not overlap each other or the hall
{
  const rect = (env) => {
    const hw = layout.WING.halfW;
    const corners = [[-hw, 0], [hw, 0], [hw, -layout.WING.depth], [-hw, -layout.WING.depth]].map(([x, z]) => layout.toWorld(env, [x, 0, z]));
    return corners;
  };
  const inPoly = (pt, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, , zi] = poly[i];
      const [xj, , zj] = poly[j];
      if (zi > pt[2] !== zj > pt[2] && pt[0] < ((xj - xi) * (pt[2] - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const rects = layout.ENV_IDS.map(rect);
  for (let a = 0; a < rects.length; a++) {
    for (let b = a + 1; b < rects.length; b++) {
      for (const c of rects[a]) if (inPoly(c, rects[b])) fail(`wing footprints ${layout.ENV_IDS[a]} and ${layout.ENV_IDS[b]} overlap`);
      for (const c of rects[b]) if (inPoly(c, rects[a])) fail(`wing footprints ${layout.ENV_IDS[a]} and ${layout.ENV_IDS[b]} overlap`);
    }
    for (const c of rects[a]) {
      const r = Math.hypot(c[0] - layout.HALL.cx, c[2] - layout.HALL.cz);
      if (r < layout.HALL.r + 1) fail(`wing ${layout.ENV_IDS[a]} room corner intrudes into the hall (r=${r.toFixed(1)})`);
    }
  }
}

// ---- optional plan view
if (planOut) {
  const S = 4;
  const X0 = -100;
  const Z0 = -135;
  const W = 200 * S;
  const H = 245 * S;
  const sx = (x) => ((x - X0) * S).toFixed(1);
  const sz = (z) => ((z - Z0) * S).toFixed(1);
  const poly = (pts, attrs) => `<polygon points="${pts.map((p) => `${sx(p[0])},${sz(p[2])}`).join(" ")}" ${attrs}/>`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="monospace" font-size="11">`;
  svg += `<rect width="${W}" height="${H}" fill="#0b0d10"/>`;
  for (let x = -100; x <= 100; x += 20) svg += `<line x1="${sx(x)}" y1="0" x2="${sx(x)}" y2="${H}" stroke="#1b2026" stroke-width="1"/>`;
  for (let z = -130; z <= 110; z += 20) svg += `<line x1="0" y1="${sz(z)}" x2="${W}" y2="${sz(z)}" stroke="#1b2026" stroke-width="1"/>`;
  const H_ = layout.HALL;
  // facade + entrance
  svg += `<rect x="${sx(-45)}" y="${sz(-10)}" width="${(90 * S).toFixed(0)}" height="${(10 * S).toFixed(0)}" fill="#171b20" stroke="#2c333b"/>`;
  svg += `<rect x="${sx(-5)}" y="${sz(-10)}" width="${(10 * S).toFixed(0)}" height="${(10 * S).toFixed(0)}" fill="#0b0d10" stroke="#35d6ff" stroke-width="1"/>`;
  svg += `<circle cx="${sx(H_.cx)}" cy="${sz(H_.cz)}" r="${H_.r * S}" fill="#13171c" stroke="#59616b" stroke-width="2"/>`;
  for (const env of layout.ENV_IDS) {
    const hw = layout.WING.halfW;
    const corr = [[-layout.WING.corridorHalfW, 0], [layout.WING.corridorHalfW, 0], [layout.WING.corridorHalfW, layout.WING.corridorLen], [-layout.WING.corridorHalfW, layout.WING.corridorLen]].map(([x, z]) => layout.toWorld(env, [x, 0, z]));
    const room = [[-hw, 0], [hw, 0], [hw, -layout.WING.depth], [-hw, -layout.WING.depth]].map(([x, z]) => layout.toWorld(env, [x, 0, z]));
    svg += poly(room, 'fill="#13171c" stroke="#59616b" stroke-width="2"');
    svg += poly(corr, 'fill="#13171c" stroke="#59616b" stroke-width="2"');
    const o = layout.wingOrigin(env);
    svg += `<text x="${sx(o[0])}" y="${sz(o[2]) - 6}" fill="#8d877c" text-anchor="middle">${env}</text>`;
  }
  // deck sector
  const D = layout.DECK;
  const arc = (r, a) => `${sx(H_.cx + r * Math.sin(a))},${sz(H_.cz + r * Math.cos(a))}`;
  svg += `<path d="M ${arc(D.rIn, -D.azHalf)} A ${D.rIn * S} ${D.rIn * S} 0 0 0 ${arc(D.rIn, D.azHalf)} L ${arc(D.rOut, D.azHalf)} A ${D.rOut * S} ${D.rOut * S} 0 0 1 ${arc(D.rOut, -D.azHalf)} Z" fill="#242a31" stroke="#8d877c" opacity="0.9"/>`;
  for (const s of solids) {
    if (s.kind === "cyl") svg += `<circle cx="${sx(s.x)}" cy="${sz(s.z)}" r="${(s.r * S).toFixed(1)}" fill="#3a2a10" stroke="#ffa51f" stroke-width="1" opacity="0.8"/>`;
    else if (s.kind === "box") {
      const c = [[-s.hx, -s.hz], [s.hx, -s.hz], [s.hx, s.hz], [-s.hx, s.hz]].map(([x, z]) => {
        const r = math.rotY([x, 0, z], s.yaw);
        return [s.cx + r[0], 0, s.cz + r[2]];
      });
      svg += poly(c, 'fill="#3a2a10" stroke="#ffa51f" stroke-width="1" opacity="0.8"');
    }
  }
  for (const p of paths) {
    svg += `<polyline fill="none" stroke="${p.color}" stroke-width="2" points="${p.pts.map((q) => `${sx(q[0])},${sz(q[2])}`).join(" ")}"/>`;
    if (p.stations) {
      for (const st of p.stations) {
        const q = st.pose.pos;
        const t = st.pose.target;
        const d = norm([t[0] - q[0], 0, t[2] - q[2]]);
        svg += `<circle cx="${sx(q[0])}" cy="${sz(q[2])}" r="4" fill="#ffa51f"/><line x1="${sx(q[0])}" y1="${sz(q[2])}" x2="${sx(q[0] + d[0] * 6)}" y2="${sz(q[2] + d[2] * 6)}" stroke="#fff" stroke-width="1.5"/>`;
        svg += `<text x="${(Number(sx(q[0])) + 6).toFixed(1)}" y="${(Number(sz(q[2])) - 5).toFixed(1)}" fill="#f1ebe0">${st.id.replace("bay:", "")}</text>`;
      }
    }
  }
  svg += `</svg>`;
  writeFileSync(planOut, svg);
  notes.push(`plan written to ${planOut}`);
}

for (const n of notes) console.log("  " + n);
if (failures.length) {
  console.error(`\nverify-camera: ${failures.length} problem(s)`);
  for (const f of failures) console.error("  x " + f);
  process.exit(1);
}
console.log("\nverify-camera: OK");
