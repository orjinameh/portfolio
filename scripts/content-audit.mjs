#!/usr/bin/env node
// Lists every placeholder still in /content so nothing ships half-filled by accident.
//   npm run content:audit            report
//   npm run content:audit -- --strict   exit 1 if any placeholder remains (use before launch)
import { loadContent, missing } from "./_content.mjs";

const strict = process.argv.includes("--strict");
const { projects, profile } = loadContent();
let total = 0;
console.log("Content audit\n");
for (const { data: p } of projects.sort((a, b) => a.data.order - b.data.order)) {
  const m = missing(p.slug ? p : p);
  total += m.length;
  const remote = p.media.filter((x) => x.src.startsWith("https://")).length;
  console.log(`${p.name.padEnd(18)} ${m.length === 0 ? "complete" : `${m.length} placeholder(s): ${m.join(", ")}`}`);
  if (p.pending) console.log(`${"".padEnd(18)} note: ${p.pending}`);
  if (remote) console.log(`${"".padEnd(18)} ${remote} hosted image(s) are loaded from another site, not bundled`);
}
const pm = [];
if (!profile.name) pm.push("name");
if (!profile.links.linkedin) pm.push("links.linkedin");
if (!profile.links.email) pm.push("links.email");
if (!profile.background.institution) pm.push("background.institution");
total += pm.length;
console.log(`\nprofile            ${pm.length === 0 ? "complete" : `${pm.length} placeholder(s): ${pm.join(", ")}`}`);
console.log(`\n${total} placeholder(s) in total. Placeholders are shown on the site as clearly marked "Pending" blocks.`);
if (strict && total > 0) process.exit(1);
