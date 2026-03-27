# AGENTS.md

## Cursor Cloud specific instructions

### Overview

Titrate is an offline-first ADHD medication and cognitive performance tracker PWA. It is a pnpm monorepo with one active package (`packages/web`) and a placeholder (`packages/server`). All data is stored client-side in IndexedDB via Dexie.js — no backend, database, or Docker services are needed.

### Commands

All commands run from the workspace root:

| Task | Command |
|------|---------|
| Dev server | `pnpm dev` (starts Vite on port 5173) |
| Lint | `pnpm lint` |
| Type check | `pnpm typecheck` |
| Build | `pnpm build` |
| Preview prod build | `pnpm preview` |

### Notes

- Node 22 and pnpm 9.15.9 are used (managed via corepack; `.cursor/environment.json` handles initial install).
- No automated test framework is configured yet (Vitest is planned but not installed).
- The `packages/server/` directory is a Phase 3 stub — it has no `package.json` or runnable code.
- The Vite dev server binds to `localhost:5173` by default.
- IndexedDB state persists across page reloads in the same browser profile but is not shared across environments.
