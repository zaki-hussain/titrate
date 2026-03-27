# titrate

A personal, offline-first ADHD medication and cognitive performance tracker. Log medications with pharmacokinetic concentration modelling, run in-app cognitive tests, track health metrics, and correlate everything — all with data stored locally in the browser. Designed for eventual self-hosting and multi-device sync, but works standalone from day one.

## Status

**Phase 1 MVP in progress** — core application scaffolding, database, UI components, and medication logging are implemented. Phase 1b (ADHD-focused features) is specified and ready for development.

## Specification

| Document | Contents |
|---|---|
| [Product Requirements](docs/REQUIREMENTS.md) | Features, phases, metric definitions, user stories |
| [Technical Architecture](docs/ARCHITECTURE.md) | Stack choices, decision log, data model, sync design, project structure |
| [Design System](docs/DESIGN.md) | Colour system, typography, layout, component specs, page wireframes |
| [Pharmacokinetics](docs/PHARMACOKINETICS.md) | Drug library (14 ADHD medications), PK formulae, absorption models |
| [Cognitive Testing](docs/COGNITIVE_TESTING.md) | N-Back, Trail Making, Digit Span, Reaction Time — protocols, scoring, implementation |
| [Implementation Tasks](docs/TASKS.md) | Ordered task list (Tasks 1–31) with dependencies |

## Key Technical Choices

- **React + TypeScript + Vite** — modern, fast, type-safe
- **IndexedDB via Dexie.js** — offline-first, no server required
- **CSS Modules + Custom Properties** — zero-runtime theming, dark mode by default
- **PWA** — installable on phone and desktop, works offline
- **Monorepo** (`packages/web`, `packages/server`) — server slots in later without restructuring
- **Client-side PK modelling** — Bateman equation with multi-phase absorption for predicted drug concentration curves
- **In-app cognitive testing** — four validated ADHD-relevant tests with millisecond-accurate timing via `performance.now()`

## License

TBD
