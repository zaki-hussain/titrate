# Titrate — Technical Architecture

## Table of Contents

1. [Technology Stack](#technology-stack)
2. [Decision Log](#decision-log)
3. [Project Structure](#project-structure)
4. [Data Model](#data-model)
5. [Storage Strategy](#storage-strategy)
6. [Sync Architecture (Future)](#sync-architecture-future)
7. [Wearable Integration Path (Future)](#wearable-integration-path-future)
8. [Build & Deployment](#build--deployment)

---

## Technology Stack

| Layer | Choice | Version Target |
|---|---|---|
| **Language** | TypeScript | 5.x |
| **UI Framework** | React | 18+ |
| **Build Tool** | Vite | 5+ |
| **Routing** | React Router | 6+ |
| **Local Database** | Dexie.js (IndexedDB wrapper) | 4.x |
| **Charts** | Recharts | 2.x |
| **CSS Strategy** | CSS Modules + CSS Custom Properties | — |
| **PWA** | vite-plugin-pwa (Workbox) | — |
| **Testing** | Vitest + Testing Library | — |
| **Linting** | ESLint + Prettier | — |
| **Sync Server (Phase 3)** | Node.js + Fastify + SQLite | — |
| **Package Manager** | pnpm | 8+ |

---

## Decision Log

Each decision documents the choice made, alternatives considered, and the rationale.

### D1: TypeScript over JavaScript

**Chosen**: TypeScript with `strict: true`.

**Why**: The extensible data model (arbitrary metric types with different field shapes) benefits heavily from discriminated unions and typed field definitions. Refactoring across metric types without type safety would be error-prone. TypeScript has no runtime cost — it compiles away.

**Rejected alternative**: Plain JavaScript. Faster to write initially but the growing number of metric types and their field definitions would become a maintenance burden quickly.

---

### D2: React over other frameworks

**Chosen**: React (with function components + hooks exclusively).

**Alternatives considered**:

| Framework | Pros | Cons for this project |
|---|---|---|
| **Svelte/SvelteKit** | Smaller bundle, less boilerplate | Smaller ecosystem for charting and PWA tooling. Harder to find contributors. |
| **Vue** | Gentle learning curve, good reactivity | Less mature TypeScript integration historically, though improved. Personal preference leans React. |
| **Solid.js** | Excellent performance, fine-grained reactivity | Young ecosystem, fewer libraries, smaller community. |
| **Vanilla / Web Components** | No framework overhead | Too much boilerplate for forms, lists, and charts. Slower to build features. |
| **Preact** | 3kB React-compatible alternative | Would work, but the 40kB difference is negligible for a PWA that caches everything. Full React has broader compatibility with libraries. |

**Why React**: Mature PWA story, best charting library options (Recharts, Nivo, Victory all target React), strong TypeScript support, huge ecosystem if we ever need a specific integration. Bundle size is irrelevant because the PWA caches the shell — initial load happens once.

---

### D3: Vite over other build tools

**Chosen**: Vite.

**Why**: Near-instant HMR in development, first-class TypeScript/React support, excellent PWA plugin (`vite-plugin-pwa`), outputs optimised bundles via Rollup. No configuration needed to start.

**Rejected**: Create React App (deprecated), Webpack (slower, more config), Turbopack (still maturing).

---

### D4: IndexedDB (via Dexie.js) over other local storage

**Chosen**: Dexie.js wrapping IndexedDB.

**Alternatives considered**:

| Option | Pros | Cons for this project |
|---|---|---|
| **localStorage** | Simple API | 5-10MB limit, synchronous (blocks UI), string-only, no indexes, no querying |
| **Raw IndexedDB** | No dependency, full control | Extremely verbose callback/event-based API. Painful to write queries. |
| **SQLite via WASM (sql.js / wa-sqlite)** | Full SQL, familiar | Larger WASM payload (~500kB+), persistence requires OPFS or a VFS shim, browser support for OPFS is recent. Adds complexity for a v1. |
| **PouchDB** | Built-in CouchDB sync | Large bundle, CouchDB-specific sync protocol (we may not use CouchDB), aging project with slow maintenance. |
| **RxDB** | Reactive queries, multiple backends, sync | Heavy dependency, complex setup, brings in its own replication protocol. Over-engineered for Phase 1. |

**Why Dexie.js**: Clean Promise-based API on top of IndexedDB, supports compound indexes, version-based schema migrations, live queries (via `useLiveQuery` hook for React), tiny footprint (~20kB). IndexedDB gives us tens of megabytes of structured storage — more than enough for years of daily health entries. When we add sync in Phase 3, we can layer a simple push/pull replication on top of Dexie without replacing it.

**Why not SQLite WASM now**: It would work, and we'd get SQL queries. But OPFS support is still inconsistent on mobile Safari, the WASM payload is large, and the benefit over Dexie's query API isn't meaningful for our access patterns (which are mostly "get entries by type and date range"). If we find ourselves needing complex joins or aggregations later, we can reconsider — but that's unlikely given the flat structure of health entries.

---

### D5: CSS Modules + Custom Properties over CSS-in-JS / Tailwind

**Chosen**: CSS Modules for scoping, CSS Custom Properties (variables) for theming.

**Alternatives considered**:

| Option | Pros | Cons for this project |
|---|---|---|
| **Tailwind CSS** | Rapid prototyping, utility-first | Harder to maintain a coherent design system, clutters JSX, makes component markup less readable. Theme customisation requires config file changes, not runtime toggleable. |
| **styled-components / Emotion** | Co-located styles, dynamic theming | Runtime JS cost, larger bundle, SSR complexity (irrelevant here, but a smell). |
| **Plain CSS files** | No tooling needed | Global scope collisions, no built-in scoping. |
| **CSS Modules** | Scoped by default, zero runtime, standard CSS | Slightly more files. |

**Why CSS Modules + Custom Properties**: Zero-runtime styling — the browser does all the work. CSS Custom Properties give us live theme switching (dark/light, accent colour) by changing values on `:root` without re-rendering React components. CSS Modules prevent class name collisions as the component count grows. This approach produces the smallest runtime footprint and integrates cleanly with any future design system.

Theme selection is persisted in settings as `theme: "system" | "light" | "dark"`. At runtime, `"system"` resolves with `prefers-color-scheme: dark`; if the browser cannot report a preference, the app falls back to dark mode.

**Theme variables** (defined once in a `theme.css` file, overridable at runtime):

```css
:root {
  --color-bg-primary: #0f0f0f;
  --color-bg-secondary: #1a1a1a;
  --color-bg-tertiary: #252525;
  --color-text-primary: #f0f0f0;
  --color-text-secondary: #a0a0a0;
  --color-text-muted: #666666;
  --color-accent: #6c8cbf;
  --color-accent-hover: #7d9dcf;
  --color-accent-muted: rgba(108, 140, 191, 0.15);
  --color-danger: #c45050;
  --color-success: #50a060;
  --color-warning: #c4a050;
  --color-border: #2a2a2a;
  /* spacing, radius, typography — see DESIGN.md */
}
```

To switch accent colour, a settings action changes `--color-accent` (and its derivatives) on `document.documentElement`. No React re-render, no theme provider, no context. Pure CSS.

---

### D6: Recharts over other charting libraries

**Chosen**: Recharts.

**Alternatives considered**:

| Library | Pros | Cons for this project |
|---|---|---|
| **Chart.js (via react-chartjs-2)** | Popular, flexible, canvas-based (performant for large datasets) | Canvas means no CSS-based theming — harder to match our custom property theme. Imperative API under the hood. |
| **Nivo** | Beautiful defaults, React-native, SVG + canvas | Heavier bundle, more opinionated about layout. |
| **Victory** | Composable, React-native | Verbose API for simple charts, larger bundle. |
| **D3 (direct)** | Total control | Not a charting library — it's a visualisation toolkit. Massive time investment for standard line/bar charts. |
| **uPlot** | Fastest performance, tiny | Not React-oriented, imperative API, limited built-in chart types. |

**Why Recharts**: Declarative React components, SVG-based (so we can style with CSS custom properties for theming), reasonable bundle size, covers our needs (line charts, bar charts, area charts). Performance is fine for the data volumes we'll have (a few hundred to low-thousands of data points). If we ever hit performance limits with very dense wearable data, we can swap the chart component for a canvas-based renderer — the data layer is decoupled.

---

### D7: Sync strategy — simple REST replication over CRDTs

**Chosen** (Phase 3): A pull/push REST API. Each entry has a UUID, a `createdAt` timestamp, and an `updatedAt` timestamp. Sync protocol:
1. Client sends `GET /entries?since={lastSyncTimestamp}` — server returns entries modified after that timestamp.
2. Client sends `POST /entries` with locally created/updated entries — server merges using last-write-wins on `updatedAt`.
3. Deleted entries are soft-deleted (a `deletedAt` field) so deletes propagate.

**Why not CRDTs**: CRDTs (Automerge, Yjs) solve collaborative editing where multiple users modify the same document simultaneously. That's not our scenario — a single user logs entries from different devices. Conflicts (same entry modified on two devices before sync) are rare and last-write-wins is an acceptable resolution. CRDTs add significant complexity (binary encoding, document structure constraints, larger payloads) for no practical benefit here.

**Why not CouchDB/PouchDB replication**: Ties us to CouchDB on the server, which is heavier than needed. PouchDB is also a large dependency. A simple REST endpoint on a Fastify server with a SQLite database is operationally simpler — one binary, one file.

---

### D8: Server choice (Phase 3) — Fastify + SQLite

**Chosen**: A single Node.js process running Fastify, storing data in a SQLite file.

**Why Fastify**: Fast, lightweight, excellent TypeScript support, JSON schema validation built in. Much less overhead than Express for a focused API.

**Why SQLite**: Single-file database, no daemon to run, excellent performance for single-user workloads, trivially backed up (copy the file). Perfect for a home server.

**Why not PostgreSQL/MySQL**: Overkill for single-user. Requires a running database daemon, configuration, and backups are more complex. SQLite is the right tool here.

The server serves two purposes:
1. Static file hosting for the frontend.
2. Sync API (`/api/entries/*`).

One process, one port, one SQLite file. Minimal operational burden.

---

### D9: PWA over native app

**Chosen**: Progressive Web App.

**Why**: Runs on every platform (Android, iOS, desktop) from a single codebase. Installable on Android with full-screen experience. Works offline via service worker. No app store gatekeeping.

**When a native wrapper might be needed**: If Web Bluetooth proves insufficient for wearable communication on Android. In that case, a Capacitor or TWA (Trusted Web Activity) wrapper around the same web app would be the path — not a full native rewrite. The web codebase stays the same; the wrapper just provides native Bluetooth access.

---

## Project Structure

```
titrate/
├── docs/                        # Specification documents (this file, etc.)
├── packages/
│   ├── web/                     # Frontend PWA
│   │   ├── public/
│   │   │   ├── manifest.json
│   │   │   └── icons/
│   │   ├── src/
│   │   │   ├── main.tsx         # Entry point
│   │   │   ├── App.tsx          # Root component, routing
│   │   │   ├── components/      # Shared UI components
│   │   │   │   ├── Button/
│   │   │   │   │   ├── Button.tsx
│   │   │   │   │   └── Button.module.css
│   │   │   │   ├── Card/
│   │   │   │   ├── Input/
│   │   │   │   ├── Select/
│   │   │   │   ├── Chart/
│   │   │   │   ├── ConfirmModal/
│   │   │   │   └── Layout/
│   │   │   ├── data/             # Static data (drug library)
│   │   │   │   └── drug-library.ts  # Pre-built ADHD drug PK parameters
│   │   │   ├── features/        # Feature-sliced modules
│   │   │   │   ├── medications/
│   │   │   │   │   ├── MedicationForm.tsx
│   │   │   │   │   ├── MedicationForm.module.css
│   │   │   │   │   ├── MedicationList.tsx
│   │   │   │   │   ├── MedicationCatalog.tsx   # Manage library/custom PK profiles
│   │   │   │   │   └── medicationHelpers.ts
│   │   │   │   ├── pharmacokinetics/
│   │   │   │   │   ├── PkCurveChart.tsx         # Concentration timeline chart
│   │   │   │   │   ├── PkCurveChart.module.css
│   │   │   │   │   └── pkEngine.ts              # Bateman equation, multi-dose stacking
│   │   │   │   ├── cognitive-tests/
│   │   │   │   │   ├── CognitiveTestPage.tsx    # Test selection & history
│   │   │   │   │   ├── NBackTest.tsx            # N-Back implementation
│   │   │   │   │   ├── TrailMakingTest.tsx      # Trail Making (canvas-based)
│   │   │   │   │   ├── DigitSpanTest.tsx        # Digit Span implementation
│   │   │   │   │   ├── ReactionTimeTest.tsx     # Reaction Time implementation
│   │   │   │   │   ├── testUtils.ts             # Shared timing, scoring, state machine
│   │   │   │   │   └── *.module.css
│   │   │   │   ├── meals/
│   │   │   │   │   ├── MealForm.tsx
│   │   │   │   │   ├── MealTemplateManager.tsx
│   │   │   │   │   └── *.module.css
│   │   │   │   ├── notes/
│   │   │   │   │   ├── NoteForm.tsx
│   │   │   │   │   └── *.module.css
│   │   │   │   ├── profile/
│   │   │   │   │   ├── ProfilePage.tsx
│   │   │   │   │   └── *.module.css
│   │   │   │   ├── blood-pressure/
│   │   │   │   ├── weight/
│   │   │   │   └── settings/
│   │   │   ├── pages/           # Route-level page components
│   │   │   │   ├── DashboardPage.tsx
│   │   │   │   ├── LogEntryPage.tsx
│   │   │   │   ├── HistoryPage.tsx
│   │   │   │   ├── TrendsPage.tsx
│   │   │   │   └── SettingsPage.tsx
│   │   │   ├── db/              # Dexie database definition & hooks
│   │   │   │   ├── database.ts
│   │   │   │   ├── schemas.ts
│   │   │   │   └── hooks.ts
│   │   │   ├── hooks/           # Shared React hooks
│   │   │   ├── types/           # TypeScript type definitions
│   │   │   │   ├── metrics.ts   # Metric type definitions
│   │   │   │   └── settings.ts
│   │   │   ├── utils/           # Pure utility functions
│   │   │   └── styles/          # Global styles
│   │   │       ├── theme.css    # CSS custom properties
│   │   │       ├── reset.css    # CSS reset / normalize
│   │   │       └── global.css   # Global typography, body styles
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   └── server/                  # Sync server (Phase 3, empty for now)
│       └── README.md
├── package.json                 # Workspace root (pnpm workspaces)
├── pnpm-workspace.yaml
├── tsconfig.base.json           # Shared TS config
└── README.md
```

**Why a monorepo with `packages/`**: Even though the server doesn't exist yet, structuring as a workspace from day one means shared TypeScript types (metric definitions, entry shapes) can live in a shared package or be referenced directly. When the server arrives, it slots in without reorganising. `pnpm workspaces` is zero-config for this.

**Why `features/` instead of `components/` for everything**: Feature-sliced design keeps related code together. The `medications/` folder contains the form, the list view, and helper functions. If someone wants to add a new metric type, they create a new folder under `features/` and follow the pattern. Shared primitives (Button, Input, Card) live in `components/`.

---

## Data Model

### Core Schema

Every entry in the database follows this shape:

```typescript
interface Entry {
  id: string;            // UUID v4, generated client-side
  type: string;          // metric type identifier: "medication", "blood-pressure", "heart-rate", "weight", or user-defined
  occurredAt: number;    // Unix ms — when the event actually happened (user-editable, defaults to now)
  createdAt: number;     // Unix ms — when the entry was created in the app (system-set, immutable)
  updatedAt: number;     // Unix ms — last modification time
  deletedAt?: number;    // Unix ms — soft delete (for sync)
  syncedAt?: number;     // Unix ms — last successful sync (Phase 3)
  occurredAtPrecision?: "exact" | "approximate" | "estimated"; // Phase 2 — timestamp confidence
  data: Record<string, unknown>; // metric-specific fields
}
```

#### `occurredAt` vs `createdAt`

These are intentionally separate:

- **`occurredAt`**: When the event happened in real life. The user can edit this — e.g., they took a pill at 8:00 AM but didn't log it until 9:15 AM. All timeline views, charts, and correlation analysis use this field.
- **`createdAt`**: When the row was inserted into the database. System-set, never shown to the user as "the time", used only for audit/sync ordering. Immutable after creation.

This distinction is critical for correlation accuracy. If a user logs three medications an hour late, the analysis should compare them against the `occurredAt` of blood pressure readings taken that morning, not the `createdAt` of when the log was typed in.

#### `occurredAtPrecision` (Phase 2)

Reserved for future use. When a user sets `occurredAt` to a guess ("around 8 AM"), this field marks the confidence level. Analysis views can then flag or de-weight imprecise data points. The field is optional and defaults to `undefined` (treated as "exact") — adding it later requires no schema migration.

The `data` field holds the actual measurement values. Its shape depends on `type`. TypeScript enforces this at the application layer using discriminated unions:

```typescript
type MetricEntry =
  | { type: "medication";      data: MedicationData }
  | { type: "blood-pressure";  data: BloodPressureData }
  | { type: "heart-rate";      data: HeartRateData }
  | { type: "weight";          data: WeightData }
  | { type: "height";          data: HeightData }
  | { type: "cognitive-test";  data: CognitiveTestData }
  | { type: "meal";            data: MealData }
  | { type: "note";            data: NoteData }
  | { type: string;            data: Record<string, unknown> }; // custom types
```

Measurement-oriented entries (blood pressure, heart rate, weight) share an optional free-text `source` field so the user can tag the device or method used (e.g., "Omron cuff", "Withings scale"). When a pulse value is entered on a blood pressure form, a linked heart rate entry is created at the same timestamp; the blood pressure record stores `pulseEntryId` and mirrors the pulse value so edits to either side keep them in sync.

### Why a single `entries` table instead of per-type tables

A single table with a `type` discriminator keeps the storage layer uniform. Benefits:
- Adding a new metric type requires zero schema changes — just a new `type` value and a new `data` shape.
- History/timeline views query one table sorted by `occurredAt`, with optional type filtering.
- Sync replicates one table, not N tables.
- Export dumps one collection.

The cost is that we lose per-field indexing on `data` sub-fields. This is acceptable because our queries are simple:
- "All entries of type X between date A and date B" → index on `[type, occurredAt]`.
- "All entries on date Y" → index on `occurredAt`.
- We never need "all entries where systolic > 140" at the database level — that filtering happens in JS after fetching the (small) result set.

### Metric Type Registry

To support custom metric types (Phase 2), we store type definitions:

```typescript
interface MetricTypeDefinition {
  id: string;            // e.g., "medication", "blood-pressure", or "custom-xyz"
  name: string;          // Display name: "Medication", "Blood Pressure"
  icon: string;          // Icon identifier
  builtIn: boolean;      // true for shipped types, false for user-created
  fields: FieldDefinition[];
  createdAt: number;
}

interface FieldDefinition {
  key: string;           // e.g., "systolic"
  label: string;         // e.g., "Systolic"
  type: "number" | "text" | "enum" | "datetime" | "boolean";
  required: boolean;
  unit?: string;         // e.g., "mmHg"
  enumValues?: string[]; // for type: "enum"
  defaultValue?: unknown;
  min?: number;          // for type: "number"
  max?: number;
}
```

Built-in types (medication, blood pressure, weight) are defined in code as `MetricTypeDefinition` objects. Custom types are stored in an IndexedDB `metricTypes` table. The form renderer reads the `fields` array and generates the appropriate input components. This means adding a new built-in type is: define the `MetricTypeDefinition`, add a feature folder, done.

### Medication Profile Selection Model

Medication logging uses direct profile selection with the hierarchy:
**molecule -> drug profile/formulation -> dose**.

- **Molecule** is the pharmacological class key (e.g. `methylphenidate`, `lisdexamfetamine`).
- **Drug profile** is the actual formulation/brand model (e.g. Concerta, Ritalin LA, Adderall XR).
- **Dose** comes from `Drug.availableDoses` presets, with manual override allowed in the form.

The built-in drug library is static code data and custom profiles are stored in IndexedDB (`customDrugs` table). Historical catalog tables (`medCatalogTypes`, `medCatalogBrands`, `medCatalogDosages`) remain in schema for backward compatibility and export parity, but are no longer the primary source for medication logging.

#### Why profiles are selected directly

Direct profile selection aligns with PK modelling requirements:

- each logged dose has an unambiguous PK profile (`drugId`)
- molecule and formulation naming are consistent (`drugName` = molecule label, `brand` = formulation label)
- no additional user-defined linking layer is needed between medication names and PK profiles

#### Autofill behaviour

The medication form stores the last-used selection as:

```typescript
lastMedication: {
  molecule: Molecule;
  drugId: string;
  dose: number;
  withFood: boolean;
}
```

On opening the form, molecule/profile/dose defaults are restored if that profile still exists.

### Drug Library (Pharmacokinetic Parameters)

The pre-built drug library is stored as a static data array in `src/data/drug-library.ts`, not in IndexedDB. This keeps library drugs immutable and versioned with the app code. Custom user-added drugs are stored in IndexedDB.

```typescript
interface Drug {
  id: string;                    // e.g. "concerta"
  name: string;                  // e.g. "Concerta"
  molecule: Molecule;            // e.g. "methylphenidate"
  releaseType: ReleaseType;      // e.g. "xr_oros"
  isCustom: boolean;             // false for library, true for user-added
  tHalfHr: number;              // elimination half-life (hours)
  phases: Phase[];               // absorption phases (fractions sum to 1.0)
  foodEffect: {
    tLagShiftHr: number;         // lag added when taken with food
    kAMultiplier: number;        // k_a multiplier when taken with food
  };
  availableDoses: number[];      // available strengths in mg
  notes: string;                 // provenance and citations
}

interface Phase {
  fraction: number;              // proportion of dose (0–1)
  tLagHr: number;               // absorption lag (hours)
  kA: number;                    // absorption rate constant (hr⁻¹)
}
```

See [PHARMACOKINETICS.md](PHARMACOKINETICS.md) for the complete drug library with all parameters and formulae.

### New Data Types (Phase 1b)

#### MedicationData (extended)

The medication entry data gains additional fields for PK modelling:

```typescript
interface MedicationData {
  drugName: string;              // molecule label (resolved text)
  brand: string;                 // formulation/profile label (resolved text)
  dose: number;                  // (existing)
  doseUnit: string;              // (existing)
  route?: string;                // (existing)
  drugId?: string;               // reference to Drug.id for PK computation
  withFood?: boolean;            // applies food effect parameters
  referencePeak?: number;        // computed max C_total over 24h (for normalisation)
  notes?: string;
}
```

#### HeightData

```typescript
interface HeightData {
  value: number;                // stored as total inches in DB
  unit: "in";                   // immutable persisted unit
  source: "manual" | "api" | "device";
  notes?: string;
}
```

Height input can be captured as either `cm` or `ft+in` in the UI, but the persisted representation is always total inches. Display conversion is applied at read time based on global settings.

#### CognitiveTestData

```typescript
type CognitiveTestData =
  | NBackResult
  | TrailMakingResult
  | DigitSpanResult
  | ReactionTimeResult;
```

See [COGNITIVE_TESTING.md](COGNITIVE_TESTING.md) for the full discriminated union with all per-test fields.

#### MealData

```typescript
interface MealData {
  name: string;
  templateId?: string;           // FK to MealTemplate.id
  calories?: number;             // kcal
  fat?: number;                  // grams
  saturates?: number;            // grams
  carbohydrates?: number;        // grams
  sugars?: number;               // grams
  fibre?: number;                // grams
  protein?: number;              // grams
  salt?: number;                 // grams
  notes?: string;
}
```

All nutritional fields are optional. No completeness assumption is ever valid.

#### MealTemplate

```typescript
interface MealTemplate {
  id: string;
  name: string;
  calories?: number;
  fat?: number;
  saturates?: number;
  carbohydrates?: number;
  sugars?: number;
  fibre?: number;
  protein?: number;
  salt?: number;
  createdAt: number;
  updatedAt: number;
}
```

#### NoteData

```typescript
interface NoteData {
  text: string;
  tags?: string[];               // e.g. ["illness", "travel"]
}
```

### Personal Profile

Profile data is stored in the settings table. Fields that may be updated over time (weight, height) are tracked as entries with timestamps and source metadata. Static fields (DOB, sex) are stored as settings:

```typescript
interface ProfileSettings {
  dateOfBirth?: string;          // ISO 8601 date, e.g. "1990-05-15"
  sex?: "male" | "female" | "other";
}
```

Global unit preferences are settings-level concerns (not profile fields):

```typescript
interface UnitSettings {
  weightUnit?: "kg" | "lbs";     // default input + display unit for weight
  heightUnit?: "cm" | "ft_in";   // default input + display unit for height
}
```

The profile is designed for future automated data input. Weight and height are logged as entries (not settings) because:
- They change over time and each measurement is a data point
- They may come from different sources (manual, smart scale API, etc.)
- The `source` field on each entry distinguishes manual from automated readings
- Multiple readings per day are valid (e.g., morning vs evening weight)

### Dexie Schema

```typescript
const db = new Dexie("titrate");

db.version(1).stores({
  entries: "id, type, occurredAt, [type+occurredAt], createdAt, updatedAt",
  metricTypes: "id, builtIn",
  medCatalogTypes: "id, sortOrder",
  medCatalogBrands: "id, typeId, sortOrder",
  medCatalogDosages: "id, brandId, sortOrder",
  settings: "key",
});

// Version 2 adds tables for Phase 1b features
db.version(2).stores({
  entries: "id, type, occurredAt, [type+occurredAt], createdAt, updatedAt",
  metricTypes: "id, builtIn",
  medCatalogTypes: "id, sortOrder",
  medCatalogBrands: "id, typeId, sortOrder",
  medCatalogDosages: "id, brandId, sortOrder",
  customDrugs: "id, molecule, releaseType",    // user-added PK drug entries
  mealTemplates: "id, name",                    // saved meal templates
  settings: "key",
});
```

- **`entries`**: All health data points (medications, BP, weight, height, cognitive tests, meals, notes). Indexed on `[type+occurredAt]` for filtered range queries.
- **`metricTypes`**: Custom metric type definitions (Phase 2). Built-in types live in code.
- **`medCatalogTypes`**, **`medCatalogBrands`**, **`medCatalogDosages`**: Legacy medication catalog hierarchy tables retained for compatibility/export.
- **`customDrugs`**: User-added drug entries with PK parameters. Library drugs are in code.
- **`mealTemplates`**: Saved food items with pre-filled nutritional data.
- **`settings`**: Key-value store for user preferences (theme mode, display/input unit preferences, accent colour, profile data, last sync timestamp, last-used medication, etc.).

---

## Storage Strategy

### Capacity

IndexedDB storage limits vary by browser but are generous:
- Chrome/Edge: Up to 80% of total disk space (in practice, many GB).
- Firefox: Up to 50% of disk space.
- Safari: 1GB+ per origin (with prompts beyond that).

For context: a single metric entry is ~200 bytes of JSON. Logging 10 entries per day for 10 years is ~7.3 MB. We will never hit storage limits with manual entry data. Wearable data (continuous HR) could be larger — addressed in Phase 3 with downsampling.

### Persistence

By default, IndexedDB data can be evicted by the browser under storage pressure (rare on desktop, possible on mobile). We request persistent storage via `navigator.storage.persist()` at first launch. This prevents eviction on Chrome/Firefox. Safari does not honour the API but rarely evicts PWA data.

### Backup

Phase 1 provides manual JSON export. The export is a single JSON file containing all entries and settings. Import (Phase 2) reads this file and inserts entries, skipping duplicates by `id`.

---

## Sync Architecture (Future)

This section documents the planned sync approach to ensure Phase 1 data model decisions are compatible.

### Protocol

```
Client A                  Server                  Client B
   │                        │                        │
   ├── GET /sync?since=T ──►│                        │
   │◄── entries after T ────┤                        │
   │                        │                        │
   ├── POST /sync ──────────►│                        │
   │   (new/updated entries)│                        │
   │◄── ack + server time ──┤                        │
   │                        │                        │
   │                        │◄── GET /sync?since=T ──┤
   │                        ├── entries after T ────►│
```

- `since` parameter is the `updatedAt` timestamp of the last synced entry.
- Server stores all entries in SQLite with the same schema as client-side IndexedDB.
- Conflict resolution: last-write-wins based on `updatedAt`. Acceptable for single-user multi-device.
- Soft deletes (`deletedAt`) ensure deletions propagate.
- Authentication: a single bearer token set during server setup. No user accounts.

### Why this is compatible with Phase 1

- Every entry already has `id` (UUID), `createdAt`, `updatedAt` — the fields sync needs.
- `occurredAt` is the user-facing timestamp; `createdAt` is the system timestamp. Both sync correctly — the server stores both.
- `deletedAt` is optional, costing nothing until used.
- `syncedAt` is optional, used to track sync state per entry.
- `occurredAtPrecision` is optional — added in Phase 2, no migration needed.
- Medication catalog tables sync alongside entries via the same pull/push mechanism.
- No schema changes needed when sync is added.

---

## Wearable Integration Path (Future)

### Option A: Phone as bridge (preferred)

1. The PWA on the phone uses Web Bluetooth to connect to the wearable.
2. Sleep/HR data is read and stored as entries in local IndexedDB.
3. Normal sync replicates these entries to the server and other devices.

**Pros**: No extra software on the server. The phone is already near the wearable.
**Cons**: Web Bluetooth support is inconsistent (not available in Firefox, limited in iOS Safari). May need a Capacitor wrapper on Android for reliable BLE.

### Option B: Server-side polling

1. A companion process on the home server uses a BLE dongle or the wearable's cloud API to pull data.
2. Data is inserted into the server's SQLite database.
3. Clients pull it via normal sync.

**Pros**: Works without phone involvement. Can poll APIs that require server-side auth.
**Cons**: Requires additional software on the server, BLE range issues.

### Decision deferred

The choice depends on which wearable is selected. The data model supports both paths — entries from wearables just have `source: "wearable"` in their data. Phase 1 does not need to prepare anything beyond keeping the entry schema generic.

---

## Build & Deployment

### Local development

```bash
pnpm install
pnpm --filter web dev      # Vite dev server on :5173
```

### Production build

```bash
pnpm --filter web build    # Outputs to packages/web/dist/
```

The `dist/` folder is a static site (HTML + JS + CSS + service worker). It can be:
1. **Opened directly** from the file system (limited — service workers require HTTPS or localhost).
2. **Served from any static file server**: `npx serve dist`, nginx, Caddy, etc.
3. **Served from the home server** (Phase 3): the Fastify server serves `dist/` as static files at `/` and the sync API at `/api/*`.

### Self-hosting (Phase 3)

A single Docker container (or systemd service) runs the Fastify server. Configuration is a single `.env` file:

```env
PORT=3000
DATA_DIR=/data
AUTH_TOKEN=your-secret-token
```

The SQLite database file lives in `DATA_DIR`. Backup is copying that file.

### No CI/CD needed

This is a personal tool. `pnpm build` and copy the output. If later desired, a GitHub Action can automate builds, but it's not worth setting up now.
