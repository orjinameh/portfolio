# The Engineering Frontier

An explorable 3D engineering facility used as the portfolio of Orjinameh, a mechatronics engineering graduate who builds across hardware, AI and decentralized infrastructure. Visitors arrive outside the facility, enter through mechanical doors, meet the central **Meridian Engine** (SENSE, THINK, VERIFY), and walk into three wings and a gallery where every project is a physical installation with one canonical case study.

Everything in the 3D world is generated in the browser from code: no stock models, no baked textures, no images standing in for geometry.

## Quick start

Requires Node.js 18.18 or newer (20 recommended, see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (runs the content check first)
npm start          # serve the production build
```

| Script | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` over the whole project |
| `npm run verify` | Static checks: imports resolve, assets exist, internal links are real routes, content is valid |
| `npm run verify:camera` | Samples the arrival path and the scroll tour (desktop and mobile) and proves the camera never leaves free space, never comes within 0.9 m of a solid, and turns at a sane rate. `-- --plan out.svg` also writes a top-down plan |
| `npm run content:audit` | Lists every placeholder still in `/content` (`-- --strict` fails if any remain) |
| `npm run assets` | Regenerates the favicon and `docs/facility-plan.svg` |

`npm run build` runs `scripts/verify-content.mjs` first and stops on structurally invalid content. It does not stop on placeholders.

## Deploy to Vercel

1. Push this folder to a Git repository and import it in Vercel. The framework (Next.js), build and install commands are detected from `vercel.json`.
2. No environment variable is required. Optionally set `NEXT_PUBLIC_SITE_URL` to your production URL for the sitemap and metadata (`.env.example`).
3. Deploy. Fonts are bundled, so the build needs no network access beyond installing packages.

Commit the `package-lock.json` that your first `npm install` creates. It was not generated here (see "What was and was not verified").

## How it works

**Arrival.** A timed 17-second dolly from the approach road: lights ramp up, door bolts retract, the doors slide open, the camera travels through the corridor into the hall. *Skip intro* is always visible; returning visitors skip it automatically (`localStorage`), and *Replay arrival* is in the menu.

**Guided journey (scroll).** The page is a tall scroll proxy driven by GSAP ScrollTrigger. Scroll maps to a camera pose along an authored route with a deliberate rest at every station: hall, the SENSE/THINK/VERIFY orbit, each wing, each project installation, the Integrated Experiences gallery and the observation centre.

**Direct interaction.** Click or tap a doorway, an installation, a dock button, a progress tick or an item in the menu to go straight there. Near destinations glide; far ones cut through a mechanical shutter so nobody has to pass through every room. Selecting an installation pushes the camera in and opens its panel; *Explore project* dives into the screen and loads the case study. Pointer parallax gives a little free look on desktop.

**Navigation that cannot get you lost.** The top bar always names your location, the dock always lists the destinations, the menu holds the project directory and lens browser, *Central hall* is one click away, and *Conventional view* (`/directory`) is a plain, accessible page with everything.

**Four browsing lenses.** Physical Intelligence, Autonomous Intelligence, Trust Infrastructure and Integrated Experiences. A project can sit under several lenses (`lenses` in its JSON) but has exactly one canonical installation and one case study. Picking a lens in the menu filters the directory and makes the matching installations glow in the world. The first three lenses are wings; Integrated Experiences is a gallery set into the wall of the central hall, so the established three-wing walkthrough is unchanged.

**Mobile.** A dedicated profile: lower pixel ratio, no bloom, roughly 45% of the instance counts, a shorter tour with shorter holds, a bottom-sheet panel and a bottom dock.

**Reduced motion.** With `prefers-reduced-motion` (or *Motion: reduced* in the menu) there is no intro, no scroll-driven camera and no continuous animation. The renderer draws on demand, machinery is frozen at one pose, movement between places is an instant cut, and navigation uses the dock, rail and menu. If WebGL is unavailable or the context fails, the conventional view is offered.

**Performance.** The wings are code-split and built one by one when the browser is idle; zones the camera is not in are hidden and not updated; the light count is constant (lights move with the camera) to avoid shader recompiles; adaptive quality drops bloom and then resolution if frames stay slow. Add `?exposure=1.3` to the URL to adjust scene brightness.

## Project layout

```
content/            structured content: site.json, profile.json, projects/*.json (edit these)
public/             favicon and any project media you add under public/projects/<slug>/
scripts/            content validation, audit, camera verification, static checks, asset generation
src/app/            routes: / (facility), /directory, /projects/[slug], sitemap, robots, bundled fonts
src/components/     shutter transition, placeholders, architecture diagram, media, section nav
src/experience/     DOM controller, HUD, panels, store, captions
src/world/          pure layout, camera tour and arrival path (no three.js) plus runtime state
src/world/gfx/      three.js builders: kit, shaders, exterior, hall, installation, wings, exhibits, terminals, lighting
src/world/WorldCanvas.tsx   the React Three Fiber scene (loaded with next/dynamic, client only)
docs/               ASSETS.md, CONTENT.md, facility-plan.svg
```

Drei was not needed: labels are canvas textures, the environment map is baked with PMREM from a procedural studio scene, and picking uses a plain raycaster.

## Content

All project text, links and media live in `content/projects/*.json`. Read `docs/CONTENT.md` for the schema, the status labels and how to add screenshots. Facts on those pages were taken from each project's repository and hosted site and are limited to what they say: testnet-only work is labelled testnet, unchecked claims are labelled not yet verified, and missing material is shown as a marked **Pending** block, never invented.

Current state, from `npm run content:audit`:

- **Stuntman, QuietCheck**: complete.
- **Perp Tug of War, QoreArena, DreamDuel, Wildroads, Milestone Grants**: complete except for screenshots (the repositories do not expose files this build could bundle).
- **Proof of Rep, Twin Signal**: the repository pages could not be read while this was built. Names, lens placement and the links you supplied are in; features, architecture and limitations are pending.
- **MediWatch**: no repository URL or source material was available, and none was guessed. It is a clearly marked placeholder.
- **Profile**: LinkedIn, contact email and institution are pending.

The Live and Demo links are exactly the ones supplied. Some READMEs and repository About fields also name hosted apps or demo videos you did not list (Perp Tug of War, DreamDuel, QoreArena); these appear only as source links, not as Live demo buttons.

## What was and was not verified

Run in the build environment (which had **no network access**, so `npm install` and `next build` could not run):

- `verify-camera`: passes. Arrival path and both tour variants stay inside free space, keep at least 0.9 m from every solid, never look at something closer than 2.5 m, and stay within the turn and speed limits.
- `verify`, `verify-content`: pass.
- A strict TypeScript check of all project code with the third-party type packages replaced by loose stubs: passes. This proves the project's own code is internally consistent; it does **not** prove correct use of the three.js, React Three Fiber, GSAP or Framer Motion APIs.
- All six custom GLSL shaders compile and link in headless Chromium WebGL2.
- A smoke test ran every 3D builder (exterior, hall, installation, three wings, ten exhibits, terminals), the zone-based visibility logic, 240 frames of every machine update across all zones, and disposal, against a behavioural mock of three.js on low, medium and high tiers and in reduced mode. It catches logic errors (undefined reads, bad instance indices, non-finite transforms), not misuse of the real three.js API.
- The HUD, panels, directory and case-study pages were rendered in headless Chromium at desktop and phone widths and inspected.

The harnesses used for the last three checks (type stubs, shader compile page, three.js mock, render preview) lived outside this folder and are not shipped.

**Not run:** `npm install`, `next build`, `next dev`, the 3D scene itself, any real GPU. The scene has never been looked at; lighting, exposure, composition and performance are unverified. Expect to spend a session tuning light intensities (`src/world/gfx/lighting.ts`) and exposure after the first run. If `npm run build` reports a type error, it is most likely a three.js typing detail the stubs could not catch.

## Known limitations

- No lockfile (see above). Pinned: `three` 0.169.0 with `@types/three` 0.169.0, React 18.3.1, Next 14.2, React Three Fiber 8.
- Next 14.2 is the chosen stable line for React 18 and R3F 8. Run `npm audit` and move to a newer patched Next release when you are ready.
- Case-study images for Stuntman and QuietCheck are hotlinked from their own hosted sites or repository; they fall back to a link if unavailable.
- No audio. Ambience is visual (haze, drifting dust, light behaviour).
- Exhibits are abstract mechanical models of what each project does. They play back no project data and no telemetry.
- Fonts (Anton, Fira Sans, Anonymous Pro) are SIL Open Font License, subset to Latin; licences are in `src/app/fonts/licenses`.
