// Shared helpers for the content scripts: load and validate /content.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const HOMES = ["physical", "autonomous", "trust", "hall"];
export const LENSES = ["physical", "autonomous", "trust", "integrated"];
export const EXHIBITS = ["vision", "embedded", "roads", "agents", "tug", "duel", "arena", "mesh", "quiet", "grants", "generic"];
export const DEPLOY = ["live", "testnet", "prototype", "tool", "source-only", "pending"];
export const STATUS = ["working", "tested", "testnet", "simulated", "unverified", "proposed"];
export const MEDIA = ["screenshot", "diagram", "photo", "video", "test-evidence"];
export const LIMITS = { gallery: 3, perWing: 4 };

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${path.relative(root, file)} is not valid JSON: ${e.message}`);
  }
};

export function loadContent() {
  const dir = path.join(root, "content", "projects");
  const projects = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ file: f, data: readJson(path.join(dir, f)) }));
  return { projects, site: readJson(path.join(root, "content", "site.json")), profile: readJson(path.join(root, "content", "profile.json")) };
}

const isHttps = (u) => typeof u === "string" && /^https:\/\/[^\s]+$/.test(u);

/** Returns a list of error strings (empty when the content is structurally valid). */
export function validate({ projects, site, profile }) {
  const errors = [];
  const err = (m) => errors.push(m);
  const slugs = new Set();
  const orders = new Set();
  const perHome = { physical: 0, autonomous: 0, trust: 0, hall: 0 };
  const names = new Set();
  for (const { file, data: p } of projects) {
    const w = (m) => err(`projects/${file}: ${m}`);
    if (p.slug !== file.replace(/\.json$/, "")) w(`slug "${p.slug}" must match the file name`);
    if (slugs.has(p.slug)) w("duplicate slug");
    slugs.add(p.slug);
    if (names.has(String(p.name).toLowerCase())) w("duplicate project name: there must be one canonical entry per project");
    names.add(String(p.name).toLowerCase());
    if (typeof p.name !== "string" || !p.name) w("name is required");
    if (!Number.isInteger(p.order)) w("order must be an integer");
    else if (orders.has(p.order)) w(`duplicate order ${p.order}`);
    else orders.add(p.order);
    if (!HOMES.includes(p.home)) w(`home must be one of ${HOMES.join(", ")}`);
    else perHome[p.home]++;
    if (!Array.isArray(p.lenses) || p.lenses.length === 0 || p.lenses.some((l) => !LENSES.includes(l))) w(`lenses must be a non-empty list of ${LENSES.join(", ")}`);
    else {
      const own = p.home === "hall" ? "integrated" : p.home;
      if (!p.lenses.includes(own)) w(`lenses must include "${own}" (the lens of its home)`);
    }
    if (!EXHIBITS.includes(p.exhibit)) w(`exhibit must be one of ${EXHIBITS.join(", ")}`);
    if (!p.deployment || !DEPLOY.includes(p.deployment.kind) || typeof p.deployment.label !== "string") w(`deployment needs kind (${DEPLOY.join(", ")}) and a label`);
    if (!Array.isArray(p.technologies)) w("technologies must be a list");
    for (const k of ["repository", "live", "demo"]) {
      const u = p.links?.[k];
      if (u !== null && u !== undefined && !isHttps(u)) w(`links.${k} must be an https URL or null`);
    }
    if (p.testInstructions !== null && !(Array.isArray(p.testInstructions) && p.testInstructions.every((s) => typeof s === "string"))) w("testInstructions must be a list of strings or null");
    const checkAsset = (src, where) => {
      if (typeof src !== "string") return w(`${where} must be a string`);
      if (src.startsWith("/") && !existsSync(path.join(root, "public", src))) w(`${where} points to ${src}, which does not exist under /public`);
      else if (!src.startsWith("/") && !isHttps(src)) w(`${where} must be an https URL or a /public path`);
    };
    if (p.thumbnail) checkAsset(p.thumbnail, "thumbnail");
    (p.media ?? []).forEach((m, i) => {
      if (!MEDIA.includes(m.type)) w(`media[${i}].type must be one of ${MEDIA.join(", ")}`);
      if (typeof m.alt !== "string" || !m.alt) w(`media[${i}].alt is required`);
      checkAsset(m.src, `media[${i}].src`);
    });
    const c = p.caseStudy;
    if (!c) {
      w("caseStudy is required");
      continue;
    }
    const ids = new Set((c.architecture?.nodes ?? []).map((n) => n.id));
    if (ids.size !== (c.architecture?.nodes ?? []).length) w("architecture node ids must be unique");
    for (const e of c.architecture?.edges ?? []) if (!ids.has(e.from) || !ids.has(e.to)) w(`architecture edge ${e.from} -> ${e.to} refers to an unknown node`);
    for (const n of c.architecture?.nodes ?? []) if (!Number.isInteger(n.layer) || n.layer < 0) w(`architecture node ${n.id} needs a non-negative integer layer`);
    for (const cap of c.capabilities ?? []) if (!STATUS.includes(cap.status)) w(`capability "${cap.label}" has an unknown status "${cap.status}"`);
    for (const k of ["implementation", "decisions", "capabilities", "evidence", "limitations", "future"]) if (!Array.isArray(c[k])) w(`caseStudy.${k} must be a list`);
    for (const ev of c.evidence ?? []) if (ev.source && !isHttps(ev.source)) w(`evidence "${ev.label}" source must be an https URL or null`);
    if (!c.limitations?.length && !p.pending && p.deployment.kind !== "pending") w("a project with content must state its limitations (or carry a pending note)");
  }
  for (const h of ["physical", "autonomous", "trust"]) if (perHome[h] > LIMITS.perWing) err(`the ${h} wing has ${perHome[h]} projects; it has room for ${LIMITS.perWing}`);
  if (perHome.hall > LIMITS.gallery) err(`the hall gallery has ${perHome.hall} projects; it has room for ${LIMITS.gallery}`);
  if (!Array.isArray(site.lenses) || site.lenses.map((l) => l.id).join() !== LENSES.join()) err(`site.json lenses must be exactly: ${LENSES.join(", ")}`);
  if (!Array.isArray(site.narrative) || site.narrative.length !== 3) err("site.json narrative needs sense, think and verify");
  if (typeof profile.philosophy !== "string") err("profile.json philosophy is required");
  if (!Array.isArray(profile.capabilities)) err("profile.json capabilities must be a list");
  for (const k of ["github", "linkedin", "email"]) {
    const v = profile.links?.[k];
    if (v !== null && v !== undefined && !(k === "email" ? /^[^\s@]+@[^\s@]+$/.test(v) : isHttps(v))) err(`profile.links.${k} must be ${k === "email" ? "an email address" : "an https URL"} or null`);
  }
  return errors;
}

/** Fields that still hold placeholders for one project. */
export function missing(p) {
  const m = [];
  const c = p.caseStudy;
  if (!p.summary) m.push("summary");
  if (!p.tagline) m.push("tagline");
  if (!p.technologies.length) m.push("technologies");
  if (!c.problem) m.push("problem");
  if (!c.objective) m.push("objective");
  if (!c.architecture.nodes.length) m.push("architecture");
  if (!c.implementation.length) m.push("implementation");
  if (!c.decisions.length) m.push("decisions");
  if (!c.demonstration) m.push("demonstration");
  if (!c.capabilities.length) m.push("capabilities");
  if (!c.evidence.length) m.push("evidence");
  if (!c.limitations.length) m.push("limitations");
  if (!p.media.length) m.push("media");
  if (!p.links.live && !p.testInstructions?.length) m.push("testInstructions");
  return m;
}
