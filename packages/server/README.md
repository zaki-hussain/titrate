# Titrate — Sync Server

Phase 3 component. Fastify + SQLite sync server for multi-device synchronization.

See [Architecture: Server Choice](../../docs/ARCHITECTURE.md#d8-server-choice-phase-3--fastify--sqlite) for the design rationale.

## Development

```bash
# Install dependencies (from repo root)
pnpm install

# Start dev server with hot reload
pnpm --filter server dev

# Build for production
pnpm --filter server build

# Start production server
pnpm --filter server start
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required environment variables:
- `PORT` - Server port (default: 3000)
- `DATA_DIR` - Directory for SQLite database
- `AUTH_SECRET` - JWT signing secret (min 32 chars, generate with `openssl rand -base64 32`)
- `REGISTRATION_PASSWORD_HASH` - Bcrypt hash of registration password
- `LOG_LEVEL` - Logging level (default: info)

## Status

**Task 1 Complete**: Project scaffolding, configuration, and minimal server setup.

See [SERVER_TASKS.md](../../docs/SERVER_TASKS.md) for implementation roadmap.
