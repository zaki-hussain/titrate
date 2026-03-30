# Titrate Server — Architecture & Design

## Overview

The Titrate sync server is a lightweight Node.js service that enables multi-device synchronization for the Titrate PWA. It stores health metric entries in SQLite and provides a REST API for clients to push and pull data changes.

**Core principles:**
- Single-user, multi-device sync
- Privacy-first: runs on user's home network, no cloud dependency
- Minimal resource footprint: suitable for old laptop hardware
- Operationally simple: one process, one database file, one port
- Isolated execution: runs in Docker for security and portability

---

## Technology Stack

| Component | Choice | Rationale |
|---|---|---|
| **Runtime** | Node.js 22 LTS | Matches client tooling, excellent TypeScript support, mature ecosystem |
| **Web Framework** | Fastify 5.x | Fastest Node.js framework, built-in JSON schema validation, TypeScript-first |
| **Database** | SQLite (better-sqlite3) | Single-file database, zero-config, synchronous API (simpler than async), excellent performance for single-user workloads |
| **Authentication** | JWT tokens with device registration | Industry-standard, stateless, allows per-device revocation |
| **Containerization** | Docker + Docker Compose | Process isolation, consistent deployment, easy backup/restore |
| **Static File Serving** | Fastify static plugin | Serve the PWA frontend from same process |

---

## Server Architecture

### High-Level Components

```
┌─────────────────────────────────────────────────┐
│                 Docker Container                 │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │         Fastify HTTP Server (port 3000)    │ │
│  │                                            │ │
│  │  ├─ Static File Handler                   │ │
│  │  │   └─ Serves /dist/* (PWA frontend)     │ │
│  │  │                                         │ │
│  │  ├─ API Router (/api/*)                   │ │
│  │  │   ├─ POST /api/auth/register           │ │
│  │  │   ├─ POST /api/auth/login              │ │
│  │  │   ├─ GET  /api/sync/pull               │ │
│  │  │   ├─ POST /api/sync/push               │ │
│  │  │   ├─ GET  /api/devices                 │ │
│  │  │   ├─ DELETE /api/devices/:deviceId     │ │
│  │  │   └─ POST /api/sync/cleanup            │ │
│  │  │                                         │ │
│  │  └─ Authentication Middleware              │ │
│  │      └─ JWT verification on protected routes│ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │         SQLite Database                     │ │
│  │         /data/titrate.db                    │ │
│  │                                            │ │
│  │  Tables:                                   │ │
│  │  - entries (health data)                   │ │
│  │  - devices (registered clients)            │ │
│  │  - catalog tables (medication metadata)    │ │
│  │  - settings (server config)                │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
└─────────────────────────────────────────────────┘
         ↑
         │ (VPN/LAN access only)
         │
    ┌────┴─────┐
    │  Clients │
    └──────────┘
```

### Directory Structure

```
packages/server/
├── src/
│   ├── index.ts                 # Server entry point, Fastify app setup
│   ├── config.ts                # Environment variable loading & validation
│   ├── db/
│   │   ├── database.ts          # SQLite connection & schema
│   │   ├── migrations.ts        # Database version migrations
│   │   └── operations.ts        # CRUD operations for entries/devices
│   ├── routes/
│   │   ├── auth.ts              # Authentication endpoints
│   │   ├── sync.ts              # Sync pull/push endpoints
│   │   └── devices.ts           # Device management endpoints
│   ├── middleware/
│   │   └── auth.ts              # JWT verification middleware
│   ├── services/
│   │   ├── sync.ts              # Sync logic (conflict resolution, soft delete handling)
│   │   └── cleanup.ts           # Hard delete cleanup based on device sync state
│   └── types/
│       └── index.ts             # Shared types (extend from ../web/src/types)
├── Dockerfile                   # Container image definition
├── docker-compose.yml           # Service orchestration
├── .env.example                 # Example environment variables
├── package.json
└── tsconfig.json
```

---

## Authentication & Security

### Authentication Model: Device-Specific JWT Tokens

**Why JWT?**
- Industry standard for stateless authentication
- Self-contained: server doesn't need session storage
- Can include device metadata in claims
- Easy to verify with standard libraries

**Flow:**

1. **Initial Setup (one-time):**
   - Server generates a **master secret** (stored in `.env` as `AUTH_SECRET`)
   - User sets a **registration password** (stored hashed in SQLite `settings` table)

2. **Device Registration:**
   ```
   Client                         Server
      │                              │
      ├─ POST /api/auth/register ───►│
      │  {                           │
      │    deviceName: "Phone",      │
      │    password: "user-pwd"      │  ← Validates password
      │  }                           │  ← Generates device ID (UUID)
      │                              │  ← Creates device record in DB
      │◄──── JWT token ──────────────┤  ← Issues JWT with deviceId claim
      │                              │
      │  Stores JWT in               │
      │  localStorage                │
   ```

3. **Subsequent Requests:**
   ```
   Client                         Server
      │                              │
      ├─ GET /api/sync/pull ────────►│
      │  Authorization: Bearer <JWT> │  ← Verifies JWT signature
      │                              │  ← Extracts deviceId from claims
      │◄──── Sync data ──────────────┤  ← Updates device.lastSyncAt
   ```

4. **Device Revocation:**
   - User can delete a device from the devices list in the web UI
   - Server marks device as inactive in DB
   - JWT tokens for that device are rejected on verification (check device.active status)

### JWT Claims Structure

```json
{
  "deviceId": "uuid-v4",
  "deviceName": "John's Phone",
  "iat": 1234567890,
  "exp": null  // No expiration - tokens are long-lived, revoked via DB
}
```

### Token Storage in Web Client

**Where to store JWT: localStorage**

**Rationale:**
- **localStorage** is the standard approach for JWT tokens in SPAs
- While vulnerable to XSS, this is mitigated by:
  - No third-party scripts (PWA is self-contained)
  - CSP headers restricting inline scripts
  - React's built-in XSS protection (escapes by default)
- **httpOnly cookies** would be more secure, but:
  - Complicate CORS setup for API requests
  - Don't work well with PWA offline-first model
  - Require server-side session management (defeats JWT statelessness)

**Implementation:**
```typescript
// packages/web/src/services/auth.ts
export function setAuthToken(token: string): void {
  localStorage.setItem('titrate_auth_token', token);
}

export function getAuthToken(): string | null {
  return localStorage.getItem('titrate_auth_token');
}

export function clearAuthToken(): void {
  localStorage.removeItem('titrate_auth_token');
}
```

**Security measures:**
1. **Content Security Policy (CSP):** Server sends strict CSP headers to prevent XSS
2. **Token rotation (future):** Could add refresh tokens if needed, but not in v1
3. **Device fingerprinting (optional):** Could validate device characteristics in JWT claims

### Server Security Hardening

1. **Rate Limiting:**
   - `@fastify/rate-limit` plugin: 100 requests/minute per IP
   - Auth endpoints: 5 attempts/hour per IP (prevent brute force)

2. **Helmet Headers:**
   - `@fastify/helmet` for security headers (CSP, X-Frame-Options, etc.)

3. **CORS:**
   - Only if needed (shouldn't be, since server serves the frontend too)
   - If enabled: whitelist only localhost origins

4. **Input Validation:**
   - Fastify JSON schema validation on all POST/PUT endpoints
   - Sanitize device names (max length, alphanumeric + spaces only)

5. **SQL Injection Prevention:**
   - better-sqlite3 with prepared statements (parameterized queries)
   - Never concatenate user input into SQL strings

---

## Database Schema

### Tables

#### `entries`
Mirrors client-side Dexie schema exactly:

```sql
CREATE TABLE entries (
  id TEXT PRIMARY KEY,                 -- UUID v4
  type TEXT NOT NULL,                  -- metric type
  occurredAt INTEGER NOT NULL,         -- Unix ms timestamp
  createdAt INTEGER NOT NULL,          -- Unix ms timestamp
  updatedAt INTEGER NOT NULL,          -- Unix ms timestamp
  deletedAt INTEGER,                   -- Unix ms timestamp (soft delete)
  syncedAt INTEGER,                    -- Not used on server
  occurredAtPrecision TEXT,            -- "exact" | "approximate" | "estimated"
  data TEXT NOT NULL                   -- JSON-serialized data field
);

CREATE INDEX idx_entries_type_occurred ON entries(type, occurredAt);
CREATE INDEX idx_entries_updated ON entries(updatedAt);
CREATE INDEX idx_entries_deleted ON entries(deletedAt) WHERE deletedAt IS NOT NULL;
```

#### `devices`
Registered client devices:

```sql
CREATE TABLE devices (
  id TEXT PRIMARY KEY,                 -- UUID v4
  name TEXT NOT NULL,                  -- User-provided device name
  registeredAt INTEGER NOT NULL,       -- Unix ms timestamp
  lastSyncAt INTEGER NOT NULL,         -- Unix ms timestamp of last successful sync
  active INTEGER NOT NULL DEFAULT 1    -- 1 = active, 0 = revoked
);

CREATE INDEX idx_devices_active ON devices(active);
CREATE INDEX idx_devices_last_sync ON devices(lastSyncAt);
```

#### `medCatalogTypes`, `medCatalogBrands`, `medCatalogDosages`
Legacy medication catalog tables (same schema as client):

```sql
CREATE TABLE medCatalogTypes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sortOrder INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

-- ... (similar for brands and dosages)
```

#### `customDrugs`
User-added PK drug profiles (Phase 1b):

```sql
CREATE TABLE customDrugs (
  id TEXT PRIMARY KEY,
  molecule TEXT NOT NULL,
  releaseType TEXT NOT NULL,
  data TEXT NOT NULL                   -- JSON-serialized Drug object
);
```

#### `mealTemplates`
Saved meal templates (Phase 1b):

```sql
CREATE TABLE mealTemplates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  data TEXT NOT NULL                   -- JSON-serialized template fields
);
```

#### `settings`
Server configuration (key-value store):

```sql
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL                  -- JSON-serialized value
);

-- Example rows:
-- ('registration_password_hash', 'bcrypt-hash')
-- ('server_version', '1.0.0')
```

### Database Initialization

On first startup:
1. Create all tables if they don't exist
2. Seed `settings` table with default values
3. Prompt user (via logs) to set registration password via CLI or API

---

## Sync Protocol

### Pull Endpoint: `GET /api/sync/pull`

**Query Parameters:**
- `since` (optional): Unix ms timestamp — only return entries modified after this time
- `types` (optional): Comma-separated list of table names to sync (default: all)

**Response:**
```json
{
  "entries": [
    {
      "id": "uuid",
      "type": "medication",
      "occurredAt": 1234567890000,
      "createdAt": 1234567890000,
      "updatedAt": 1234567891000,
      "deletedAt": null,
      "data": { "drugName": "Concerta", "dose": 36, ... }
    },
    ...
  ],
  "medCatalogTypes": [...],
  "medCatalogBrands": [...],
  "medCatalogDosages": [...],
  "customDrugs": [...],
  "mealTemplates": [...],
  "serverTime": 1234567899000
}
```

**Logic:**
1. Verify JWT, extract `deviceId`
2. If `since` is provided: `WHERE updatedAt > ?`
3. Include soft-deleted entries (where `deletedAt IS NOT NULL`)
4. Update `devices.lastSyncAt` to current server time
5. Return all matching rows + current server time for next sync

**Edge Cases:**
- First sync (`since` = null): return all entries
- Soft-deleted entries: client applies deletions locally after reconciling

---

### Push Endpoint: `POST /api/sync/push`

**Request Body:**
```json
{
  "entries": [
    {
      "id": "uuid",
      "type": "medication",
      "occurredAt": 1234567890000,
      "createdAt": 1234567890000,
      "updatedAt": 1234567891000,
      "deletedAt": null,
      "data": { "drugName": "Concerta", "dose": 36, ... }
    },
    ...
  ],
  "medCatalogTypes": [...],
  "medCatalogBrands": [...],
  "medCatalogDosages": [...],
  "customDrugs": [...],
  "mealTemplates": [...]
}
```

**Response:**
```json
{
  "accepted": 42,
  "conflicts": [],
  "serverTime": 1234567899000
}
```

**Logic:**
1. Verify JWT, extract `deviceId`
2. For each entry in the payload:
   - Check if entry exists on server
   - **If not exists:** INSERT
   - **If exists:** Compare `updatedAt` timestamps
     - If `client.updatedAt > server.updatedAt`: UPDATE (last-write-wins)
     - If `client.updatedAt <= server.updatedAt`: SKIP (server version is newer)
3. Update `devices.lastSyncAt` to current server time
4. Return count of accepted entries

**Conflict Resolution:**
- **Last-Write-Wins (LWW):** Entry with most recent `updatedAt` wins
- **Field-level conflicts don't exist:** Each entry is atomic (no field-level merging)
- **Why this works:** User is aware of the most recent edit they made on the device they're currently using. If they edited on Device A, then later on Device B, Device B's changes should win.

**Soft Delete Handling:**
- If client pushes `deletedAt` timestamp: server updates the entry with `deletedAt`
- Server does NOT immediately hard-delete (see Cleanup section below)

---

## Device Management

### List Devices: `GET /api/devices`

**Response:**
```json
{
  "devices": [
    {
      "id": "uuid",
      "name": "John's Phone",
      "registeredAt": 1234567890000,
      "lastSyncAt": 1234567899000,
      "active": true
    },
    ...
  ],
  "currentDeviceId": "uuid"  // Extracted from JWT
}
```

**UI Integration:**
- Display in Settings → Sync section
- Show "Last synced: X minutes ago" for each device
- Button to revoke/remove inactive devices

---

### Revoke Device: `DELETE /api/devices/:deviceId`

**Logic:**
1. Verify JWT, extract requesting `deviceId`
2. Set `devices.active = 0` for target `deviceId`
3. (Optional) Prevent device from revoking itself (safety measure)

**Effect:**
- Subsequent sync requests from revoked device are rejected (401 Unauthorized)
- Device data is not deleted — can be re-registered with new JWT if needed

---

## Hard Delete Cleanup

### Cleanup Endpoint: `POST /api/sync/cleanup`

**Purpose:** Remove soft-deleted entries that all active devices have synced past.

**Logic:**
1. Find minimum `lastSyncAt` among all active devices: `min_sync_time`
2. Hard delete entries where:
   - `deletedAt IS NOT NULL`
   - `deletedAt < min_sync_time`
3. Return count of deleted rows

**Trigger:**
- Called automatically by server (background task, runs every 24 hours)
- Can be manually triggered via API (admin endpoint, no auth required if behind VPN)

**Safety:**
- Only deletes if ALL active devices have synced past the deletion timestamp
- Inactive devices are ignored (assumed lost/abandoned)

**Implementation:**
```typescript
async function performHardDeleteCleanup(): Promise<number> {
  // Get minimum lastSyncAt from active devices
  const minSyncTime = db.prepare(`
    SELECT MIN(lastSyncAt) as minSync
    FROM devices
    WHERE active = 1
  `).get().minSync;

  if (!minSyncTime) {
    return 0; // No active devices, skip cleanup
  }

  // Hard delete entries where deletedAt < minSyncTime
  const result = db.prepare(`
    DELETE FROM entries
    WHERE deletedAt IS NOT NULL
      AND deletedAt < ?
  `).run(minSyncTime);

  return result.changes;
}
```

---

## Client Integration

### Web Client Changes Required

#### 1. **Auth Service** (`packages/web/src/services/auth.ts`)
```typescript
export interface AuthConfig {
  serverUrl: string;  // e.g., "http://homeserver.local:3000"
  deviceName: string;
}

export async function registerDevice(
  config: AuthConfig,
  password: string
): Promise<string> {
  const response = await fetch(`${config.serverUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceName: config.deviceName,
      password: password
    })
  });

  if (!response.ok) {
    throw new Error('Registration failed');
  }

  const { token } = await response.json();
  setAuthToken(token);
  return token;
}
```

#### 2. **Sync Service** (`packages/web/src/services/sync.ts`)
```typescript
export async function syncPull(since?: number): Promise<SyncData> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const url = new URL(`${getServerUrl()}/api/sync/pull`);
  if (since) {
    url.searchParams.set('since', since.toString());
  }

  const response = await fetch(url.toString(), {
    headers: { 'Authorization': `Bearer ${token}` }
  });

  if (!response.ok) {
    throw new Error('Sync pull failed');
  }

  return response.json();
}

export async function syncPush(data: SyncData): Promise<void> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${getServerUrl()}/api/sync/push`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    throw new Error('Sync push failed');
  }
}
```

#### 3. **Sync UI Component** (`packages/web/src/features/sync/SyncSettings.tsx`)

**Display:**
- Server URL (editable)
- Current device name
- Last successful sync timestamp
- Sync button (manual trigger)
- Device list with last sync times
- Remove device button (for each non-current device)

**Sync Status Indicator:**
- Green checkmark + "Synced 2 minutes ago"
- Yellow warning + "Sync pending" (if offline changes exist)
- Red error + "Sync failed: [error message]"

#### 4. **Background Sync**

Use `setInterval` or Web Periodic Background Sync API:
```typescript
// Auto-sync every 5 minutes when app is open
setInterval(async () => {
  if (navigator.onLine) {
    await performFullSync();
  }
}, 5 * 60 * 1000);
```

---

## Deployment

### Docker Setup

**Dockerfile:**
```dockerfile
FROM node:22-alpine

WORKDIR /app

# Install dependencies
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile --prod

# Copy server code
COPY dist/ ./dist/

# Copy pre-built frontend
COPY ../web/dist/ ./public/

# Expose port
EXPOSE 3000

# Run server
CMD ["node", "dist/index.js"]
```

**docker-compose.yml:**
```yaml
version: '3.8'

services:
  titrate-server:
    build: .
    container_name: titrate-server
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./data:/data          # SQLite database persistence
    environment:
      - NODE_ENV=production
      - PORT=3000
      - DATA_DIR=/data
      - AUTH_SECRET=${AUTH_SECRET}
      - REGISTRATION_PASSWORD_HASH=${REGISTRATION_PASSWORD_HASH}
    networks:
      - titrate-network

networks:
  titrate-network:
    driver: bridge
```

**.env.example:**
```bash
# Server Configuration
PORT=3000
DATA_DIR=/data

# Authentication
AUTH_SECRET=your-secret-key-here-min-32-chars
REGISTRATION_PASSWORD_HASH=bcrypt-hash-here

# Logging
LOG_LEVEL=info
```

### Initial Setup Commands

```bash
# 1. Build the web client
cd packages/web
pnpm build

# 2. Build the server
cd ../server
pnpm build

# 3. Set up environment
cp .env.example .env
# Edit .env and set AUTH_SECRET (generate with: openssl rand -base64 32)

# 4. Generate registration password hash
node dist/scripts/hash-password.js "your-chosen-password"
# Copy hash to .env REGISTRATION_PASSWORD_HASH

# 5. Start server
docker-compose up -d

# 6. Check logs
docker-compose logs -f
```

### Backup Strategy

**Automated Backup Script:**
```bash
#!/bin/bash
# backup.sh - Run daily via cron

BACKUP_DIR="/backups/titrate"
DATE=$(date +%Y-%m-%d)

# Stop server gracefully
docker-compose stop

# Copy database file
cp ./data/titrate.db "$BACKUP_DIR/titrate-$DATE.db"

# Restart server
docker-compose start

# Keep last 30 days of backups
find "$BACKUP_DIR" -name "titrate-*.db" -mtime +30 -delete
```

**Manual Backup:**
```bash
docker-compose exec titrate-server sqlite3 /data/titrate.db ".backup /data/backup.db"
docker cp titrate-server:/data/backup.db ./titrate-backup-$(date +%Y%m%d).db
```

---

## Performance Considerations

### Expected Load
- Single user, 3-5 devices
- ~10-50 entries per day
- Sync operations: ~10-20 per day per device
- Database size after 1 year: ~5-10 MB

### Optimization Strategies
1. **SQLite WAL mode:** Better concurrency, faster writes
2. **Prepared statement caching:** Reuse compiled SQL queries
3. **Gzip compression:** Compress JSON responses (Fastify plugin)
4. **Index optimization:** Indexes on `updatedAt`, `deletedAt`, and compound `[type, occurredAt]`

### Resource Requirements
- **RAM:** 128 MB (Node.js + SQLite in-memory cache)
- **CPU:** Minimal (< 1% on idle, < 5% during sync)
- **Disk:** 100 MB (code + database), grows ~5-10 MB/year
- **Network:** < 1 KB/request (gzipped JSON)

---

## Error Handling

### Client-Side Error Handling
```typescript
try {
  await syncPull();
} catch (error) {
  if (error.status === 401) {
    // Token invalid/expired - re-register device
    clearAuthToken();
    showReauthPrompt();
  } else if (error.status === 409) {
    // Conflict (shouldn't happen with LWW, but handle gracefully)
    showConflictWarning();
  } else {
    // Network error or server unavailable
    showOfflineWarning();
    retryLater();
  }
}
```

### Server-Side Error Logging
- Use `pino` logger (Fastify's default)
- Log levels: ERROR (always), WARN (important), INFO (lifecycle), DEBUG (dev only)
- Rotate logs daily, keep last 7 days

---

## Security Checklist

- [x] JWT tokens with device-specific claims
- [x] Device registration with password protection
- [x] Device revocation capability
- [x] Rate limiting on auth endpoints
- [x] SQL injection prevention (prepared statements)
- [x] Input validation (JSON schema)
- [x] Security headers (Helmet)
- [x] CSP headers for XSS prevention
- [x] HTTPS recommended (via reverse proxy like Caddy/nginx)
- [x] Token stored in localStorage (acceptable trade-off for PWA)
- [x] No secrets in client code (only JWT token, which is revocable)

---

## Future Enhancements (Out of Scope for Phase 3)

1. **End-to-End Encryption:** Encrypt entry data client-side before syncing
2. **Conflict UI:** Show merge UI for rare conflicts (currently auto-resolves)
3. **Selective Sync:** Let user choose which metric types to sync
4. **Compression:** Compress entry data before storing (SQLite compression extension)
5. **Multi-User:** Support multiple user accounts on same server (separate databases)
6. **Web Push Notifications:** Notify devices of new data (via Push API)
7. **Audit Log:** Track all data modifications with device attribution

---

## Appendix: Sync Flow Diagram

```
┌─────────┐                            ┌─────────┐
│ Device  │                            │  Server │
│    A    │                            │         │
└────┬────┘                            └────┬────┘
     │                                      │
     │  1. User logs new entry              │
     │     (medication @ 8:00 AM)           │
     │                                      │
     │  2. Entry saved to local IndexedDB   │
     │     (updatedAt = T1)                 │
     │                                      │
     │  3. Background sync triggers         │
     ├── POST /api/sync/push ──────────────►│
     │   { entries: [...] }                 │
     │                                      │  4. Server receives entry
     │                                      │     - Checks JWT (valid)
     │                                      │     - Compares updatedAt
     │                                      │     - Inserts into SQLite
     │                                      │     - Updates device.lastSyncAt
     │                                      │
     │◄─────── { accepted: 1 } ─────────────┤
     │                                      │
     │  5. Device A marks entry as synced   │
     │                                      │
     │                                      │
     │                                      │
┌────┴────┐                                 │
│ Device  │                                 │
│    B    │                                 │
└────┬────┘                                 │
     │                                      │
     │  6. Device B opens app              │
     ├── GET /api/sync/pull?since=T0 ──────►│
     │   Authorization: Bearer <token>      │
     │                                      │  7. Server queries entries
     │                                      │     WHERE updatedAt > T0
     │                                      │     (includes new medication)
     │                                      │
     │◄─── { entries: [...], serverTime } ──┤
     │                                      │
     │  8. Device B receives entry          │
     │     - Checks if exists locally       │
     │     - Compares updatedAt             │
     │     - Inserts into IndexedDB         │
     │                                      │
     │  9. UI updates with new entry        │
     │                                      │
```

---

## Conclusion

This architecture provides a robust, secure, and maintainable sync solution for Titrate. By leveraging industry-standard patterns (JWT, REST, SQLite) and keeping the design simple, we ensure the server can run reliably on modest hardware with minimal operational overhead.

The device-specific JWT approach allows granular revocation while maintaining stateless authentication. The last-write-wins conflict resolution is appropriate for the single-user, multi-device use case. Soft deletes with deferred hard deletion ensure no data is lost until all devices have synced.

All design decisions prioritize simplicity and reliability over premature optimization — the server should "just work" for years without intervention.
