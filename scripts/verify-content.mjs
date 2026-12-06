#!/usr/bin/env node
// Runs automatically before `npm run build`. Fails the build on structurally invalid content (not on placeholders).
import { loadContent, validate } from "./_content.mjs";

try {
  const content = loadContent();
  const errors = validate(content);
  if (content.projects.length !== 10) console.warn(`verify-content: note, ${content.projects.length} projects found (the confirmed lineup has 10).`);
  if (errors.length) {
    console.error("verify-content: the content in /content is invalid:\n  - " + errors.join("\n  - "));
    process.exit(1);
  }
  console.log(`verify-content: ${content.projects.length} projects, content structure OK`);
} catch (e) {
  console.error("verify-content: " + e.message);
  process.exit(1);
}
