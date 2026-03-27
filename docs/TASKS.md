# Titrate — Implementation Tasks

Phase 1 MVP broken into ordered, atomic tasks. Each task produces a working (if incomplete) app — no task leaves the build broken. Tasks are ordered by dependency: later tasks depend on earlier ones.

---

## Git Workflow

Follow this process for every task:

1. **Work on a feature branch** named `cursor/<short-description>` branched from `main`.
2. **Commit** when the task is complete. Use a descriptive message: `Task N: <short summary>`, followed by a bullet-point body listing what was done.
3. **Push** the branch: `git push -u origin <branch-name>`.
4. **Open a pull request** against `main` with a summary of what the task delivers. If a PR for the branch already exists, update its title/description instead.
5. **Verify** that `pnpm build` and `pnpm lint` pass before pushing.
6. **Post in the PR** when the task is ready for review/merge.
7. **After merge**, rebase or create a new branch from `main` for the next task. Do not continue committing to a branch that has already been merged — it causes divergence.

### Avoiding branch drift

- If you merged a PR and need to continue work, always start a fresh branch from the updated `main`:
  ```bash
  git checkout main
  git pull origin main
  git checkout -b cursor/<next-task-description>
  ```
- If commits were added to a branch after its PR was already merged, rebase onto `main` to resolve: `git rebase origin/main`, then force-push.
- Each task = one PR. Merge it before starting the next task, or stack PRs carefully if working ahead.

---

## Task 1: Project Scaffolding

Set up the monorepo structure, Vite + React + TypeScript, and all configuration files.

**Deliverables:**
- `pnpm-workspace.yaml` at repo root
- Root `package.json` with workspace scripts
- `tsconfig.base.json` with shared TypeScript config (`strict: true`)
- `packages/web/` with:
  - `package.json` (react, react-dom, react-router-dom, dexie, dexie-react-hooks, recharts, lucide-react, uuid)
  - `tsconfig.json` extending base
  - `vite.config.ts` (React plugin, CSS modules enabled by default)
  - `index.html` (root HTML, dark background `#0f0f0f` on body to prevent flash)
  - `src/main.tsx` (renders `<App />`)
  - `src/App.tsx` (placeholder with "Titrate" text)
- `packages/server/README.md` (placeholder for Phase 3)
- `pnpm install` succeeds, `pnpm --filter web dev` starts, app renders in browser
- ESLint + Prettier config at root

**Acceptance:**
- `pnpm install && pnpm --filter web build` completes without errors
- Dev server starts and shows the placeholder app

---

## Task 2: Global Styles & Theme System

Create the CSS foundation: reset, theme variables, global styles. Everything from DESIGN.md.

**Deliverables:**
- `src/styles/reset.css` — box-sizing, margin/padding reset, font inheritance
- `src/styles/theme.css` — all CSS custom properties from DESIGN.md (colours, spacing, typography, radius, shadows, transitions, both dark and light theme blocks)
- `src/styles/global.css` — body styles, html font-size, scrollbar styling, selection colour, imports reset and theme
- `main.tsx` imports `global.css`
- App background is dark (`#0f0f0f`), text is light — visually confirms theme is working

**Acceptance:**
- App renders with correct dark theme colours
- Inspecting `:root` in DevTools shows all CSS custom properties

---

## Task 3: TypeScript Types & Constants

Define all type definitions from ARCHITECTURE.md.

**Deliverables:**
- `src/types/metrics.ts`:
  - `Entry` interface (id, type, occurredAt, createdAt, updatedAt, deletedAt?, syncedAt?, occurredAtPrecision?, data)
  - `MedicationData`, `BloodPressureData`, `WeightData` interfaces
  - `MetricEntry` discriminated union
  - `MetricTypeDefinition`, `FieldDefinition` interfaces
  - `MedicationCatalogType`, `MedicationCatalogBrand`, `MedicationCatalogDosage` interfaces
  - Enums/unions for dose units, routes, arm, position
- `src/types/settings.ts`:
  - `Settings` type (key-value pairs for accentColor, weightUnit, lastMedication, etc.)

**Acceptance:**
- Types compile with `strict: true`, no errors
- Types match the schemas documented in ARCHITECTURE.md

---

## Task 4: Database Layer

Set up Dexie.js with all tables, and create data access hooks.

**Deliverables:**
- `src/db/database.ts`:
  - Dexie instance with version 1 schema (entries, metricTypes, medCatalogTypes, medCatalogBrands, medCatalogDosages, settings)
  - Compound indexes as specified
- `src/db/hooks.ts`:
  - `useEntries(type?: string, from?: number, to?: number)` — live query for entries
  - `useEntry(id: string)` — single entry by ID
  - `useMedCatalogTypes()`, `useMedCatalogBrands(typeId)`, `useMedCatalogDosages(brandId)` — live queries for catalog
  - `useSetting(key: string)` — single setting value
- `src/db/operations.ts`:
  - `createEntry(entry)`, `updateEntry(id, changes)`, `deleteEntry(id)` (soft delete)
  - `createMedType(name)`, `createMedBrand(typeId, name)`, `createMedDosage(brandId, dose, unit)`
  - `updateMedType/Brand/Dosage`, `deleteMedType/Brand/Dosage`
  - `setSetting(key, value)`, `getSetting(key)`
  - All operations generate UUIDs, set timestamps automatically
- Request persistent storage on app init (`navigator.storage.persist()`)

**Acceptance:**
- Database initialises on app load without errors
- Can create, read, update entries from browser console or a test component

---

## Task 5: Shared UI Components

Build the reusable component library from DESIGN.md specs.

**Deliverables:**
- `src/components/Button/` — Button.tsx + Button.module.css
  - Variants: primary, secondary, ghost, danger
  - Props: variant, fullWidth, disabled, onClick, children, type (submit/button)
- `src/components/Input/` — Input.tsx + Input.module.css
  - Props: label, value, onChange, type (text/number/time/datetime-local), error, placeholder, required, disabled
- `src/components/Select/` — Select.tsx + Select.module.css
  - Props: label, value, onChange, options (array of {value, label}), placeholder, error, required, disabled
  - Supports an "add new" option at the bottom (onAddNew callback)
- `src/components/Card/` — Card.tsx + Card.module.css
  - Props: children, onClick, className
- `src/components/ConfirmModal/` — ConfirmModal.tsx + ConfirmModal.module.css
  - Props: open, title, description, confirmLabel, onConfirm, onCancel
  - Danger-styled confirm button, primary-styled cancel
  - Overlay click = cancel
  - Focus trap and keyboard (Escape = cancel)

**Acceptance:**
- Each component renders correctly with the dark theme
- All components use CSS custom properties — no hard-coded colours
- Touch targets are ≥ 44px
- ConfirmModal traps focus and responds to Escape

---

## Task 6: App Shell & Routing

Build the layout (header, nav, content area) and set up React Router with all page routes.

**Deliverables:**
- `src/components/Layout/` — Layout.tsx + Layout.module.css
  - Mobile: fixed header (48px) + scrollable content + fixed bottom nav (56px)
  - Desktop (≥768px): side nav rail (56px icons / 200px expanded) + header + centred content (max-width 720px)
  - Bottom nav / side nav: 5 items (Dashboard, Log, History, Trends, Settings) using Lucide icons
  - Active nav item uses accent colour
- `src/App.tsx` updated:
  - `BrowserRouter` wrapping `Layout`
  - Routes: `/` (Dashboard), `/log` (Log Entry), `/history` (History), `/trends` (Trends), `/settings` (Settings)
- Placeholder page components for each route (just a heading with the page name)

**Acceptance:**
- Navigation works — clicking/tapping nav items switches pages
- Active state is visually correct (accent colour)
- Mobile layout shows bottom nav, desktop shows side nav
- Content scrolls independently of nav/header

---

## Task 7: Settings Page & Theme Controls

Build the settings page with appearance controls and data export.

**Deliverables:**
- `src/features/settings/SettingsPage.tsx`:
  - Appearance section: accent colour picker (6 preset colours as circles, tap to apply)
  - Units section: weight unit toggle (kg / lbs)
  - Data section: export button (exports all entries + catalog + settings as JSON download)
  - Medications section: link/button to "Manage Medications" (navigates to catalog page, built in Task 8)
  - About section: version, entry count, storage estimate
- Accent colour change: updates CSS custom properties on `document.documentElement`, persists to settings DB
- Weight unit change: persists to settings DB
- JSON export: queries all tables, creates a JSON blob, triggers file download
- Load saved accent colour on app init (in App.tsx or Layout)

**Acceptance:**
- Tapping an accent colour circle changes the UI instantly
- Refreshing the app preserves the accent colour choice
- Export downloads a valid JSON file with all data

---

## Task 8: Medication Catalog Management

Build the CRUD UI for managing medication types, brands, and dosages.

**Deliverables:**
- `src/features/medications/MedicationCatalog.tsx` + CSS module:
  - Page route: `/settings/medications`
  - Tree-style display: types → brands → dosages
  - "Add" buttons at each level (type, brand under a type, dosage under a brand)
  - Inline editing of names (tap to edit, enter to save)
  - Delete with ConfirmModal (warns if entries reference the item, but allows it since entries store resolved values)
  - Back navigation to Settings
- Database operations used from `src/db/operations.ts` (already built in Task 4)

**Acceptance:**
- Can add a medication type (e.g., "ACE Inhibitor")
- Can add a brand under it (e.g., "Lisinopril")
- Can add dosages under the brand (e.g., "5 mg", "10 mg")
- Can edit names and delete items
- Data persists across page refreshes

---

## Task 9: Log Entry Page — Medication Form

Build the log entry page with the metric type selector and the full medication form with cascading dropdowns.

**Deliverables:**
- `src/pages/LogEntryPage.tsx`:
  - Metric type selector grid (Medication, Blood Pressure, Weight) — large tappable cards with icons
  - Selecting a type reveals the corresponding form below
- `src/features/medications/MedicationForm.tsx` + CSS module:
  - Cascading dropdowns: Drug Name → Brand → Dosage (each using Select component with "add new" support)
  - Changing drug name resets brand+dosage; changing brand resets dosage
  - Route is taken from the selected brand profile (not entered in the log form)
  - Dosage units are user-defined strings and reused from existing brand dosage units
  - Time field: defaults to "Now" (current time), editable via datetime-local input
  - Notes field: optional text input
  - Autofill: on mount, pre-select last-used type+brand+dosage from settings
  - Save: creates entry with resolved values, updates lastMedication setting, navigates to dashboard
  - Inline "+ Add new" for each cascading level: opens inline input, saves to catalog, selects the new item

**Acceptance:**
- Opening the medication form shows last-used medication pre-selected
- Cascading dropdowns filter correctly
- Can add a new brand inline without leaving the form
- Saving creates an entry with correct occurredAt/createdAt timestamps
- After save, returns to dashboard

---

## Task 10: Blood Pressure & Weight Forms

Add the remaining two metric forms to the log entry page.

**Deliverables:**
- `src/features/blood-pressure/BloodPressureForm.tsx` + CSS module:
  - Systolic (required), diastolic (required), pulse (optional)
  - Arm selector (left/right, optional), position selector (sitting/standing/lying, optional)
  - Time field (defaults to now, editable)
  - Notes (optional)
  - Save creates entry, navigate to dashboard
- `src/features/weight/WeightForm.tsx` + CSS module:
  - Weight value (required), unit pulled from settings (kg or lbs)
  - Time field (defaults to now, editable)
  - Notes (optional)
  - Save creates entry, navigate to dashboard
- LogEntryPage wires up all three forms based on selected type

**Acceptance:**
- Can log blood pressure with systolic + diastolic, optional fields work
- Can log weight in the unit set in settings
- Both forms default time to "Now" and allow editing
- Entries appear in database with correct data

---

## Task 11: Entry Detail View (View, Edit, Delete)

Build the read-only detail view and the edit/delete interactions.

**Deliverables:**
- `src/pages/EntryDetailPage.tsx` (route: `/entry/:id`):
  - Fetches entry by ID from database
  - Read-only display: metric icon, all fields as static text
  - Shows "Time" (occurredAt) and "Logged" (createdAt) — "Logged" only if different from Time
  - Edit button (secondary style): switches to edit mode
  - Delete button (ghost/danger): opens ConfirmModal
- Edit mode:
  - Renders the appropriate form (Medication/BP/Weight) pre-filled with current values
  - "Save" updates the entry (sets updatedAt), returns to read-only
  - "Cancel" discards changes, returns to read-only
- Delete flow:
  - ConfirmModal shows entry summary (type, value, date)
  - Confirm soft-deletes the entry, navigates to history
  - Cancel closes modal
- Entry cards in dashboard/history link to `/entry/:id`

**Acceptance:**
- Tapping an entry in history opens detail view in read-only mode
- Edit mode pre-fills all fields correctly
- Saving an edit updates the entry and returns to read-only view
- Delete shows confirmation modal with entry context
- Confirming delete removes entry from history

---

## Task 12: Dashboard Page

Build the home screen with summary cards and recent entries.

**Deliverables:**
- `src/pages/DashboardPage.tsx`:
  - "Today · [date]" header
  - Summary cards (2×2 grid):
    - Medications: count of today's medication entries
    - Blood Pressure: latest today's reading (systolic/diastolic)
    - Weight: latest weight reading
    - "+ Add entry" card (accent-muted background, navigates to /log)
  - Recent entries list: last 5-10 entries from today, as compact entry cards
  - Each entry card taps through to `/entry/:id`
  - Summary cards tap to `/log` with the metric type pre-selected
- `src/components/EntryCard/` — EntryCard.tsx + CSS module:
  - Compact display: icon, primary value, secondary info, timestamp
  - Used in both Dashboard and History pages

**Acceptance:**
- Dashboard shows today's date and correct summary counts/values
- Summary cards show real data from the database
- Recent entries list shows today's entries
- Tapping "+ Add entry" goes to log page
- Tapping an entry card goes to detail view

---

## Task 13: History Page

Build the scrollable, filterable entry history.

**Deliverables:**
- `src/pages/HistoryPage.tsx`:
  - Entries grouped by date (reverse chronological)
  - Date headers: "Today", "Yesterday", or formatted date
  - Each entry rendered as EntryCard (from Task 12)
  - Filter button in header: opens a dropdown/bottom sheet with metric type checkboxes
  - Filtering updates the displayed list in real-time (live query)
  - "Load more" button or infinite scroll for older entries (paginated query, 50 entries per page)
  - Empty state: friendly message if no entries yet

**Acceptance:**
- Entries appear grouped by date correctly
- Filter by medication/BP/weight works
- Scrolling loads older entries
- Tapping an entry navigates to detail view
- Empty state shows when no entries exist

---

## Task 14: Trends Page

Build the charting page with line charts and summary statistics.

**Deliverables:**
- `src/pages/TrendsPage.tsx`:
  - Metric type selector dropdown (Blood Pressure, Weight — not Medication)
  - Time range selector (7 days, 30 days, 90 days, All)
  - Chart area using Recharts:
    - Blood Pressure: dual line chart (systolic + diastolic), area fill between them
    - Weight: single line chart
  - Chart styling: accent colour for lines, theme colours for axes/grid/tooltip
  - Summary statistics card below chart: average, min, max, entry count
  - Medication trends: adherence view (simple count of entries per day as a bar chart)
  - Empty state if no data for selected type/range
- `src/components/Chart/` — thin Recharts wrapper components styled with CSS custom properties

**Acceptance:**
- Selecting Blood Pressure shows a dual line chart of systolic/diastolic
- Selecting Weight shows a single line chart
- Changing time range updates the chart and stats
- Chart colours match the current accent colour
- Stats are mathematically correct

---

## Task 15: PWA Setup

Make the app installable and fully offline-capable.

**Deliverables:**
- `vite.config.ts` updated with `vite-plugin-pwa` configuration:
  - `registerType: 'autoUpdate'`
  - Runtime caching strategy for the app shell
  - Precache all static assets
- `public/manifest.json`:
  - App name: "Titrate"
  - Short name: "Titrate"
  - Theme colour: `#0f0f0f`
  - Background colour: `#0f0f0f`
  - Display: `standalone`
  - Icons at required sizes (generate simple placeholder icons)
- Service worker registers on first load
- App works fully offline after first visit
- "Add to Home Screen" prompt works on Android Chrome

**Acceptance:**
- Lighthouse PWA audit passes core criteria (installable, offline-capable)
- App loads and functions with network disabled
- Manifest is valid and icons display correctly

---

## Task Dependency Graph

```
Task 1 (Scaffolding)
  └─► Task 2 (Styles)
       └─► Task 3 (Types)
            └─► Task 4 (Database)
                 ├─► Task 5 (UI Components)
                 │    └─► Task 6 (Shell & Routing)
                 │         ├─► Task 7 (Settings)
                 │         │    └─► Task 8 (Med Catalog)
                 │         │         └─► Task 9 (Med Form)
                 │         │              └─► Task 10 (BP & Weight Forms)
                 │         │                   └─► Task 11 (Entry Detail)
                 │         │                        ├─► Task 12 (Dashboard)
                 │         │                        └─► Task 13 (History)
                 │         └─► Task 14 (Trends) — after Task 12
                 └─► Task 15 (PWA) — can run any time after Task 1
```
