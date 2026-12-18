# Scale or Fail

A phone-first PWA game for learning senior-level system design. You build an architecture,
run a simulated day of traffic through it, and watch what breaks.

- **Campaign (9 levels):** grow one product from a single server to three regions —
  vertical scaling, splitting the database, load balancing, caching, replicas and failover,
  CDN and object storage, sharding, message queues, multi-region.
- **Interview case studies (7):** URL shortener, restaurant reservations, web crawler,
  top-sellers, YouTube, search engine, Netflix. Each one is played as
  clarify requirements → estimate → design → survive the incidents → real-world debrief.
- **Learning loop:** post-mortem after every failed run, a quiz after every win, and a
  Codex of concept cards with a "senior insight" each.
- **Learn tab, 9 subjects:** System design (including distributed systems), AWS, Microservices,
  Kubernetes, PostgreSQL, Redis, Kafka, PyTorch and Monitoring (Prometheus, Grafana, Datadog).
  Every topic is built around a diagram, most of them interactive, and has a concept card.
  The lesson-style topics end in a short scored quiz that earns stars and unlocks the card.
- **Codex:** 85 concept cards grouped by subject; each links to its full explanation.
- **Isometric 3D diagrams:** every diagram is drawn on a light isometric board — services as
  3D blocks, stores as cylinders, users on a platform — with moving dots that show the kind
  of traffic on each arrow (request, response, cache miss, write/event, abuse, failure),
  replay / pause / full-screen controls, and tap-a-component highlighting. Data-described
  diagrams play as step-through lessons, including a 12-step "Design a URL shortener" walkthrough.

## Run it

```bash
npm install
npm run dev        # development server (reachable from your phone on the same Wi-Fi)
npm test           # engine unit tests + level balance tests
npm run build      # type-check and build the PWA into dist/
npm run preview    # serve the production build
```

To install it on a phone, host `dist/` over HTTPS and use "Add to Home Screen".
`.github/workflows/deploy.yml` publishes to GitHub Pages on every push to the default branch
(Settings → Pages → Source must be "GitHub Actions").

## How it is built

```
src/engine/    Pure TypeScript simulation — no React. catalog.ts holds every tunable number.
src/content/   Levels, case studies, quizzes and concept cards as typed data.
src/state/     Progress in localStorage.
src/ui/        React UI: design tokens, primitives, the architecture diagram, learning
               figures, run playback, level flow and screens (see docs/DESIGN_SYSTEM.md).
tests/         Engine unit tests and balance tests (every level must fail as given,
               be winnable with 3 stars, and reject the shortcut it teaches against).
```

Adding a lesson is a content change too: add a `lesson({...})` entry to a file in
`src/content/tracks/` (text, diagram states, card and quiz in one place). The project skill
`.claude/skills/iso-lesson` explains the diagram rules (grid, tones and traffic dots, walkthrough
steps with stats); `tests/diagrams.test.ts` checks every diagram.

Adding a level is a content change: add an entry in `src/content/campaign.ts` (or
`cases.ts`) and a reference solution in `tests/levels.test.ts`.

The simulation model is described in `docs/GAME_DESIGN.md`.

## Sources

- Frank Kane, *Mastering the System Design Interview* (Sundog Education) — concept order,
  definitions and the mock-interview flow. Cards cite slide numbers. The slides themselves
  are not part of this repository.
- Public write-ups on Netflix and YouTube architecture, linked from each case study's debrief.

The numbers (requests per second per server, prices, latencies) are rounded, plausible
figures chosen for play. They are not benchmarks.

The lessons outside System design (AWS, Microservices, Kubernetes, PostgreSQL, Redis, Kafka,
PyTorch, Monitoring) and the distributed-systems lessons were written from general knowledge
of the official documentation named on each card, not from supplied course material. Check
version-specific details against the current docs.
