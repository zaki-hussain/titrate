# Titrate Server — Implementation Tasks

This document breaks down the server implementation into atomic, ordered tasks. Each task produces working, testable code. Tasks are ordered by dependency — later tasks build on earlier ones.

**Prerequisites:** Phase 1 web client must be complete (database layer, entry types, sync-ready data model with `updatedAt` timestamps).

---

## Git Workflow

Follow this process for every task:

1. **Work on a feature branch** named `server/<short-description>` branched from `main`
2. **Commit** when the task is complete with message: `Server Task N: <short summary>`
3. **Push** the branch: `git push -u origin <branch-name>`
4. **Open a pull request** against `main` with summary of deliverables
5. **Verify** that `pnpm build` passes and server starts without errors
6. **After merge**, rebase or create new branch from `main` for next task

---

## Task 1: Project Scaffolding & Configuration ✅

**Status: COMPLETE** (Commit: f039ce9)

Set up the server package structure, TypeScript configuration, and environment loading.

**Deliverables:**
- `packages/server/package.json`:
  - Dependencies: `fastify`, `@fastify/static`, `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/cors`, `better-sqlite3`, `jsonwebtoken`, `bcryptjs`, `dotenv`, `pino`, `pino-pretty`
  - Dev dependencies: `@types/node`, `@types/better-sqlite3`, `@types/jsonwebtoken`, `@types/bcryptjs`, `typescript`, `tsx`
  - Scripts: `dev`, `build`, `start`, `hash-password`
- `packages/server/tsconfig.json`:
  - Extends `../../tsconfig.base.json`
  - Output to `dist/`
  - `strict: true`, `esModuleInterop: true`
- `packages/server/src/config.ts`:
  - Load environment variables from `.env`
  - Validate required vars: `PORT`, `DATA_DIR`, `AUTH_SECRET`, `REGISTRATION_PASSWORD_HASH`
  - Export typed config object
- `packages/server/.env.example`:
  - Template with all required variables and comments
- `packages/server/src/index.ts`:
  - Minimal Fastify server that logs "Server started on port 3000"
  - Loads config, starts HTTP listener

**Acceptance:**
- `pnpm --filter server install` succeeds
- `pnpm --filter server build` compiles TypeScript without errors
- `pnpm --filter server dev` starts server and logs startup message
- Can hit `http://localhost:3000` and get 404 (no routes yet, but server responds)

---

## Task 2: SQLite Database Setup & Schema

Create the database connection, schema initialization, and migration system.

**Deliverables:**
- `packages/server/src/db/database.ts`:
  - Initialize better-sqlite3 connection to `DATA_DIR/titrate.db`
  - Enable WAL mode for better concurrency
  - Enable foreign keys
  - Export typed database instance
- `packages/server/src/db/schema.ts`:
  - SQL DDL for all tables (entries, devices, medCatalogTypes, medCatalogBrands, medCatalogDosages, customDrugs, mealTemplates, settings)
  - All indexes as specified in SERVER_ARCHITECTURE.md
- `packages/server/src/db/migrations.ts`:
  - `initializeDatabase()`: Creates all tables if they don't exist
  - `getSchemaVersion()`: Reads version from settings table
  - `runMigrations()`: Applies migrations in sequence (future-proof)
- `packages/server/src/index.ts` updated:
  - Call `initializeDatabase()` on startup
  - Log database path and schema version

**Acceptance:**
- Server starts and creates `titrate.db` file in `DATA_DIR`
- Can open database with `sqlite3` CLI and see all tables
- Schema matches documentation (correct columns, indexes, types)
- Running server twice doesn't fail (idempotent initialization)

---

## Task 3: Authentication — Password Hashing & JWT Setup

Implement password hashing utility and JWT token generation/verification.

**Deliverables:**
- `packages/server/src/scripts/hash-password.ts`:
  - CLI script: `tsx src/scripts/hash-password.ts "password"`
  - Outputs bcrypt hash for use in `.env`
  - Cost factor: 10 (balance security/performance)
- `packages/server/src/services/auth.ts`:
  - `verifyPassword(password: string, hash: string): boolean` — bcrypt compare
  - `generateJWT(deviceId: string, deviceName: string): string` — signs JWT with AUTH_SECRET
  - `verifyJWT(token: string): { deviceId: string, deviceName: string } | null` — verifies signature, returns claims
  - JWTs have no expiration (long-lived, revoked via DB)
- `packages/server/src/middleware/auth.ts`:
  - Fastify middleware: `authenticateDevice`
  - Extracts `Authorization: Bearer <token>` header
  - Verifies JWT signature
  - Checks device exists and is active in DB
  - Attaches `deviceId` to request object
  - Returns 401 if invalid/missing/inactive

**Acceptance:**
- `pnpm --filter server hash-password "test123"` outputs valid bcrypt hash
- Can call `generateJWT("device-id", "Device Name")` and get valid JWT
- Can call `verifyJWT(token)` and extract deviceId claim
- Invalid tokens are rejected
- Middleware correctly blocks requests with missing/invalid tokens

---

## Task 4: Authentication Routes

Build device registration and login endpoints.

**Deliverables:**
- `packages/server/src/routes/auth.ts`:
  - `POST /api/auth/register`:
    - Request schema: `{ deviceName: string, password: string }`
    - Validates password against `REGISTRATION_PASSWORD_HASH`
    - Generates new device ID (UUID v4)
    - Inserts device record into DB with `registeredAt` and `lastSyncAt` = now
    - Generates JWT token
    - Returns `{ token: string, deviceId: string }`
    - Rate limit: 5 requests/hour per IP
  - `POST /api/auth/login`:
    - (Optional, for future) Re-issues JWT for existing device
    - For v1, registration is the only auth endpoint
- `packages/server/src/db/operations.ts`:
  - `createDevice(id: string, name: string): void` — inserts device record
  - `getDevice(id: string): Device | null` — fetches device by ID
  - `updateDeviceLastSync(id: string, timestamp: number): void` — updates lastSyncAt
- Register route in `src/index.ts`

**Acceptance:**
- Can POST to `/api/auth/register` with correct password and get JWT token
- Can decode JWT and see deviceId in claims
- Device record appears in database with correct name and timestamps
- Posting with wrong password returns 401
- Rate limiting blocks after 5 attempts per hour

---

## Task 5: Database Operations — Entries CRUD

Implement core database operations for entries (used by sync endpoints).

**Deliverables:**
- `packages/server/src/db/operations.ts` extended:
  - `getEntriesSince(since: number): Entry[]` — returns entries where `updatedAt > since`
  - `getEntryById(id: string): Entry | null`
  - `upsertEntry(entry: Entry): void` — insert or update based on ID
    - If exists and `entry.updatedAt > existing.updatedAt`: UPDATE
    - If exists and `entry.updatedAt <= existing.updatedAt`: SKIP
    - If not exists: INSERT
  - `getAllEntries(): Entry[]` — returns all entries (for initial sync)
  - Entry `data` field is stored as JSON string (serialize/deserialize automatically)
- `packages/server/src/types/index.ts`:
  - Import types from `../web/src/types/metrics.ts` (use path alias or direct import)
  - Define `Device` interface

**Acceptance:**
- Can insert entry via `upsertEntry` and retrieve it with `getEntryById`
- Can query entries modified after a timestamp with `getEntriesSince`
- `data` field is correctly serialized/deserialized (JSON roundtrip works)
- Last-write-wins logic: upserting older entry doesn't overwrite newer one

---

## Task 6: Sync Routes — Pull Endpoint

Implement the sync pull endpoint to send entries to clients.

**Deliverables:**
- `packages/server/src/routes/sync.ts`:
  - `GET /api/sync/pull`:
    - Protected by `authenticateDevice` middleware
    - Query param: `since` (optional, Unix ms timestamp)
    - Query param: `types` (optional, comma-separated list — for future use)
    - Fetches entries using `getEntriesSince(since)` or `getAllEntries()` if no `since`
    - Fetches catalog tables (medCatalogTypes, brands, dosages)
    - Fetches customDrugs, mealTemplates
    - Updates `devices.lastSyncAt` to current server time
    - Response schema:
      ```json
      {
        "entries": Entry[],
        "medCatalogTypes": MedicationCatalogType[],
        "medCatalogBrands": MedicationCatalogBrand[],
        "medCatalogDosages": MedicationCatalogDosage[],
        "customDrugs": Drug[],
        "mealTemplates": MealTemplate[],
        "serverTime": number
      }
      ```
- Register route in `src/index.ts`

**Acceptance:**
- Can GET `/api/sync/pull` with valid JWT and receive empty arrays (no data yet)
- `serverTime` field contains current Unix ms timestamp
- Device's `lastSyncAt` is updated in database after request
- Request without JWT returns 401
- Can pass `since` parameter and only get entries after that timestamp

---

## Task 7: Sync Routes — Push Endpoint

Implement the sync push endpoint to receive entries from clients.

**Deliverables:**
- `packages/server/src/routes/sync.ts` extended:
  - `POST /api/sync/push`:
    - Protected by `authenticateDevice` middleware
    - Request body schema: same structure as pull response (entries, catalog tables, customDrugs, mealTemplates)
    - For each entry in payload:
      - Call `upsertEntry(entry)` (handles LWW logic)
    - For each catalog item:
      - Upsert into respective table (medCatalogTypes, brands, dosages)
    - For each customDrug:
      - Upsert into customDrugs table
    - For each mealTemplate:
      - Upsert into mealTemplates table
    - Update `devices.lastSyncAt` to current server time
    - Response: `{ accepted: number, serverTime: number }`
- `packages/server/src/db/operations.ts` extended:
  - `upsertMedCatalogType(item: MedicationCatalogType): void`
  - `upsertMedCatalogBrand(item: MedicationCatalogBrand): void`
  - `upsertMedCatalogDosage(item: MedicationCatalogDosage): void`
  - `upsertCustomDrug(item: Drug): void`
  - `upsertMealTemplate(item: MealTemplate): void`

**Acceptance:**
- Can POST entries to `/api/sync/push` with valid JWT
- Entries are inserted into database
- Can pull entries back and see the pushed data
- Pushing entry with older `updatedAt` doesn't overwrite newer server version
- Pushing entry with newer `updatedAt` updates server version
- `accepted` count in response matches number of entries processed

---

## Task 8: Device Management Routes

Build endpoints to list and revoke devices.

**Deliverables:**
- `packages/server/src/routes/devices.ts`:
  - `GET /api/devices`:
    - Protected by `authenticateDevice` middleware
    - Returns list of all devices (active and inactive)
    - Includes `currentDeviceId` from JWT claims
    - Response schema:
      ```json
      {
        "devices": [
          {
            "id": "uuid",
            "name": "Device Name",
            "registeredAt": number,
            "lastSyncAt": number,
            "active": boolean
          }
        ],
        "currentDeviceId": "uuid"
      }
      ```
  - `DELETE /api/devices/:deviceId`:
    - Protected by `authenticateDevice` middleware
    - Sets `devices.active = 0` for target deviceId
    - Returns `{ success: true }`
    - (Optional) Prevent device from revoking itself
- `packages/server/src/db/operations.ts` extended:
  - `getAllDevices(): Device[]`
  - `revokeDevice(id: string): void` — sets active = 0

**Acceptance:**
- Can GET `/api/devices` and see list of registered devices
- `currentDeviceId` matches JWT claim
- Can DELETE a device and see it marked as inactive in database
- Subsequent sync requests from revoked device return 401

---

## Task 9: Hard Delete Cleanup Service

Implement the soft-delete cleanup logic and background task.

**Deliverables:**
- `packages/server/src/services/cleanup.ts`:
  - `performHardDeleteCleanup(): { deletedCount: number, minSyncTime: number | null }`:
    - Query minimum `lastSyncAt` from active devices
    - If no active devices: return 0 (skip cleanup)
    - Hard delete entries where `deletedAt IS NOT NULL AND deletedAt < minSyncTime`
    - Return count of deleted rows and the minSyncTime used
- `packages/server/src/routes/sync.ts` extended:
  - `POST /api/sync/cleanup`:
    - No authentication required (assumes behind VPN/firewall)
    - Calls `performHardDeleteCleanup()`
    - Returns `{ deletedCount: number, minSyncTime: number | null }`
- `packages/server/src/index.ts` updated:
  - Schedule cleanup task to run every 24 hours (use `setInterval`)
  - Log cleanup results

**Acceptance:**
- Manually creating a soft-deleted entry (with `deletedAt`) doesn't show in pull results after cleanup runs
- Cleanup only deletes entries where ALL active devices have synced past `deletedAt`
- Can manually trigger cleanup via POST to `/api/sync/cleanup`
- Background task runs every 24 hours and logs results

---

## Task 10: Static File Serving

Configure server to serve the pre-built web client from the `public/` directory.

**Deliverables:**
- `packages/server/src/index.ts` updated:
  - Register `@fastify/static` plugin
  - Serve files from `./public` directory at `/` (root)
  - Configure fallback to `index.html` for SPA routing (404 → index.html)
- Build script in root `package.json`:
  - `build:all`: builds web client, then server, then copies web dist to server public
  - `pnpm build:web && pnpm build:server && cp -r packages/web/dist packages/server/public`
- `.gitignore` updated:
  - Ignore `packages/server/public/` (generated at build time)

**Acceptance:**
- After running `pnpm build:all`, can start server and access PWA at `http://localhost:3000`
- PWA loads correctly (shows dashboard or login screen)
- API routes still work (`/api/sync/pull`, `/api/auth/register`)
- Navigating to non-existent route (e.g., `/foo`) serves `index.html` (SPA routing)

---

## Task 11: Security Hardening

Add security middleware and headers.

**Deliverables:**
- `packages/server/src/index.ts` updated:
  - Register `@fastify/helmet` plugin with CSP configuration:
    - `default-src 'self'`
    - `script-src 'self'`
    - `style-src 'self' 'unsafe-inline'` (for CSS modules)
    - `img-src 'self' data: blob:`
  - Register `@fastify/rate-limit` plugin:
    - Global: 100 requests/minute per IP
    - Auth routes: 5 requests/hour per IP (override)
  - Register `@fastify/cors` plugin:
    - Only allow same-origin requests (default)
- `packages/server/src/db/operations.ts` review:
  - Verify all SQL uses prepared statements (parameterized queries)
  - No string concatenation of user input into SQL

**Acceptance:**
- Response headers include `Content-Security-Policy`, `X-Frame-Options`, etc.
- Rate limiting blocks requests after threshold (test with rapid requests)
- Auth endpoints have stricter rate limit (5/hour)
- No SQL injection vulnerabilities (manual review + test with malicious input)

---

## Task 12: Error Handling & Logging

Implement comprehensive error handling and structured logging.

**Deliverables:**
- `packages/server/src/index.ts` updated:
  - Configure Pino logger with appropriate log level from env (`LOG_LEVEL`, default: 'info')
  - Pretty-print logs in development, JSON in production
  - Log all HTTP requests (Fastify built-in)
- Error handlers:
  - Global error handler for 500 errors (log stack trace, return generic message)
  - 404 handler (fallback to index.html for SPA, or JSON error for API routes)
  - 401 handler for auth failures (don't leak info about why auth failed)
- `packages/server/src/routes/*.ts` updated:
  - Wrap async operations in try-catch
  - Return appropriate HTTP status codes (400 for bad input, 401 for auth, 500 for server errors)
  - Log errors with context (deviceId, endpoint, error message)

**Acceptance:**
- Server logs requests with method, path, status code, response time
- Errors are logged with stack traces (in development)
- 500 errors return generic message (don't leak implementation details)
- Auth failures return 401 with message "Unauthorized" (no details)
- Logs are structured JSON in production mode

---

## Task 13: Docker Configuration

Create Dockerfile and docker-compose setup for containerized deployment.

**Deliverables:**
- `packages/server/Dockerfile`:
  - Base image: `node:22-alpine`
  - Install pnpm via corepack
  - Copy `package.json` and `pnpm-lock.yaml`, run `pnpm install --frozen-lockfile --prod`
  - Copy `dist/` (server code) and `public/` (web client)
  - Expose port 3000
  - CMD: `node dist/index.js`
- `packages/server/docker-compose.yml`:
  - Service: `titrate-server`
  - Build from Dockerfile
  - Map port 3000:3000
  - Mount volume: `./data:/data` (database persistence)
  - Environment variables from `.env` file
  - Restart policy: `unless-stopped`
- `packages/server/.dockerignore`:
  - Ignore `node_modules`, `src`, `tsconfig.json`, etc. (only ship built code)
- `packages/server/README.md`:
  - Deployment instructions
  - Initial setup steps (build, env config, password hash)
  - Docker commands (build, start, stop, logs, backup)

**Acceptance:**
- Can run `docker-compose build` and image builds successfully
- Can run `docker-compose up -d` and server starts in container
- Can access server at `http://localhost:3000`
- Database persists in `./data/titrate.db` on host
- Stopping and restarting container preserves data
- Environment variables are loaded from `.env` file

---

## Task 14: Client Integration — Auth Service

Build authentication service in web client to communicate with server.

**Deliverables:**
- `packages/web/src/services/auth.ts`:
  - `setAuthToken(token: string): void` — stores in localStorage
  - `getAuthToken(): string | null` — retrieves from localStorage
  - `clearAuthToken(): void` — removes from localStorage
  - `registerDevice(serverUrl: string, deviceName: string, password: string): Promise<string>`:
    - POST to `/api/auth/register`
    - Stores returned token
    - Returns deviceId
  - `isAuthenticated(): boolean` — checks if token exists
- `packages/web/src/services/config.ts`:
  - `getServerUrl(): string` — reads from localStorage or returns default
  - `setServerUrl(url: string): void` — stores in localStorage
- Settings page updated:
  - Add "Sync" section with server URL input
  - Add "Register Device" button (prompts for password)
  - Show "Device registered" status with device name

**Acceptance:**
- Can set server URL in settings
- Can register device (enter password, click register)
- Token is stored in localStorage
- `isAuthenticated()` returns true after registration
- Server URL persists across page refreshes

---

## Task 15: Client Integration — Sync Service

Build sync service in web client to push/pull data.

**Deliverables:**
- `packages/web/src/services/sync.ts`:
  - `syncPull(since?: number): Promise<SyncData>`:
    - GET from `/api/sync/pull?since={since}`
    - Includes `Authorization: Bearer {token}` header
    - Returns server response
  - `syncPush(data: SyncData): Promise<void>`:
    - POST to `/api/sync/push` with entry data
    - Includes `Authorization: Bearer {token}` header
  - `performFullSync(): Promise<void>`:
    - Reads `lastSyncTime` from settings
    - Calls `syncPull(lastSyncTime)`
    - Merges received entries into local DB (using `upsertEntry` logic)
    - Collects local changes since `lastSyncTime`
    - Calls `syncPush(localChanges)`
    - Updates `lastSyncTime` to `serverTime`
- `packages/web/src/db/operations.ts` updated:
  - `getEntriesSince(since: number): Entry[]` — for collecting local changes
  - `upsertEntry(entry: Entry): void` — same LWW logic as server (reuse if already exists)

**Acceptance:**
- Can call `performFullSync()` and see logs/network requests
- Entries created on web client are pushed to server
- Entries on server are pulled to web client
- `lastSyncTime` setting updates after successful sync
- Sync works bidirectionally (create on device A, see on device B)

---

## Task 16: Client Integration — Sync UI

Build sync settings UI to show device list and sync status.

**Deliverables:**
- `packages/web/src/features/sync/SyncSettings.tsx` + CSS module:
  - Server URL input (editable)
  - Device registration section:
    - If not registered: show password input + "Register Device" button
    - If registered: show device name + "Registered ✓"
  - Manual sync button: "Sync Now" (calls `performFullSync()`)
  - Last sync timestamp: "Last synced: 2 minutes ago" (from `lastSyncTime` setting)
  - Sync status indicator:
    - Green checkmark + "Synced" (if no pending changes and last sync < 10 min ago)
    - Yellow warning + "Sync pending" (if pending changes or last sync > 10 min ago)
    - Red error + "Sync failed: {error}" (if last sync attempt failed)
  - Device list:
    - Fetch from `/api/devices`
    - Show device name, last sync time, "Remove" button (for non-current devices)
    - Current device highlighted
- Route: `/settings/sync` (linked from Settings page)

**Acceptance:**
- Can register device from sync settings page
- Can see current device and other devices in list
- Can manually trigger sync and see status update
- Can remove/revoke other devices
- Last sync timestamp updates after successful sync

---

## Task 17: Client Integration — Background Sync

Implement automatic background sync when app is open.

**Deliverables:**
- `packages/web/src/services/sync.ts` updated:
  - `startBackgroundSync(): void`:
    - Sets up `setInterval` to call `performFullSync()` every 5 minutes
    - Only syncs if `navigator.onLine` is true
    - Catches and logs errors (doesn't crash app)
  - `stopBackgroundSync(): void` — clears interval
- `packages/web/src/App.tsx` updated:
  - Call `startBackgroundSync()` on mount if authenticated
  - Call `stopBackgroundSync()` on unmount
- Optional: Use Visibility API to pause sync when tab is hidden

**Acceptance:**
- Sync runs automatically every 5 minutes when app is open
- Sync doesn't run when offline
- Creating an entry triggers immediate sync (or waits for next interval)
- Sync continues in background as long as tab is open

---

## Task 18: End-to-End Testing

Manually test the complete sync flow across multiple devices.

**Test Scenarios:**
1. **Device Registration:**
   - Register device A with password
   - Verify device appears in server database
   - Register device B with same password
   - Verify both devices appear in `/api/devices`

2. **Sync Flow:**
   - Create medication entry on device A
   - Trigger sync on device A
   - Verify entry appears in server database
   - Open device B, trigger sync
   - Verify entry appears on device B

3. **Conflict Resolution:**
   - Edit same entry on both devices while offline
   - Sync device A (timestamp T1)
   - Sync device B (timestamp T2, where T2 > T1)
   - Verify device B's version wins (last-write-wins)

4. **Soft Delete:**
   - Delete entry on device A
   - Verify entry has `deletedAt` timestamp
   - Sync device A
   - Sync device B
   - Verify entry is marked deleted on device B

5. **Hard Delete Cleanup:**
   - Ensure all devices have synced past deletion
   - Run cleanup manually
   - Verify entry is removed from server database

6. **Device Revocation:**
   - Revoke device B from device A
   - Attempt to sync device B
   - Verify 401 Unauthorized response

**Acceptance:**
- All scenarios pass
- No data loss
- Conflict resolution works as expected
- Cleanup removes entries only after all devices have synced

---

## Task Dependency Graph

```
Server Tasks (1-18):

Task 1 (Scaffolding)
  └─► Task 2 (Database Schema)
       ├─► Task 3 (Auth Utils)
       │    └─► Task 4 (Auth Routes)
       │         └─► Task 8 (Device Management)
       └─► Task 5 (DB Operations)
            ├─► Task 6 (Sync Pull)
            └─► Task 7 (Sync Push)
                 └─► Task 9 (Cleanup Service)

Task 10 (Static Files) — after Task 1
Task 11 (Security) — after Task 1
Task 12 (Logging) — after Task 1

Task 13 (Docker) — after all server tasks (1-12)

Client Integration (14-18):
Task 14 (Client Auth) — after Task 4
Task 15 (Client Sync) — after Tasks 6, 7
Task 16 (Sync UI) — after Tasks 14, 15
Task 17 (Background Sync) — after Task 15
Task 18 (E2E Testing) — after all tasks
```

---

## Post-Implementation Checklist

After completing all tasks, verify:

- [ ] Server builds without errors
- [ ] Docker image builds and runs
- [ ] Database initializes on first run
- [ ] Can register device via web client
- [ ] Can sync entries bidirectionally
- [ ] Last-write-wins conflict resolution works
- [ ] Soft deletes propagate across devices
- [ ] Hard delete cleanup removes entries after all devices sync
- [ ] Device revocation prevents further syncs
- [ ] Background sync runs every 5 minutes
- [ ] Server logs requests and errors
- [ ] Security headers are present (CSP, etc.)
- [ ] Rate limiting works on auth endpoints
- [ ] Database file persists across container restarts
- [ ] No SQL injection vulnerabilities
- [ ] No secrets in client code (only JWT token in localStorage)

---

## Future Enhancements (Phase 4+)

These are out of scope for Phase 3 but documented here for future reference:

1. **Selective Sync:** Allow user to choose which metric types to sync
2. **Compression:** Enable SQLite compression or gzip entry data
3. **End-to-End Encryption:** Encrypt entries client-side before syncing
4. **Conflict UI:** Show merge UI for rare conflicts (instead of auto-resolve)
5. **Wearable Ingest API:** Add `/api/ingest` endpoint for direct wearable data
6. **Audit Log:** Track all modifications with device attribution
7. **Multi-User Support:** Separate databases per user account
8. **Web Push Notifications:** Notify devices of new data via Push API
9. **Backup Automation:** Automated backup script with retention policy
10. **Health Checks:** `/health` endpoint for monitoring

---

## Conclusion

Following these tasks sequentially will produce a fully functional sync server for Titrate. Each task is atomic and testable, ensuring steady progress toward the complete implementation. The server will be secure, performant, and operationally simple — suitable for running on modest home server hardware for years without intervention.
