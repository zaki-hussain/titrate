# titrate

A personal, offline-first ADHD medication and cognitive performance tracker. Log medications with pharmacokinetic concentration modelling, run in-app cognitive tests, track health metrics, and correlate everything — all with data stored locally in the browser. Designed for eventual self-hosting and multi-device sync, but works standalone from day one.

## Status

**Phases 1 and 1b are complete.** Medication, blood pressure, heart rate,
weight, height, meals and notes all log; the dashboard models drug
concentration from the dose history; four cognitive tests run in-app; and
trends chart everything over time.

**Phase 3 (sync server) is planned but not started.** The app works fully
offline on one device without it; see
[Server Architecture](docs/SERVER_ARCHITECTURE.md).

## Running it

```bash
pnpm install
pnpm dev        # http://localhost:5173
```

`pnpm lint`, `pnpm typecheck` and `pnpm build` cover the checks.

## Specification

| Document | Contents |
|---|---|
| [Product Requirements](docs/REQUIREMENTS.md) | Features, phases, metric definitions, user stories |
| [Technical Architecture](docs/ARCHITECTURE.md) | Stack choices, decision log, data model, sync design, project structure |
| [Design System](docs/DESIGN.md) | Colour system, typography, layout, component specs, page wireframes |
| [Pharmacokinetics](docs/PHARMACOKINETICS.md) | Drug library (14 ADHD medications), PK formulae, absorption models |
| [Cognitive Test Review](docs/COGNITIVE_TEST_REVIEW.md) | Which tests actually detect a dose change, and why — read this first |
| [Cognitive Test Specs](docs/COGNITIVE_TESTS.md) | Protocols, scoring and implementation detail for each test |
| [Implementation Tasks](docs/TASKS.md) | Ordered task list (Tasks 1–31) with dependencies |
| [Server Architecture](docs/SERVER_ARCHITECTURE.md) | Planned sync server: design, endpoints, device auth |

## Key Technical Choices

- **React + TypeScript + Vite** — modern, fast, type-safe
- **IndexedDB via Dexie.js** — offline-first, no server required
- **CSS Modules + Custom Properties** — zero-runtime theming, dark mode by default
- **PWA** — installable on phone and desktop, works offline
- **Monorepo** (`packages/web`, `packages/server`) — server slots in later without restructuring
- **Client-side PK modelling** — Bateman equation with multi-phase absorption for predicted drug concentration curves
- **In-app cognitive testing** — four tests with millisecond-accurate timing, anchored to time since dose
- **Regimens** — the drug and dose you are on is a dated record, so switching mid-titration keeps the history intact

## License

TBD
