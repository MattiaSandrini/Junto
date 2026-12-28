<p align="center">
  <img src="docs/logo.svg" width="96" height="96" alt="Junto logo">
</p>

<h1 align="center">Junto</h1>

<p align="center">
  <strong>A hands-on 3D lab for learning the Denavit–Hartenberg convention.</strong>
</p>

<p align="center">
  <a href="https://junto.sandrini.cc"><img alt="Live" src="https://img.shields.io/badge/live-junto.sandrini.cc-bd3a27.svg"></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-informational.svg"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript 7" src="https://img.shields.io/badge/TypeScript-7-3178c6.svg"></a>
  <a href="https://react.dev/"><img alt="React 19" src="https://img.shields.io/badge/React-19-087ea4.svg"></a>
  <a href="https://threejs.org/"><img alt="three.js r188" src="https://img.shields.io/badge/three.js-r188-000000.svg"></a>
  <a href="https://vite.dev/"><img alt="Vite" src="https://img.shields.io/badge/bundled%20with-Vite-646cff.svg"></a>
</p>

*Junto* (from Italian «giunto» — joint; read /ˈdʒunto/) is a browser-based lab where you
build a stylized serial robot from joints and links, assign the reference frames yourself,
and let the tool check your work and derive the DH table.

![Junto — Robot Builder](docs/screenshots/builder.webp)

## Why

Most DH tools start from the table: you type θ, d, a and α and the robot appears. Junto runs
the exercise the way it is taught — from the sketch to the table:

**build / sketch the chain → place the frames yourself → the tool validates every DH rule →
it extracts (θ, d, a, α) and checks that the table reproduces the geometry.**

That makes it useful for students meeting the convention for the first time and for a quick
sanity check on an existing robot layout. Everything runs client-side: no account, no server,
no data leaves the browser.

## Features

### Module 1 — Robot Builder

- **Revolute** (cylinder) and **prismatic** (square block on a sliding rail) joints, placed
  with a right-click context menu on the 3D scene: click a base-plate face, a joint, a link
  or a rail end to attach there. Objects snap to the clicked face, with the joint axis along
  the face normal.
- Serial chains only: joint → link → joint. A joint accepts one outgoing link, a link accepts
  one child joint, the base accepts either only while empty. Occupied faces say so in the
  context menu.
- **Links are explicit placed beams** (default 0.4 m, minimum 0.05 m; length editable in the
  inspector, symbolic `Lᵢ` by default). A link starts at its support joint origin and
  `link.length` is the true joint-to-joint distance; its far end and side are valid attach
  surfaces for the next joint.
- **End effector**: violet gripper placed on a free terminal link end or on the rail end of
  the last prismatic joint.
- **Joint drives**: θ / d sliders per joint (revolute ±180°, prismatic ±rail travel) with a
  Reset that only zeroes `q`.
- **Inspector**: axis orientation `RX° / RY° / RZ°`, link length toggle and Remove for the
  selected object.
- **Presets**: 2R planar, 3R spatial, SCARA; JSON export / import; autosave in `localStorage`.

### Module 2 — Frames Lab

Two-phase exercise — **place first, check later**.

![Junto — Frames Lab](docs/screenshots/frames-lab.webp)

- **Frame list**: the anchored `F_b` base reference, the editable `F₀` DH base frame on
  joint 1, one frame per joint (`F₁ … Fₙ`) and the anchored `F_e` tool reference. Each row
  has an eye toggle to hide/show the frame in the viewport, plus `Hide all` / `Show all`.
- **Frame editing**: select a frame in the list or in the scene, then edit its local offset
  (`XYZ · m`, relative to its own origin so freshly placed frames read `0, 0, 0`) and
  `RPY°`, or drag the RGB **rotation rings** in 5° steps. Frames stay attached to their
  joint's distal frame and follow the robot as you drive it.
- **DH check**: frames are validated rule by rule only when you press **DH check** — `z_k` on
  joint `k+1` axis with the same direction, `z_n` on the last joint axis, `x_i ⟂ z_{i-1}`,
  `x_i ⟂ z_i`, origin on the common normal, and `F₀` on joint 1. Valid frames turn green,
  invalid ones list the failed rules.
- **DH table**: mixed symbolic table (joint variable, link lengths `L₁ … Lₙ` and `aᵢ`,
  fixed angles in degrees, null entries `0`), with per-row and cumulative non-DH residual and
  an overall `DH check · n of n frames valid` state. Invalid frames are not blocked: the
  table is still filled but reports the residual.
- **Show solution**: places every frame on the canonical DH solution for the current sketch.
- **Re-checking**: editing any frame pose returns to the placement phase and hides the results
  until **DH check** is run again.

### Snapshot

`Snapshot → Frames → All | Base and End Effector` exports a high-resolution (≈4K-wide) JPG
with a white background and a *kinematic schematic* overlay drawn on top of the render:

- RGB frame triads with `x / y / z` letters and subscripted `F_b, F₀, F₁ … Fₙ, F_e` names;
- double-headed link dimensions (symbolic `Lᵢ`), revolute angle arcs `θᵢ` with a single arrow
  in the rotation sense, prismatic travel arrows `dᵢ`;
- every label on a white badge; a legend bar with the four annotation types.

The exported frames are the ones you placed, so moving a frame is reflected in the snapshot.
Selection is cleared automatically before the export.

### Interface

The UI follows the *Foglio* direction: paper background, ink serif headings, sans labels,
mono data and a single red accent. `View` switches between **Isometric, Top, Bottom, Front, Back,
Right, Left**. First launch opens a small demo robot (two revolute joints and one prismatic, DH frames
already placed) with a four-step quick tour that can be replayed from
`⋯ → Tour`. Desktop-first: below 980 px wide the app shows a short notice pointing to a
larger screen instead of the workspace. Zero backend.

## Conventions

Only the **standard (distal-frame) Denavit–Hartenberg** convention is supported:

`i = 1..n`, `T = Rz(θ) Tz(d) Tx(a) Rx(α)`

UI angles are in degrees, the math is in radians.

## Screenshot

![Junto — Snapshot export](docs/screenshots/snapshot.jpg)

*Annotated snapshot exported from the Frames Lab above.*

## Getting started

Requires **Node.js 22+**.

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # TypeScript checks
npm test           # unit tests (Vitest)
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

## Project structure

```
src/
  domain/    pure TypeScript, no React / three.js:
             dh.ts (4×4 transforms), sketch.ts (kinematics, attachments),
             frames.ts (frame validation, DH extraction, residual),
             attach.ts, axes.ts, labels.ts, limits.ts, math.ts, projectParser.ts
  scene/     React Three Fiber viewport: robot visuals, frame triads and
             rotation rings, camera rig, ground grid, snapshot annotations + export
  ui/        Foglio panels and header: chain list, joint drives, inspectors,
             Frames list, DH table, context menu, reset dialog
  store.ts   Zustand store + persistence (localStorage, schema v2, JSON import/export)
  styles.css single stylesheet (design tokens + components)
docs/screenshots/  images used in this README
```

The kinematics core lives in `src/domain/` and is covered by unit tests: DH matrix
round-trips, attachment rules, frame validation and DH extraction on all presets at both
`q = 0` and `q ≠ 0`.

## Tech stack

React 19 · TypeScript 7 · Vite · three.js with `@react-three/fiber` and `drei` · Zustand ·
Vitest. Fonts: Source Serif 4 (headings), Archivo (labels), JetBrains Mono (data).

## Deployment

The site is a static build (`dist/`) shipped as a **Cloudflare Worker with static assets**
(asset-only Worker, no server code), configured in `wrangler.jsonc`:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` (or `npm run deploy`) |
| Assets directory | `dist` (single-page-application fallback) |
| Node.js | 22 (from `.nvmrc`) |

`wrangler deploy` uploads the contents of `dist/` and applies `public/_headers` on the
edge; no Worker script is bundled (`npx wrangler deploy --dry-run` validates the config).

`public/_headers` ships security headers with the build: a strict Content Security Policy
(`default-src 'self'`, no external origins), `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS, plus long
immutable caching for the hashed `/assets/*` bundle and a 30-day cache for `/fonts/*`.

## Privacy

No accounts, no analytics, no cookies, no third-party requests: the app is fully
client-side and stores the current project only in `localStorage` of your browser.

## Third-party assets

The three fonts (Source Serif 4, Archivo, JetBrains Mono) are redistributed under the SIL
Open Font License 1.1; license texts are in `public/fonts/licenses/`. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full list.

## Roadmap

- [x] Cloudflare deployment at `junto.sandrini.cc`

## License

[MIT](LICENSE)
