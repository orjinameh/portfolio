# Editing content

Everything shown about a project comes from `content/projects/<slug>.json`. Site copy is in `content/site.json`; the engineer profile is in `content/profile.json`. Run `npm run content:audit` to see what is still a placeholder and `npm run verify` to validate the structure.

## Project file

| Field | Notes |
| --- | --- |
| `slug`, `name`, `order` | `slug` must equal the file name. `order` sets the order inside a wing and in the menu |
| `home` | Where the single canonical installation stands: `physical`, `autonomous`, `trust` (a wing, up to 4 each) or `hall` (the Integrated Experiences gallery, up to 3) |
| `lenses` | Browsing lenses: any of `physical`, `autonomous`, `trust`, `integrated`. Must include the lens of its home. A project never gets a second case study |
| `exhibit` | 3D model: `vision`, `embedded`, `roads`, `agents`, `tug`, `duel`, `arena`, `mesh`, `quiet`, `grants`, `generic` |
| `tagline`, `summary` | Shown on the terminal, panel and page. `null` renders a marked placeholder |
| `deployment` | `{ kind, label }`. Kinds: `live`, `testnet`, `prototype`, `tool`, `source-only`, `pending` |
| `technologies` | Labels |
| `links` | `repository`, `live`, `demo`. `https` URLs or `null`. With a `live` link the panel shows *Open live demo*; without one it shows *Test instructions* |
| `testInstructions` | Ordered steps, or `null` |
| `media` | `{ type, src, alt, caption }`. `src` is an `https` URL or a path under `public/` such as `/projects/<slug>/screenshot.png` (checked to exist) |
| `caseStudy` | `problem`, `objective`, `architecture` (`summary`, `nodes[{id,label,layer,kind}]`, `edges[{from,to,label}]`), `implementation[]`, `decisions[{decision,rationale}]`, `demonstration`, `capabilities[{label,status,note}]`, `evidence[{label,detail,source}]`, `limitations[]`, `future[]` |
| `sources` | Where the facts were read from |
| `pending` | A note shown at the top of the page while content is missing. Set to `null` when done |

## Honesty labels

Every capability carries a status, shown as a badge on the case study: `working`, `tested`, `testnet` (testnet only), `simulated`, `unverified`, `proposed`. Use `proposed` for anything that is not built. A project that has content must list its limitations. Do not add results, deployment claims or security guarantees the project does not document.

## Adding a project

1. Copy an existing file in `content/projects/`, change `slug`, `name`, `order`, `home`, `lenses`, `exhibit`.
2. Import it in `src/lib/content.ts` and add it to `PROJECT_FILES`.
3. `npm run verify`. The tour, the 3D bay, the menu, the directory and the case-study route appear automatically.

## Where unsupplied material belongs

- MediWatch: everything except its name and lens placement.
- Proof of Rep, Twin Signal: description, architecture, decisions, evidence, limitations.
- Screenshots for every project except Stuntman and QuietCheck.
- Profile: `links.linkedin`, `links.email`, `background.institution`.
