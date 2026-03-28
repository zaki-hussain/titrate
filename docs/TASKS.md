# Titrate — Implementation Tasks

Phase 1 MVP and Phase 1b (ADHD focus features) broken into ordered, atomic tasks. Each task produces a working (if incomplete) app — no task leaves the build broken. Tasks are ordered by dependency: later tasks depend on earlier ones.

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

Build the medication profile management UI for library and custom PK profiles.

**Deliverables:**
- `src/features/medications/MedicationCatalog.tsx` + CSS module:
  - Page route: `/settings/medications`
  - Library profile display (read-only): grouped by molecule, with release type, half-life, and available doses
  - Custom profile list with delete controls
  - Custom profile creation form with PK phase editor (fractions sum to 1.0 validation)
  - Delete with ConfirmModal (warns if entries reference the profile, but allows it since entries store resolved values)
  - Back navigation to Settings
- Database operations used from `src/db/operations.ts` (custom drug CRUD)

**Acceptance:**
- Library profiles render with PK metadata and strengths
- Can create custom profiles with valid PK parameters
- Can delete custom profiles with a reference warning
- Data persists across page refreshes

---

## Task 9: Log Entry Page — Medication Form

Build the log entry page with the metric type selector and the medication form using direct drug profile selection.

**Deliverables:**
- `src/pages/LogEntryPage.tsx`:
  - Metric type selector grid (Medication, Blood Pressure, Weight) — large tappable cards with icons
  - Selecting a type reveals the corresponding form below
- `src/features/medications/MedicationForm.tsx` + CSS module:
  - Dropdowns: Molecule → Drug profile, with drug options filtered by molecule
  - Dose presets from selected profile `availableDoses` plus manual dose input
  - Time field: defaults to "Now" (current time), editable via datetime-local input
  - Notes field: optional text input
  - Autofill: on mount, pre-select last-used molecule+profile+dose from settings
  - Save: creates entry with resolved values (`drugName` as molecule label, `brand` as formulation), updates lastMedication setting, navigates to dashboard

**Acceptance:**
- Opening the medication form shows last-used medication pre-selected
- Drug profile dropdown filters correctly by molecule
- Dose presets populate from selected profile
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

## Phase 1b — ADHD Focus Features

Phase 1b transforms Titrate from a generic health tracker into a specialised ADHD medication and cognition tracker. These tasks depend on the Phase 1 MVP (Tasks 1–15) being substantially complete — specifically, the database layer (Task 4), UI components (Task 5), routing (Task 6), and the medication logging flow (Tasks 8–9) must be in place.

Reference documents:
- [PHARMACOKINETICS.md](PHARMACOKINETICS.md) — Drug library, PK formulae, absorption models
- [COGNITIVE_TESTING.md](COGNITIVE_TESTING.md) — Test protocols, scoring, implementation specs
- [ARCHITECTURE.md](ARCHITECTURE.md) — Updated data model with new types

---

## Task 16: Extended Types & Database Migration

Add all new TypeScript types and migrate the Dexie schema for Phase 1b features.

**Deliverables:**
- `src/types/metrics.ts` updated:
  - `HeightData` interface (value, unit, source, notes)
  - `MealData` interface (name, templateId?, calories?, fat?, saturates?, carbohydrates?, sugars?, fibre?, protein?, salt?, notes?)
  - `NoteData` interface (text, tags?)
  - `CognitiveTestData` discriminated union (NBackResult, TrailMakingResult, DigitSpanResult, ReactionTimeResult) — full interfaces per COGNITIVE_TESTING.md
  - `MedicationData` extended with `drugId?`, `withFood?`, `referencePeak?`
  - `MetricEntry` union updated to include all new types
  - `MealTemplate` interface
  - `Drug`, `Phase`, `Molecule`, `ReleaseType` types for PK modelling
- `src/types/settings.ts` updated:
  - `ProfileSettings` interface (dateOfBirth?, sex?, heightUnit?)
  - Profile fields added to `Settings` type
- `src/db/database.ts`:
  - Dexie version 2 schema: adds `customDrugs` and `mealTemplates` tables
  - Migration from v1 → v2 (no data transformation needed, just new tables)
- `src/db/hooks.ts`:
  - `useMealTemplates()` — live query for meal templates
  - `useCustomDrugs()` — live query for user-added drugs
  - `useProfile()` — helper to read profile settings
- `src/db/operations.ts`:
  - `createMealTemplate(template)`, `updateMealTemplate(id, changes)`, `deleteMealTemplate(id)`
  - `createCustomDrug(drug)`, `updateCustomDrug(id, changes)`, `deleteCustomDrug(id)`
  - `setProfileField(key, value)` — wrapper for profile settings

**Acceptance:**
- All new types compile with `strict: true`
- Database migrates cleanly from v1 to v2 (existing data preserved)
- Can create/read/update meal templates and custom drugs via browser console

---

## Task 17: Drug Library Data File

Create the static drug library with all pre-built ADHD medication PK parameters.

**Deliverables:**
- `src/data/drug-library.ts`:
  - Exports `DRUG_LIBRARY: Drug[]` — array of 14 pre-built drug entries
  - All parameters from PHARMACOKINETICS.md: Ritalin IR, Ritalin LA, Concerta, Delmosart, Equasym XL, Medikinet XL, Elvanse, Vyvanse, Dexamfetamine IR, Adderall IR, Adderall XR, Atomoxetine (Strattera), Guanfacine XR (Intuniv), Guanfacine IR (Tenex), Viloxazine XR (Qelbree)
  - Helper functions: `getDrugById(id)`, `getDrugsByMolecule(molecule)`, `getAllDrugs()` (merges library + custom drugs)
  - Each entry has accurate `phases`, `tHalfHr`, `foodEffect`, `availableDoses` per the PHARMACOKINETICS.md specification
- Phase fractions validated to sum to 1.0 for each drug (add a build-time assertion or unit test)

**Acceptance:**
- `DRUG_LIBRARY` contains all drugs listed in PHARMACOKINETICS.md
- TypeScript types are satisfied — no type errors
- `getDrugById("concerta")` returns the Concerta entry with correct parameters
- Phase fractions sum to 1.0 for every drug

---

## Task 18: Pharmacokinetic Engine

Implement the core PK computation engine — the Bateman equation, multi-dose stacking, and normalised concentration curves.

**Deliverables:**
- `src/features/pharmacokinetics/pkEngine.ts`:
  - `computeKel(tHalfHr: number): number` — returns ln(2) / tHalfHr
  - `computePhaseConcentration(t: number, doseTime: number, phase: Phase, kEl: number, withFood: boolean, foodEffect: FoodEffect): number` — Bateman equation for one phase
  - `computeTotalConcentration(t: number, doses: DoseEvent[], drug: Drug): number` — sums all phases across all recent doses (within 5 × tHalfHr lookback window)
  - `computeConcentrationCurve(doses: DoseEvent[], drug: Drug, startTime: number, endTime: number, resolution: number): { time: number, concentration: number, normalised: number }[]` — generates the full curve at given resolution (default 1-minute intervals)
  - `computeReferencePeak(doses: DoseEvent[], drug: Drug, fromTime: number): number` — sweep 24h to find max concentration for normalisation
  - `deriveKaFromTpeak(tPeakHr: number, kEl: number): number` — numerical solver (Newton-Raphson) for custom drug entry
  - `deriveKaFromOnset(onsetHr: number): number` — rough inversion: 3 / onsetHr
- `src/features/pharmacokinetics/pkEngine.test.ts` (if Vitest is set up):
  - Unit tests verifying known PK profiles (e.g., Ritalin IR should peak at ~1.9hr, Concerta should show ascending profile with Tmax ~6-8hr)
  - Test multi-dose stacking (two IR doses 4hr apart should show correct superposition)
  - Test food effect application

**Acceptance:**
- `computeConcentrationCurve` for Ritalin IR produces a curve peaking at ~1.9 hours with correct decay
- Concerta produces an ascending profile with peak at ~6-8 hours
- Multi-dose stacking sums contributions correctly
- Food effect shifts the curve as expected (Medikinet XL with food vs without)

---

## Task 19: PK Concentration Chart

Build the UI component that displays the predicted plasma concentration timeline.

**Deliverables:**
- `src/features/pharmacokinetics/PkCurveChart.tsx` + CSS module:
  - Recharts `AreaChart` showing the normalised concentration curve (0–1 on Y-axis, time on X-axis)
  - Time range: from first dose of the day to 24 hours after last dose (or current time + 4 hours, whichever is longer)
  - Dose markers: vertical dashed lines at each dose time, with a small label showing the drug name and dose
  - Current time indicator: vertical line at the current time (if the chart shows current/future time)
  - Food flag indicator: small fork/knife icon on dose markers where `withFood` is true
  - Area fill under the curve using `--color-accent-muted`
  - Line colour: `--color-accent`
  - Responsive: fills available width, height ~200px
- Integration with Dashboard:
  - If the user has medication entries today, show the PK curve card on the dashboard below the summary cards
  - The chart auto-updates as new doses are logged

**Acceptance:**
- Logging a dose of Concerta 36mg shows an ascending concentration curve over ~10 hours
- Logging two doses of Ritalin IR 4 hours apart shows two overlapping peaks
- The "with food" flag visually adjusts the curve for Medikinet XL
- Chart is responsive and renders correctly on mobile

---

## Task 20: Medication Form — PK Integration

Extend the existing medication form with PK-related fields and drug library integration.

**Deliverables:**
- Update `src/features/medications/MedicationForm.tsx`:
  - Direct profile selection from library/custom profiles with molecule filtering
  - When a profile is selected, save `drugId` on the entry
  - Add "Taken with food" toggle (checkbox or switch) — defaults based on drug (e.g., always on for Medikinet XL, with a note explaining why)
  - After saving a dose, compute and store `referencePeak` on the entry (for normalisation)
- Update `src/features/medications/MedicationCatalog.tsx`:
  - Show PK information on library drugs (half-life, release type) as read-only metadata
  - Allow creating custom drugs with PK parameters (new form with phase editor)
  - Remove legacy type→brand→dosage linking UI from the logging path

**Acceptance:**
- Selecting Concerta from the profile selector stores the correct `drugId`
- "Taken with food" toggle is present and defaults correctly per drug
- Custom drug creation with PK parameters works (user can define phases, half-life, food effects)

---

## Task 21: Personal Profile Page

Build the profile settings page for DOB, sex, and body measurement preferences.

**Deliverables:**
- `src/features/profile/ProfilePage.tsx` + CSS module:
  - Date of birth: date input, stored as ISO 8601 string
  - Sex: select (male / female / other)
  - Height unit preference: toggle (cm / ft+in)
  - Display current weight and height from latest entries (read-only, with "last recorded" timestamp)
  - Link to log new height measurement
- Route: `/settings/profile` (linked from Settings page)
- Settings page updated: add "Profile" link/section
- All profile fields persist in settings DB

**Acceptance:**
- Can set DOB, sex, and height unit preference
- Data persists across refreshes
- Profile page shows latest weight and height from entry history

---

## Task 22: Height Logging

Add height as a loggable metric, with support for automated entry sources.

**Deliverables:**
- `src/features/height/HeightForm.tsx` + CSS module:
  - Height value (required), unit from settings (cm or ft+in)
  - Source selector: defaults to "manual", options: manual, api, device
  - Time field (defaults to now, editable)
  - Notes (optional)
  - Save creates entry with type "height"
- LogEntryPage updated: add Height to the metric type selector grid
- EntryDetailPage: render height entries in read-only and edit modes
- EntryCard: render height entries with appropriate icon (Ruler icon from Lucide)

**Acceptance:**
- Can log height with correct unit from settings
- Height entries appear in history, dashboard, and detail views
- Source field is stored correctly (defaults to "manual")

---

## Task 23: Meal Logging & Templates

Build the meal logging form and meal template management.

**Deliverables:**
- `src/features/meals/MealForm.tsx` + CSS module:
  - Meal name (required text input)
  - Template selector: dropdown of saved templates. Selecting a template auto-fills all fields. "Use template" button.
  - Nutritional fields (all optional): calories, fat, saturates, carbohydrates, sugars, fibre, protein, salt
  - Each field has appropriate units displayed (kcal, g, g, g, g, g, g, g)
  - Collapsible "Nutrition details" section — hides the macro fields by default to keep the form clean when only logging a meal name
  - Time field (defaults to now, editable)
  - Notes (optional)
  - "Save as template" checkbox — if checked, also saves the meal as a template for future use
- `src/features/meals/MealTemplateManager.tsx` + CSS module:
  - Route: `/settings/meals` (linked from Settings page)
  - List of saved meal templates with name and calorie summary
  - Tap to edit a template's nutritional values
  - Delete with ConfirmModal
  - "Add template" button for creating templates outside the logging flow
- LogEntryPage updated: add Meal to the metric type selector grid (UtensilsCrossed icon)
- EntryCard: render meal entries with calorie count (if available) and name

**Acceptance:**
- Can log a meal with just a name (no macros required)
- Can log a meal with partial macros (e.g., only calories)
- Can log a meal with full macros
- Selecting a template auto-fills the form
- "Save as template" creates a reusable template
- Meal templates can be managed in Settings
- **No "daily total" or completeness assumptions** — the UI never implies all meals are logged

---

## Task 24: Generic Notes

Add the ability to create free-text notes with optional tags.

**Deliverables:**
- `src/features/notes/NoteForm.tsx` + CSS module:
  - Text field (required, multi-line textarea)
  - Tags: comma-separated text input, or tap-to-add tag pills from common suggestions (illness, travel, stress, poor sleep, exercise, alcohol)
  - Time field (defaults to now, editable)
  - Save creates entry with type "note"
- LogEntryPage updated: add Note to the metric type selector grid (StickyNote icon)
- EntryCard: render note entries showing the first ~50 characters of text and any tags as pills
- EntryDetailPage: render note entries in read-only and edit modes
- Timeline integration: notes appear inline in the History view alongside other entries, clearly distinguished by their icon and tag pills

**Acceptance:**
- Can create a note with text and optional tags
- Notes appear in the history timeline at the correct timestamp
- Tags render as coloured pills on the entry card
- Can edit and delete notes like any other entry

---

## Task 25: Cognitive Test Infrastructure

Build the shared test infrastructure: state machine, timing utilities, test page routing, and result storage.

**Deliverables:**
- `src/features/cognitive-tests/testUtils.ts`:
  - `TestState` enum: `IDLE | INSTRUCTIONS | COUNTDOWN | RUNNING | COMPLETED`
  - `useTestStateMachine()` hook: manages transitions, prevents navigation during RUNNING
  - `useHighResTimer()` hook: wraps `performance.now()` for stimulus timing
  - `useVisibilityGuard()` hook: pauses/invalidates tests on tab switch (per COGNITIVE_TESTING.md rules)
  - `zScore(p: number): number` — Abramowitz & Stegun approximation for d-prime computation
  - `CountdownOverlay` component: 3-2-1 countdown between INSTRUCTIONS and RUNNING
- `src/features/cognitive-tests/CognitiveTestPage.tsx` + CSS module:
  - Route: `/tests` (add to nav bar as a 6th item, Brain icon from Lucide)
  - Grid of test cards showing: test name, last result summary, sparkline of recent sessions, "last tested" timestamp
  - "Run All Tests" button: queues all four tests in recommended order (RT → N-Back → TMT → Digit Span)
  - Tap a test card to start that individual test
- Route: `/tests/:testType` for individual test execution
- App.tsx updated with new routes

**Acceptance:**
- Cognitive test page is accessible from the navigation bar
- Test cards show last results (or "Not yet tested" state)
- Countdown overlay works with correct 3-2-1 timing
- Tab visibility detection pauses/flags tests correctly
- State machine prevents navigation during an active test

---

## Task 26: Reaction Time Test

Implement the simple and choice reaction time tests.

**Deliverables:**
- `src/features/cognitive-tests/ReactionTimeTest.tsx` + CSS module:
  - **Simple RT mode:**
    - Full-screen test area with fixation cross
    - Green circle stimulus (80px) appears after random ISI (1–4 seconds)
    - 25 stimulus trials + 5 catch trials (random order)
    - Response via tap/spacebar. Timing via `event.timeStamp` − stimulus onset
    - Anticipation detection (< 100ms) and lapse detection (> 1500ms)
  - **Choice RT mode:**
    - Left/right arrow stimulus at centre
    - Tap left/right screen half or press arrow keys
    - 40 stimulus trials + 5 catch trials
    - Anticipation threshold: 150ms, lapse threshold: 2000ms
  - Results screen: median RT, mean RT, SD, CV, fastest, slowest, anticipation count, lapse count, false alarms
  - Mode selector: simple or choice (simple is default)
  - Uses `requestAnimationFrame` for stimulus onset timing
- Results saved as entry with type "cognitive-test", data matching `ReactionTimeResult`

**Acceptance:**
- Simple RT completes in ~2 minutes with 30 trials
- Catch trials (no stimulus) are correctly detected — responding is a false alarm
- Response times are accurate to within a few milliseconds
- CV (coefficient of variation) is computed correctly
- Results are saved and appear in history

---

## Task 27: N-Back Test

Implement the N-Back working memory test.

**Deliverables:**
- `src/features/cognitive-tests/NBackTest.tsx` + CSS module:
  - N-level selector: 1-back, 2-back (default), 3-back
  - Letter stimulus (72px+ font) displayed for 500ms, fixation cross for 2000ms ISI
  - 20 scorable trials + N buffer trials (22 total for 2-back)
  - 30% target ratio (6 of 20 scorable trials are matches)
  - Large "MATCH" button (and spacebar on desktop) — tap when current letter matches N-back
  - Sequence generation with constraints (no consecutive targets, no lure matches)
  - Progress bar showing trial count
  - No per-trial feedback during the test
  - Results screen: d-prime, accuracy, mean hit RT
  - d-prime computation using log-linear corrected hit/FA rates and z-score transform
- Instructions screen with 3 worked examples showing visual arrows for the match concept
- Results saved as entry with type "cognitive-test", data matching `NBackResult`

**Acceptance:**
- Test runs for ~55 seconds (22 trials × 2.5s)
- d-prime is computed correctly (verified against manual calculation)
- Accuracy and hit RT are reported
- Sequence has correct target ratio and respects generation constraints
- Results are saved to the database

---

## Task 28: Trail Making Test

Implement the Trail Making Test (Parts A and B) using Canvas.

**Deliverables:**
- `src/features/cognitive-tests/TrailMakingTest.tsx` + CSS module:
  - **Part A:** 25 numbered circles (1–25), tap in order
  - **Part B:** 25 circles alternating numbers and letters (1→A→2→B→...→13)
  - Canvas rendering:
    - Circle layout via Poisson disk sampling (Bridson's algorithm)
    - Minimum distance constraint between circles
    - Path crossing validation (regenerate if > 3 crossings)
    - 30px edge padding
    - Responsive canvas sizing (minimum 300×300px)
  - Circle states: inactive (muted), current target (accent pulse), completed (accent fill with connecting line)
  - Error handling: wrong tap → red flash (200ms), error counted, does not advance
  - Active trail line from last completed circle to finger/cursor position
  - Timer: starts on first correct tap, stops on last
  - Practice round: 5 circles before the real test (results discarded)
  - Results screen: completion time, error count, per-segment times
  - Part A then Part B (optional — user can skip Part B)
  - B/A ratio computed and displayed when both parts are completed
- Results saved as entry with type "cognitive-test", data matching `TrailMakingResult` (one entry per part)

**Acceptance:**
- 25 circles are evenly distributed on the canvas without excessive overlap
- Tapping the correct circle advances the trail with a connecting line
- Tapping the wrong circle flashes red and counts an error
- Completion time is accurate
- Canvas renders correctly on different screen sizes
- Part B correctly alternates numbers and letters

---

## Task 29: Digit Span Test

Implement the Digit Span test (forward and backward modes).

**Deliverables:**
- `src/features/cognitive-tests/DigitSpanTest.tsx` + CSS module:
  - Mode selector: Forward or Backward (or both sequentially)
  - **Digit presentation:**
    - Digits 1–9 (no zero), shown one at a time at 1/second (800ms visible, 200ms blank)
    - Large centred font (48px+)
    - "Get ready..." screen for 1 second before each sequence
  - **Input:**
    - On-screen number pad (3×3 grid of 1–9, plus backspace and submit)
    - Entered digits shown as filled dots above the pad
    - For backward mode: clear "Enter digits in REVERSE order" label
    - Backward confusion detection: if user enters forward sequence, show reminder toast
  - **Sequence generation:**
    - No digit repeats within a sequence
    - No ascending/descending runs of 3+
    - Two different sequences per span length
  - **Progression:**
    - Forward: start at span 3, increase by 1
    - Backward: start at span 2, increase by 1
    - 2 trials per span. Both wrong → test ends
    - Max span: 9 (forward), 8 (backward)
  - Results screen: max span, total correct trials, mode
- Results saved as entry with type "cognitive-test", data matching `DigitSpanResult`

**Acceptance:**
- Digits appear one at a time with correct timing (1 per second)
- Number pad works on mobile and desktop
- Forward mode: user enters digits in same order
- Backward mode: user enters digits in reverse order
- Test stops when both trials at a span are failed
- Max span is correctly computed

---

## Task 30: Cognitive Test Results & Trends

Add cognitive test results to the trends page and history view, with medication correlation readiness.

**Deliverables:**
- History page updated:
  - Cognitive test entries render with appropriate icons and summary (e.g., "N-Back · d' = 2.3 · 90%")
  - Filter includes cognitive test types
- Trends page updated:
  - New metric type in selector: "Cognitive Tests"
  - Sub-selector for specific test type (N-Back, Trail Making, Digit Span, Reaction Time)
  - **Reaction Time trends:** Line chart of median RT over time. Secondary line for CV. Summary stats.
  - **N-Back trends:** Line chart of d-prime over time. Summary stats.
  - **Trail Making trends:** Dual line (Part A, Part B completion times). B/A ratio chart.
  - **Digit Span trends:** Line chart of max span (forward/backward as separate lines).
  - Baseline period shading: first 5 sessions shown with distinct visual treatment (dashed line or shaded band)
- Dashboard updated:
  - If cognitive tests have been taken today, show a summary card (e.g., "Tests: 2 completed")

**Acceptance:**
- Cognitive test entries appear correctly in history with appropriate cards
- Each test type has a dedicated trend chart with correct data
- Baseline period (first 5 sessions) is visually distinguished
- Summary statistics are mathematically correct

---

## Task 31: Update Dashboard for Phase 1b

Extend the dashboard to show the PK curve, recent cognitive test results, and new entry types.

**Deliverables:**
- Dashboard page updated:
  - **PK curve card:** If medication doses are logged today, show the predicted concentration curve (from Task 19). Full-width card below the summary grid.
  - **Summary grid expanded:** Add cards for cognitive tests (today's count), meals (today's logged total, with explicit "logged" qualifier), and notes (today's count)
  - **Recent entries:** Include all new entry types (meals, notes, cognitive tests, height) with appropriate icons and summaries
  - **Quick actions:** The "+ Add entry" card offers quick access to all entry types (not just medication/BP/weight)
- EntryCard updated: handle rendering of all new entry types with appropriate icons:
  - Meal: UtensilsCrossed icon, show name + calories if available
  - Note: StickyNote icon, show first ~50 chars + tag pills
  - Cognitive test: Brain icon, show test type + primary score
  - Height: Ruler icon, show value + unit

**Acceptance:**
- PK curve appears on dashboard when medication doses exist for today
- All new entry types render correctly in the recent entries list
- Summary cards for new types show correct counts/values
- Quick-add flow supports all entry types

---

## Task Dependency Graph

```
Phase 1 (Tasks 1–15):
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

Phase 1b (Tasks 16–31) — all depend on Phase 1 core (Tasks 1–11):
Task 16 (Extended Types & DB Migration) — after Task 4
  ├─► Task 17 (Drug Library Data) — after Task 16
  │    └─► Task 18 (PK Engine) — after Task 17
  │         └─► Task 19 (PK Chart) — after Task 18, Task 14
  │              └─► Task 20 (Med Form PK Integration) — after Task 19, Task 9
  ├─► Task 21 (Profile Page) — after Task 16, Task 7
  ├─► Task 22 (Height Logging) — after Task 16, Task 10
  ├─► Task 23 (Meal Logging & Templates) — after Task 16, Task 10
  ├─► Task 24 (Generic Notes) — after Task 16, Task 10
  ├─► Task 25 (Cognitive Test Infrastructure) — after Task 16, Task 6
  │    ├─► Task 26 (Reaction Time Test) — after Task 25
  │    ├─► Task 27 (N-Back Test) — after Task 25
  │    ├─► Task 28 (Trail Making Test) — after Task 25
  │    └─► Task 29 (Digit Span Test) — after Task 25
  └─► Task 30 (Cognitive Trends) — after Tasks 26–29, Task 14
       └─► Task 31 (Dashboard Phase 1b) — after Tasks 19, 22, 23, 24, 30, Task 12
```

---

## Polishing Plan — Settings & Profile UX Refactor (Pending Approval)

This section is the implementation plan only (no feature code changes yet), grouped by requested scope.

### 1) Doc Updates

- [ ] Update `docs/ARCHITECTURE.md` data model rules:
  - Clarify **immutable measurement storage** for weight entries (`data.value` + `data.unit` as entered, no DB normalization).
  - Clarify **height storage contract** for height entries (`data.value` is always total inches in DB).
  - Clarify that **global display units** are applied at render-time via conversion helpers, not persisted rewrites.
- [ ] Update `docs/DESIGN.md` settings/state behavior:
  - Add explicit **theme mode state** (`system | light | dark`) and fallback behavior (system unavailable => dark).
  - Document where and how the theme selector appears in Settings UX.
  - Document that global units live in Settings (not Profile) and drive both default form units and app-wide display conversion.
- [ ] Update user-facing documentation location:
  - `docs/USER_GUIDE.md` does **not** currently exist in this repo.
  - Plan: update `docs/REQUIREMENTS.md` user-flow language for Settings navigation and unit location now, and (optionally) create `docs/USER_GUIDE.md` in a follow-up if you want a dedicated guide file.
- [ ] Update `docs/TASKS.md` (this file) with this polishing plan section.

Planned doc files to touch:
- `docs/ARCHITECTURE.md`
- `docs/DESIGN.md`
- `docs/REQUIREMENTS.md` (as USER_GUIDE substitute unless you want a new file created)
- `docs/TASKS.md`

### 2) DB / State Updates

- [ ] Extend theme settings type and resolution logic:
  - Change theme union from current `dark | light` to `system | light | dark`.
  - Add a shared resolver that converts stored mode into active UI theme (`system` respects `prefers-color-scheme`, fallback dark).
- [ ] Apply theme globally on app startup and setting changes:
  - Ensure `<html data-theme="light|dark">` is set from resolved mode.
  - Keep accent initialization compatible with theme initialization.
- [ ] Move measurement preferences into global Settings keys:
  - Keep `weightUnit` as global display/input preference.
  - Add/normalize a **global height display/input preference** key in settings (instead of profile-scoped height unit).
- [ ] Keep entries immutable for measurement units:
  - Weight logs continue storing entered unit/value exactly.
  - Height logs store total inches in DB regardless of input UI mode.
- [ ] Introduce shared measurement conversion utilities for runtime rendering:
  - Convert immutable stored values into selected global display unit in cards/details/charts/forms.
  - Conversion used for display and default input selection only; no backfill migration rewriting historical entries.

Planned DB/state files to touch:
- `packages/web/src/types/settings.ts`
- `packages/web/src/db/hooks.ts`
- `packages/web/src/db/operations.ts` (only if helper wrappers/keys are needed)
- `packages/web/src/features/settings/theme.ts`
- `packages/web/src/main.tsx` (or `App.tsx` if theme init is centralized there)
- `packages/web/src/types/metrics.ts` (height value semantics comment/type tightening if needed)
- `packages/web/src/db/database.ts` (no Dexie schema table change expected; only if typed contracts need clarifying comments)

### 3) UI / Component Updates

- [ ] Settings page navigation consolidation:
  - Replace separate large section cards (Profile/Meals/Medications) with one **Data Management** section.
  - Render full-width, row-style nav links (iOS-style) for Profile, Meals, Medications routes.
- [ ] Settings appearance + units controls:
  - Add Theme selector (segmented control or existing `Select`) with `System / Light / Dark`.
  - Keep accent selector.
  - Replace bulky weight unit button group with lower-profile control (`Select` or segmented style consistent with new hierarchy).
  - Demote “Export JSON” to secondary/ghost style.
- [ ] Profile page measurement UX:
  - In “Latest Measurements”, remove separate text CTA.
  - Make whole rows clickable to `/log?type=weight` and `/log?type=height`.
  - Adjust typography/layout so labels (Weight/Height) visually match value emphasis and fix spacing issues.
  - Remove unit preferences block from Profile (unit ownership is Settings-global).
- [ ] Height form input behavior:
  - If global height unit is `ft_in`, render two side-by-side number inputs (Feet, Inches).
  - On submit, combine to total inches and persist inches-only value.
  - If global height unit is metric, retain single numeric input and convert to inches before save.
- [ ] Measurement display propagation across app:
  - Update display formatting in cards/detail/dashboard/trends to respect global display unit while reading immutable stored data.
  - Ensure edit forms and log forms default to current global unit preference.

Planned UI/component files to touch:
- `packages/web/src/features/settings/SettingsPage.tsx`
- `packages/web/src/features/settings/SettingsPage.module.css`
- `packages/web/src/features/profile/ProfilePage.tsx`
- `packages/web/src/features/profile/ProfilePage.module.css`
- `packages/web/src/features/height/HeightForm.tsx`
- `packages/web/src/features/height/HeightForm.module.css`
- `packages/web/src/features/weight/WeightForm.tsx` (global unit consumption consistency)
- `packages/web/src/components/EntryCard/EntryCard.tsx`
- `packages/web/src/pages/DashboardPage.tsx`
- `packages/web/src/pages/EntryDetailPage.tsx`
- `packages/web/src/pages/TrendsPage.tsx`
- `packages/web/src/pages/LogEntryPage.tsx` (if default metric/unit wiring needs updates)

### Sequence of Execution After Approval

- [ ] Step 1: Implement shared settings/theme/unit state updates and conversion helpers.
- [ ] Step 2: Refactor Settings UI (Data Management rows, Theme control, unit control, export button hierarchy).
- [ ] Step 3: Refactor Profile “Latest Measurements” row interactions and typography.
- [ ] Step 4: Implement dual-input ft/in height form and inches-only persistence.
- [ ] Step 5: Propagate display-unit conversion to EntryCard, Dashboard, Entry Detail, and Trends.
- [ ] Step 6: Update docs (`ARCHITECTURE.md`, `DESIGN.md`, `REQUIREMENTS.md`) to match final implementation details.
- [ ] Step 7: Run lint/typecheck/build + manual UI verification for Settings/Profile/Log flows.
