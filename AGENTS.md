# AGENTS.md

## Cursor Cloud specific instructions

**Titrate** is an offline-first health metrics tracker PWA (React + TypeScript + Vite). It is a pnpm monorepo with two packages:

- `packages/web` — the frontend app (only active package for now)
- `packages/server` — future sync server (empty scaffold, Phase 3)

### Common commands

All root-level scripts delegate to `packages/web` via `pnpm --filter web`:

| Task | Command |
|------|---------|
| Dev server | `pnpm dev` (Vite on `:5173`) |
| Lint | `pnpm lint` |
| Type check | `pnpm typecheck` |
| Build | `pnpm build` |
| Preview prod build | `pnpm preview` |

### Caveats

- The root `package.json` has `pnpm.onlyBuiltDependencies` set to `["esbuild"]` to allow esbuild's postinstall script to run non-interactively. Without this, `pnpm install` will warn about ignored build scripts and Vite will fail at runtime.
- Test infrastructure (Vitest) is planned but **not yet configured**. There are no automated tests to run yet.
- The `packages/server` directory has only a README — no dependencies or code. Do not attempt to build or run it.
- The Vite dev server binds to `localhost:5173` by default. If you need it accessible externally, use `pnpm dev -- --host 0.0.0.0`.
