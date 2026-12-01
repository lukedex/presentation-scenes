# Moves: quick reference

Read this instead of `moves.js`. Grep `function <name>` in moves.js only for a detail not here.

**Conventions**
- `const m = Moves.name(group, { options })` inside `build(group)`.
- Call `m.update(...)` every frame from your scene's `update`.
- Time arguments are seconds since that part should start, usually `e[b] - delay`. A negative value means "not
  started": the move shows its before state.
- Everything is stateless: the same time always gives the same picture.
- Colours default to the theme (`Theme.accent`, `warm`, `bar`, `card`, `dim`, `alert`).
- The floor is at y = -4.5 by default.
- Cameras below are tested poses `{p, l}` relative to the scene, for 16:9.

## Building blocks
| Move | Options (defaults) | Returns / update |
|---|---|---|
| `panel(g, {w:14, h:7.875, draw, at:[0,h/2,0], ry:0})` | `draw(ctx, W, H)` paints it | the Mesh (no update) |
| `dashboard({title, kpis:[[label,value]], bars:[0-1], line:[0-1], barTitle, lineTitle, tag})` | made-up values | a `draw` function for panel or shatter |
| `floor(g, {y:-4.5, size:120})` | grid in theme colours | the grid (no update) |

## Moves
| Move | Key options | update(...) → returns | Camera that works |
|---|---|---|---|
| `shatter` | `draw`, `w:16, h:9, at` | `(s)`; tiles gone after 4 s | `p[0,0,13.2] l[0,0,0]` |
| `throwCards` | `texts[]`, `targetZ:-7.7, floor, gap:.8, fly:1.5` | `(s)`; cards bounce and land; `.cards` | `p[0,-2,4] l[0,-4,-8]` |
| `pile` | `count, at, item:[2,.045,.75], cols, rows, grow:6, steps:0, drain:4` | `(sGrow, sDrain)` → `{shown, left}` | 408 cards: `p[16,8,26] l[0,4,-6]` |
| `sparks` | `count, from, to, fromSpread, toSpread, dur:4, life:1.6` | `(s)` → number emitted | with pile |
| `sweepLayer` | `w:70, d:46, y, z, label:{title, sub}, labelAt` | `(s)`; sweeps in 1.4 s | `p[14,10,22] l[-1,-1.5,-6]` |
| `lights` | `count:1300, w:64, d:42, at, dur:5, size:.22` | `(s, now)` → number lit | `p[0,32,26] l[0,-4.5,-12]` |
| `dominoes` | `count:12, ratio:1.5, first:.4, at` | `(s)` → index reached; `camAt(s)`, `list[{h,x}]` | `cam: t => d.camAt(t - 1.2)`; whole chain `p[8,10,62] l[34,6,0]` |
| `barsToTower` | `values[0-1], max:4, hero:last, heroTo:40, grow:1.2, rise:3.5` | `(sGrow, sHero)` → hero height | `p[3,1,16] l[0,-1.5,0]`, then `p[18,12,60] l[0,15,0]` |
| `video` | `src, w:12.8, h:7.2, at:[0,0,-6], ry, sound:false, start:0` | `(s)` plays in step; `setSrc()` | `p[6,1,14] l[0,0,-6]` |
| `chatScreen` | `question, answer, title, working (panel text), workingLabel:'QUERY IT RAN', chart:{values, labels, highlight}, at` | `(s)` plays it all, or `(sAsk, sAnswer)` holds the answer for a click; `.end` | `p[0,.5,15] l[0,0,-6]`; push in `p[-1.5,-.3,8.2] l[0,-.5,-6]` |
| `haystack` | `count:5000, needles:12, w:44, d:28, scan:4` | `(sAppear, sScan)` → number found | `p[0,22,24] l[0,-4.5,-8]` |
| `docStack` | `pages:200, title, lines[], grow:3, fly:2.5` | `(sGrow, sSum, now)` → pages left | `p[5,3,13] l[0,-2,-4]`; summary `p[2.5,3.5,12] l[0,2.6,-4]` |
| `conveyor` | `items:60, length:36, station:4, slow:1.6, fast:.2, labels:[manual, automated]` | `(sJam, sFix)` → `{waiting, through}` | `p[-2,7,17] l[1,-3,-4]` |
| `race` | `lanes:[{label, time:'3 days', dur:9, colour?}], length:20` | `(s)` → array of done flags | `p[0,10,21] l[0,-4.5,-2]` |
| `funnel` | `count:600, keep:24, dur:6` | `(s)` → number kept | `p[0,5,22] l[0,1,-4]` |
| `maze` | `n:9, cell:1.6, walk:7, direct:1.2` | `(sWalk, sDirect)` → `{steps, total}` | `p[0,15,12] l[0,-4.5,-4]` |
| `scales` | `left/right:{label, weights[]}, tilt:.12, max:.35` | `(sLeft, sRight)` → `{left, right}` | `p[0,3,18] l[0,1,-4]` |
| `network` | `nodes:70, links:2, dur:5, at:[0,-1,-6]` | `(s)` → nodes shown | `p[0,3,22] l[0,-1,-6]` |
| `hourglass` | `height:6, radius:1.8, dur:6, back:1.5` | `(sRun, sBack)` → fraction run out | `p[3,1,13] l[0,-1.2,-4]` |
| `tide` | `count:40, from:.2, to:1.6, dur:5` | `(s, now)` → houses flooded; `levelAt(s)` | `p[0,14,20] l[0,-4,-6]` |
| `zoomOut` | `count:30000, radius:150, dur:6, start:3` | `(s, now)` → number visible; `camAt(s)`, `countAt(s)` | `cam: t => z.camAt(t - 1.5)` |
| `model` | `src` (a .glb, `'@inline:...'`), `at, size:8, ry, turn:.6, rise:1.6, glow:false\|true\|['part'], shadow:true` (Polished level: `polished.md`) | `(s)` rises and turns in; `.part('name')` (null until loaded), `.root`, `.ready` | `size:9`: `p[7,1.5,13] l[0,-.5,-6]` |
| `roadmap` | `stops:[{label, when}], length:24, wiggle:2.5` | **`(k)`: k = stops reached (not seconds)**, e.g. `e.slice(1).reduce((k, s) => k + clamp(s / 1.5), 0)` | `p[0,11,14] l[0,-4.5,-4]` |

## Engine helpers (deck.js)
- `setInstance(mesh, i, x, y, z, scale, rx, ry, rz)`: scale can be a number or `[x, y, z]`.
- `canvasTex(w, h, draw)`, `glowMaterial(colour, extra)`, `hex('#rrggbb')`, `ease`, `lerp`, `clamp`, `rnd()`.
- `asset('@inline:path')` turns a packed path into a plain one when unbuilt.
- `loadModel(src, { size, glow })`: the loader behind `Moves.model`, for when you want the bare Group. `size: 0`
  keeps Blender's units and origin, for pieces that must line up (a key and its lock). `root.ready` is a promise;
  `root.clone(true)` after it gives copies that share the geometry.
- `lightBeam({ length:26, radius:2.4, colour, opacity:.35 })`: soft searchlight beam from its origin along +x;
  fade with `.material.uniforms.opacity.value`.
- **Shape:** the slide is always 16:9; on other screens the spare space shows the background (letterbox), so nothing
  is cut off. Frame cameras for 16:9. `Deck.start(..., { aspect: 'fill' })` fills the window instead (crops).
- **Look (cinematic by default):** glow on bright things, vignette, flowing dust, a gentle camera drift.
  `Deck.start(..., { look: 'plain' })` or `?plain` switches it off; slow laptops step down on their own.
  - In your own 3D code, use `softBox(w, h, d)` or `roundedBox(w, h, d, r)` instead of `BoxGeometry` for softer
    shapes.
  - Wrap screens, cards and slides that carry text in `noGlow(mesh)` so they stay crisp.
  - `flowPoints(positions, { colour, size, drift })` gives drifting dust.
- Use `rnd()` (repeatable), never `Math.random()`.
- Camera functions `t => pose` must clamp `t` (e.g. `Math.min(t, 12)`), because finished beats are drawn at a
  very large `t`.
- Beat options: `caption, note, cam, hold, plate` (`plate: true` puts a backing behind the caption over bright scenes,
  for example a chat screen viewed close up).
- Scene update: `({ t, now, e, beat, current, setCounter, camera })`. `camera` is there for shader-drawn
  ("ray-marched") hero scenes that need the camera's position and lens each frame. `e[b]` is -1 before beat b, live seconds during it,
  and 1000 after it.
