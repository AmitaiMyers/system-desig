---
name: iso-lesson
description: Author or change a diagram in this repo's Learn tab — a lesson, a step-through walkthrough (like "Design a URL shortener, step by step"), or a hand-drawn figure — so it renders correctly on the isometric 3D "paper" canvas with animated traffic dots, stat cards, requirements and the "In this lesson" stepper. Use when adding or editing anything in src/content/tracks/, src/content/topics.ts or src/ui/figures/.
---

# Authoring isometric lesson diagrams

Diagrams in this app are drawn on a light isometric "paper" canvas (docs/DESIGN_SYSTEM.md §7).
Most are **data**: you describe nodes on a grid and edges between them, and
`src/ui/figures/StateDiagramView.tsx` draws them as 3D blocks with moving traffic dots and
plays the states as a step-through lesson. Prefer data over hand-drawn SVG.

## 1. Pick the form

| You want | Use | Where |
|---|---|---|
| A short lesson: 1–3 scenarios, a card and a 2–3 question quiz | `lesson({...})` with `state(...)` | `src/content/tracks/<subject>.ts` |
| A design built up over many steps with headline numbers | `lesson({...})` with `step({...})` and `requirements` | `src/content/tracks/walkthroughs.ts` |
| A figure with sliders/toggles bound to game numbers | A lab component using `kit.tsx` | `src/ui/figures/labs*.tsx`, register in `figures/index.tsx` |

New subjects are registered in `src/content/tracks/index.ts` (topics **and** `LESSON_CARDS`).

## 2. Nodes and edges (`src/content/lesson.ts`)

```ts
box(id, label, col, row, { sub, tone, span })     // service: isometric block
store(id, label, col, row, { sub, tone, span })   // data store: cylinder
people(id, label, col, row, { tone, span })       // users/clients: figures on a platform
edge(from, to, { label, tone, dashed })           // arrow with a moving dot
```

Grid: `cols` columns across 320 units (default 3), rows 64 units tall. A node covers `span`
columns. Rules the tests enforce (`tests/diagrams.test.ts`): ids unique per step, no two
nodes in the same cell, `col + span <= cols`, edges between existing nodes, no edge listed
twice. A→B plus B→A is allowed and is drawn as two parallel arrows.

Text budget (monospace, squeezed beyond this): label ≈ 12 chars and sub ≈ 15 chars at
3 columns; label ≈ 9 and sub ≈ 10 at 4 columns. Use `span: 2` for long labels.

## 3. Tone = colour of the block AND kind of traffic on the arrow

| Tone | Block | Dot on an arrow / legend |
|---|---|---|
| `plain` | white block | orange — request |
| `muted` | dashed wireframe — not built yet / to be designed | orange — request |
| `good` | green | green — response |
| `warn` | amber | amber — cache miss / slow |
| `info` | blue | blue — write / event |
| `abuse` | violet | violet — abuse |
| `bad` | red | red — failed request |

Pick the edge tone for what the traffic *is*, not for decoration. `dashed: true` = background
or optional traffic (slower dot). The legend shows only the kinds present.

## 4. Walkthrough steps

```ts
step({
  name: 'Add a cache',                // stepper label; unique within the diagram
  readout: 'One or two sentences: what this step changes and why.',
  cols: 3,
  nodes: [people('users', 'people clicking links', 0, 0), box('app', 'App server', 1, 0), ...],
  edges: [edge('users', 'app'), edge('app', 'db', { label: 'miss', tone: 'warn' })],
  stats: [['Redirect time', '~2 ms (hit)'], ['Store lookups', '1.2k/s to DB'], ...],
})
```

- Every step lists the **same stat labels in the same order** (test-enforced). Use `'?'`
  for "not known yet" in the opening step. Keep values ≤ 12 characters so they fit on one line.
- `requirements: string[]` on the lesson shows a collapsible card above the canvas.
- Step 1 is "The brief": users plus the system as a `muted` or `info` block labelled
  "to be designed". The last step is the full design.
- Numbers must be consistent arithmetic (state the rounding in the readout or card).

## 5. Hand-drawn figures (`src/ui/figures/kit.tsx`)

Wrap the drawing in `<Frame height label>` (inside `<Lab>` for interactive ones). Use `Box`,
`Cyl`, `People`, `Arrow`, `Note`, `Meter`. Shapes extrude 6 units right and 4 up, and their
floor tile extends 4 units: leave that much room around them. Never hard-code colours: use
tones, so the paper palette applies.

## 6. Check your work

1. `npm test` — diagram, lesson and card checks.
2. `npx tsc --noEmit`.
3. Look at it: `npm run dev`, open Learn → the topic, step through every step at a phone
   width (~420 px) and in full screen. Check no label is squeezed unreadably, no arrow passes
   through a block, and the readout matches what is drawn. Playwright is available
   (`require('playwright')`): screenshot `.fig-canvas` / `figure` elements.
4. Facts outside the supplied course material: say so in the card's `source`.
