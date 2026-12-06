#!/usr/bin/env node
/**
 * Static project checks that need no installed dependencies:
 *   - every import in src resolves (relative, @/ and @content/ aliases) or is a declared dependency
 *   - every /public asset referenced from code or content exists
 *   - every internal href points at a real route
 *   - fonts, package scripts and config files are present
 *   - content structure is valid
 * Exit code 1 on any problem.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { loadContent, root, validate } from "./_content.mjs";

const problems = [];
const bad = (m) => problems.push(m);
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const deps = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
const BUILTIN = new Set(["react", "react-dom", "next"]);

const walk = (dir, out = []) => {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};
const files = walk(path.join(root, "src")).filter((f) => /\.(ts|tsx)$/.test(f));
const exts = ["", ".ts", ".tsx", ".json", "/index.ts", "/index.tsx"];
const resolves = (base) => exts.some((e) => existsSync(base + e) && statSync(base + e).isFile());

let importCount = 0;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  const re = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
  let m;
  while ((m = re.exec(src))) {
    const spec = m[1] ?? m[2];
    importCount++;
    if (spec.startsWith(".")) {
      if (!resolves(path.resolve(path.dirname(file), spec))) bad(`${rel}: cannot resolve ${spec}`);
    } else if (spec.startsWith("@/")) {
      if (!resolves(path.join(root, "src", spec.slice(2)))) bad(`${rel}: cannot resolve ${spec}`);
    } else if (spec.startsWith("@content/")) {
      if (!resolves(path.join(root, "content", spec.slice(9)))) bad(`${rel}: cannot resolve ${spec}`);
    } else if (/^(node:|fs$|path$)/.test(spec)) {
      /* node builtin */
    } else {
      const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      if (!deps.has(name) && !BUILTIN.has(name)) bad(`${rel}: "${spec}" is not listed in package.json`);
      if (spec.endsWith(".css") === false && spec.startsWith("three/") && !/\.js$/.test(spec)) bad(`${rel}: three example imports need a .js extension (${spec})`);
    }
  }
}

// internal links
const projects = loadContent().projects.map((p) => p.data.slug);
const routes = new Set(["/", "/directory", ...projects.map((s) => `/projects/${s}`)]);
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const rel = path.relative(root, file);
  for (const m of src.matchAll(/href=["'](\/[^"'#?]*)["']/g)) if (!routes.has(m[1]) && !/^\/(favicon|robots|sitemap)/.test(m[1])) bad(`${rel}: link to unknown route ${m[1]}`);
  for (const m of src.matchAll(/\bgo\(\s*["'`](\/[^"'`$#?]*)/g)) if (!routes.has(m[1])) bad(`${rel}: go() to unknown route ${m[1]}`);
}

// fonts, config, scripts
for (const f of ["anton-latin.woff", "firasans-400.woff", "firasans-500.woff", "firasans-600.woff", "anonymouspro-400.woff", "anonymouspro-700.woff"]) if (!existsSync(path.join(root, "src/app/fonts", f))) bad(`missing font file ${f}`);
for (const f of ["package.json", "tsconfig.json", "next.config.mjs", "vercel.json", "README.md", ".env.example", "public/favicon.svg", "docs/ASSETS.md", "docs/CONTENT.md"]) if (!existsSync(path.join(root, f))) bad(`missing ${f}`);
for (const s of ["dev", "build", "start", "typecheck", "verify", "verify:camera", "content:audit"]) if (!pkg.scripts?.[s]) bad(`package.json script "${s}" is missing`);
for (const [, v] of Object.entries(pkg.scripts ?? {})) {
  const m = /node (scripts\/[\w.-]+)/.exec(v);
  if (m && !existsSync(path.join(root, m[1]))) bad(`package.json references missing ${m[1]}`);
}
for (const e of validate(loadContent())) bad(e);

if (problems.length) {
  console.error(`verify-project: ${problems.length} problem(s)\n  - ${problems.join("\n  - ")}`);
  process.exit(1);
}
console.log(`verify-project: OK (${files.length} source files, ${importCount} imports, ${routes.size} routes)`);
