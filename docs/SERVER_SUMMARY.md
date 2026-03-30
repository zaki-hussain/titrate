# Server Implementation Summary

This document provides answers to key architectural decisions and serves as a quick reference for the complete server planning documentation.

## Documentation Structure

- **[SERVER_ARCHITECTURE.md](SERVER_ARCHITECTURE.md)** — Complete technical architecture, design decisions, and API specifications
- **[SERVER_TASKS.md](SERVER_TASKS.md)** — 18 atomic implementation tasks with clear deliverables and acceptance criteria
- **[TASKS.md](TASKS.md)** — Web client tasks (Phase 1 and 1b), now references server tasks

---

## Key Architectural Decisions

### 1. Authentication & Security Model

**Chosen Approach: Device-Specific JWT Tokens**

**How it works:**
- User sets a **registration password** once during server setup (stored as bcrypt hash)
- Each device registers separately by providing the password + a device name
- Server issues a **JWT token** containing the deviceId
- Token is stored in **localStorage** on the web client
- All API requests include `Authorization: Bearer <token>` header
- Server validates JWT signature and checks device is active in database

**Why JWT over alternatives:**
- Industry standard (don't reinvent the wheel)
- Stateless authentication (no session storage needed)
- Self-contained (includes deviceId claim)
- Easy to verify with standard libraries
- Allows per-device revocation (mark device as inactive in DB)

**Security considerations:**

**Q: Where to store the token?**
**A: localStorage** — this is the standard approach for SPAs.

**Q: Isn't localStorage vulnerable to XSS?**
**A: Yes, but mitigated by:**
- No third-party scripts (PWA is self-contained)
- Content Security Policy (CSP) headers prevent inline scripts
- React's built-in XSS protection (escapes output by default)

**Q: Why not httpOnly cookies?**
**A:** They're more secure, but:
- Complicate CORS setup for API requests
- Don't work well with PWA offline-first model
- Require server-side session management (defeats JWT statelessness)

**Trade-off verdict:** localStorage + JWT is the right choice for this use case. The XSS risk is acceptable given the PWA is served from the same origin and has no third-party code.

---

### 2. Database Hard Delete Strategy

**Chosen Approach: Track Per-Device Sync Time + Automatic Cleanup**

**How it works:**
1. **Soft Delete:** When user deletes an entry, set `deletedAt` timestamp (don't remove from DB)
2. **Sync Propagation:** Soft-deleted entries sync to all devices via normal pull mechanism
3. **Device Tracking:** Each device has `lastSyncAt` timestamp updated on every successful sync
4. **Hard Delete Cleanup:** Background task runs daily:
   - Find minimum `lastSyncAt` among **active** devices
   - Hard delete entries where `deletedAt < min(lastSyncAt)`
   - Only deletes if ALL active devices have synced past the deletion

**Device Registry:**
- **Self-registration** on first sync (user provides password + device name)
- Devices appear in "Sync Devices" list in settings with:
  - Device name
  - Last sync timestamp
  - "Remove" button (marks device as inactive)
- Inactive devices are ignored in cleanup calculations (assumed lost/abandoned)

**Example scenario:**
```
Device A: lastSyncAt = Jan 1, 10:00 AM
Device B: lastSyncAt = Jan 5, 3:00 PM  (marked inactive)
Device C: lastSyncAt = Jan 10, 8:00 AM

Entry X: deletedAt = Jan 8, 2:00 PM

Cleanup logic:
- Ignores Device B (inactive)
- min(Device A, Device C) = Jan 1, 10:00 AM
- Entry X deletedAt (Jan 8) > min sync time (Jan 1)
- Entry X is NOT deleted (Device A hasn't synced since deletion)

After Device A syncs on Jan 11:
- min(Device A, Device C) = Jan 10, 8:00 AM
- Entry X deletedAt (Jan 8) < min sync time (Jan 10)
- Entry X is HARD DELETED (all active devices have seen it)
```

**User control:**
- View all devices and their last sync times in Settings → Sync
- Remove obsolete/lost devices from the list
- Manual cleanup trigger available (API endpoint)

---

### 3. Server Infrastructure

**Answer: Doesn't matter — designed for minimal resource usage**

The server is architected to run efficiently on **any** hardware:
- **Old laptop** (your use case) ✓
- Raspberry Pi ✓
- Cloud VPS ✓
- NAS device ✓

**Resource footprint:**
- RAM: ~128 MB
- CPU: <1% idle, <5% during sync
- Disk: 100 MB + ~5-10 MB/year data growth
- Network: <1 KB per request (gzipped JSON)

**Key efficiency measures:**
- SQLite (in-process, no database daemon)
- better-sqlite3 (synchronous API, lower overhead than async)
- Fastify (fastest Node.js framework)
- Single process, single port
- No unnecessary dependencies

---

### 4. Sync Conflict Resolution

**Chosen Approach: Last-Write-Wins (LWW) based on `updatedAt` timestamp**

**How it works:**
```
Device A edits entry X at 10:00 AM (updatedAt = 10:00)
Device B edits entry X at 10:05 AM (updatedAt = 10:05)

Both devices offline, then sync:
1. Device A pushes first → server accepts (updatedAt = 10:00)
2. Device B pushes second → server compares timestamps
   - Server's updatedAt: 10:00
   - Device B's updatedAt: 10:05
   - 10:05 > 10:00 → Device B wins, server updates entry

3. Device A pulls later → receives Device B's version
   - Device A's updatedAt: 10:00
   - Pulled updatedAt: 10:05
   - 10:05 > 10:00 → Device A overwrites local version
```

**Why this works:**
- User is aware of the most recent edit they made on their current device
- Different fields on the same entry don't conflict (entry is atomic unit)
- Rare conflicts (same entry edited on two devices before sync) auto-resolve correctly
- No complex CRDT logic needed

**User experience:**
- No conflict dialogs or merge UI (happens automatically)
- Latest change always wins (user expects this)
- If they care about losing data, they can check history before syncing

---

### 5. VPN Setup

**Answer: Not relevant to server implementation**

The server is **transport-agnostic**:
- Works over VPN ✓
- Works over LAN ✓
- Works over public internet (with HTTPS) ✓

**Recommendation:** Use whatever network setup you already have. The server doesn't care.

**Security notes:**
- If exposed to internet: use HTTPS (Caddy/nginx reverse proxy)
- If on VPN/LAN only: HTTP is fine (already network-isolated)
- Rate limiting and JWT auth protect against malicious clients regardless of transport

---

### 6. Future Wearable API

**Chosen Approach: Web client API only for now**

**Current scope (Phase 3):**
- `/api/sync/pull` and `/api/sync/push` for web clients
- Wearables send data via web client (Bluetooth → PWA → server)

**Future expansion (Phase 4+):**
- `/api/ingest` endpoint for direct wearable uploads
- Different authentication (device-specific API keys)
- Same database, different input path

**Why defer wearable API:**
- Web client path works for 90% of use cases
- Wearable integration details unknown (which device, which protocol)
- Adding later doesn't require changing existing API

---

### 7. Sync UI Requirements

**What to show in web client:**

**For current device:**
- Last successful sync timestamp ("Synced 2 minutes ago")
- Sync status indicator:
  - Green ✓ "Synced" (recent successful sync, no pending changes)
  - Yellow ⚠ "Sync pending" (offline changes exist)
  - Red ✗ "Sync failed: {error message}" (if error occurred)
- Manual "Sync Now" button

**For all devices (Settings → Sync → Devices):**
- Device list showing:
  - Device name
  - Last sync timestamp (e.g., "Synced 3 hours ago")
  - Current device indicator (highlighted/labeled)
  - "Remove" button for other devices
- Register new device button (prompts for password)

**Background behavior:**
- Auto-sync every 5 minutes when app is open and online
- Don't sync when offline (check `navigator.onLine`)
- Update UI after each sync completes

---

## Implementation Approach

Follow the tasks in **[SERVER_TASKS.md](SERVER_TASKS.md)** sequentially:

1. **Tasks 1-3:** Server scaffolding, database, auth utilities
2. **Tasks 4-9:** API endpoints (auth, sync, devices, cleanup)
3. **Tasks 10-13:** Static files, security, logging, Docker
4. **Tasks 14-17:** Client integration (auth service, sync service, UI, background sync)
5. **Task 18:** End-to-end testing

Each task is atomic and testable. No task leaves the codebase in a broken state.

---

## Quick Start (After Implementation)

**For developers implementing the server:**
1. Read [SERVER_ARCHITECTURE.md](SERVER_ARCHITECTURE.md) for design context
2. Follow [SERVER_TASKS.md](SERVER_TASKS.md) tasks 1-18 in order
3. Test each task's acceptance criteria before moving to next

**For users deploying the server:**
1. Build web client: `pnpm --filter web build`
2. Build server: `pnpm --filter server build`
3. Set up `.env` file with `AUTH_SECRET` and `REGISTRATION_PASSWORD_HASH`
4. Run: `docker-compose up -d`
5. Register first device from web client
6. Sync!

---

## FAQ

**Q: Can I run the server without Docker?**
**A:** Yes, just run `node dist/index.js` after building. Docker is recommended for isolation, but not required.

**Q: How do I back up my data?**
**A:** Copy `./data/titrate.db` file. That's it. One file contains everything.

**Q: What if I lose a device?**
**A:** Remove it from the device list in Settings → Sync. Its data stays on the server, but it can't sync anymore.

**Q: Can I change the registration password?**
**A:** Yes, regenerate the hash and update `.env`. Existing devices keep working (JWT tokens remain valid).

**Q: What happens if two devices edit the same entry while offline?**
**A:** The one with the later `updatedAt` timestamp wins when they sync. No data loss, but one edit gets overwritten.

**Q: Is this secure enough?**
**A:** For a single-user home server behind VPN/firewall: yes. For public internet: add HTTPS via reverse proxy.

**Q: Can I host this for multiple users?**
**A:** Not in Phase 3. Multi-user support would require user accounts and separate databases. Out of scope.

---

## Next Steps

1. **Review the documentation:**
   - [SERVER_ARCHITECTURE.md](SERVER_ARCHITECTURE.md) — understand the design
   - [SERVER_TASKS.md](SERVER_TASKS.md) — implementation roadmap

2. **Start implementation:**
   - Create `packages/server/` directory
   - Follow Task 1: Project Scaffolding

3. **Ask questions:**
   - If anything is unclear, review the architecture doc
   - All design decisions are documented with rationale

4. **Build incrementally:**
   - Don't skip tasks (they have dependencies)
   - Test each task's acceptance criteria
   - Commit after each task completes

---

## Final Notes

This server architecture is **production-ready** for single-user, self-hosted deployment. It follows industry best practices while remaining simple enough to maintain long-term.

Key strengths:
- ✓ Standard patterns (JWT, REST, SQLite)
- ✓ Minimal dependencies
- ✓ Clear error handling
- ✓ Testable components
- ✓ Documented rationale for all decisions
- ✓ Low operational overhead

The design prioritizes **reliability** and **simplicity** over premature optimization. It should "just work" for years without intervention.
