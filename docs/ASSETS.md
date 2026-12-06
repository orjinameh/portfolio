# Asset documentation

**No stock 3D assets, no images used as geometry, no Blender dependency.** Every model, texture and shader is generated at runtime from the code listed below. The only static assets are the favicon, the bundled fonts and optional project media you add.

## Procedural geometry (`src/world/gfx`)

| Asset | File | Technique |
| --- | --- | --- |
| Facility arrival: sky, ridged terrain, plaza, approach road with light pucks, facade, sign, beacons | `exterior.ts` | Displaced plane, instanced meshes, canvas-texture signage, gradient and star shader |
| Mechanical entrance doors | `exterior.ts` | Two sliding leaves, four locking bolts per leaf, status lamps, rams; driven by `unlock` and `open` values from the arrival timeline |
| Entrance corridor | `exterior.ts` | Box shell, instanced ribs, emissive strips |
| Central hall shell, floor, ceiling, gate frames | `hall.ts` | Cylinder arcs between openings, instanced ribs and beams, ring inlays, grid shader |
| Observation deck, rail, consoles | `hall.ts` | Extruded annular sector, open-cylinder glass rail |
| Integrated Experiences gallery | `hall.ts`, `terminal.ts` | Wall alcoves with terminals |
| **Meridian Engine** (SENSE gimbal rings and scan fan, THINK neural lattice, VERIFY ratcheting vault) | `installation.ts` | Tori with instanced tick marks and sensor heads; Fibonacci-shell lattice with a pulse shader; extruded notched plates animated as a ratchet with locking pins |
| Wings: corridor, door leaves, room shell | `wings.ts` | Box shells, instanced columns, trusses, strips |
| Physical wing machinery: robot arm, lidar tower, encoder bench, gear wall, sensor wall, PCB wall, gantry | `wings.ts` | Jointed groups driven by sine curves, extruded gear profiles with correct tooth ratios, canvas-drawn traces |
| Autonomous wing: neural layers, vision gantry with point cloud, agent table, racks | `wings.ts` | Instanced nodes with per-frame activation, pulse-shader links, torus-knot point cloud, orbiting agents |
| Trust wing: hash chain, Merkle tree, network globe with bridged chains, tumbler lock | `wings.ts` | Instanced blocks, level-wise tree with climbing pulses, wireframe icosahedron with Bezier arcs, rotating discs that align in sequence |
| Project terminals | `terminal.ts` | Pad, pedestal, canvas-texture screen (name, tagline, status), hover ring, hit proxy |
| Ten project exhibits | `exhibits.ts` | vision, embedded, roads, agents, tug, duel, arena, mesh, quiet, grants |
| Lighting | `lighting.ts` | Fixed pool of lights relocated per zone |
| Post-processing | `WorldCanvas.tsx` | Render pass, bloom, output pass (disabled on low tier) |

## Shaders (`shaders.ts`)

`skyMaterial` (horizon glow and stars), `gridMaterial` (floor grid and rings), `pulseMaterial` (travelling pulses along edges), `beamMaterial` (light shafts), `scanMaterial` (sweeping scan bands), `poolMaterial` (light pools). Each ends with the tone-mapping and colour-space includes so it renders the same with or without post-processing.

## Textures (`kit.ts`)

Brushed-metal roughness, carbon twill and hazard stripes are drawn to canvases at start-up (128 px on low tier, 256 px otherwise). The reflection environment is a dark studio with amber and cyan strip lights baked once with `PMREMGenerator`. Terminal screens, gate signs and labels are canvas textures drawn with the bundled fonts.

## Static assets

| File | Purpose |
| --- | --- |
| `public/favicon.svg` | Mark; regenerate with `npm run assets` |
| `src/app/fonts/*.woff` | Anton, Fira Sans, Anonymous Pro, subset to Latin (SIL OFL, licences alongside) |
| `docs/facility-plan.svg` | Top-down plan of the facility, solids and camera routes, from `verify-camera --plan` |
| `public/projects/<slug>/` | Where to put screenshots and diagrams you add to a project |

## Regenerating

`npm run assets` rewrites the favicon and the plan. Procedural 3D content needs no regeneration step: it is rebuilt from code on every load. Geometry placement constants live in `src/world/layout.ts` and are shared by the builders, the camera tour and the verification script.
