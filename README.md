# titrate

A personal, offline-first health metrics tracker. Log medications, blood pressure, weight, and custom data points from any device — phone or laptop — with all data stored locally in the browser. Designed for eventual self-hosting and multi-device sync, but works standalone from day one.

## Status

**Planning phase** — no application code yet. The specification documents below define what we're building and why.

## Specification

| Document | Contents |
|---|---|
| [Product Requirements](docs/REQUIREMENTS.md) | Features, phases, metric definitions, user stories |
| [Technical Architecture](docs/ARCHITECTURE.md) | Stack choices, decision log, data model, sync design, project structure |
| [Design System](docs/DESIGN.md) | Colour system, typography, layout, component specs, page wireframes |

## Key Technical Choices

- **React + TypeScript + Vite** — modern, fast, type-safe
- **IndexedDB via Dexie.js** — offline-first, no server required
- **CSS Modules + Custom Properties** — zero-runtime theming, dark mode by default
- **PWA** — installable on phone and desktop, works offline
- **Monorepo** (`packages/web`, `packages/server`) — server slots in later without restructuring

## License

TBD
