# Junto

**Junto** *(from Italian «giunto» — joint; read /ˈdʒunto/)* is a browser-based lab for
learning the **Denavit–Hartenberg convention** by hand: build a stylized robot chain
from joints and links, then assign the reference frames yourself and derive the DH table.

> **Status:** early development (M1 — robot builder). The hosted version will live at
> <https://junto.sandrini.cc>.

## Planned features

### Module 1 — Robot Builder (available now)
- Add **revolute** (cylinder) and **prismatic** (square block) joints one at a time.
- Place each joint with an offset and an axis direction, with quick presets
  (coincident, parallel, perpendicular) and snapping.
- Stylized links automatically connect consecutive joints.
- Joint sliders for the configuration `q` with live forward kinematics.
- Built-in presets: 2R planar, 3R spatial, SCARA.
- Autosave in `localStorage` and JSON export/import of the project.

### Module 2 — Frames Lab (coming next)
- Candidate geometry is computed for you: joint axes, common normals, intersections.
- Place frames `F0 … Fn` with snapping and immediate rule-by-rule DH validation.
- Junto extracts `θ, d, a, α` from your frames and shows the 4×4 matrices and the
  cumulative transform.
- Invalid frames are flagged with the rule that was broken; you can still force them
  and see the computed parameters, the residual and the end-effector deviation.
- Toggle between the **standard** (default) and **modified (Craig)** conventions.

## Conventions

| Convention | Index | Transform |
| --- | --- | --- |
| Standard (classic, default) | `i = 1..n`, distal frames | `T = Rz(θ) Tz(d) Tx(a) Rx(α)` |
| Modified (Craig) | `i = 1..n`, proximal frames | `T = Rx(α) Tx(a) Rz(θ) Tz(d)` |

## Development

Requires Node.js 22+.

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # TypeScript checks
npm test           # unit tests (Vitest)
npm run build      # production build into dist/
```

The kinematics core lives in `src/domain/` (pure TypeScript, no React or three.js)
and is covered by unit tests; the 3D viewport uses React Three Fiber.

## License

[MIT](LICENSE)
