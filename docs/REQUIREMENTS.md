# Titrate — Product Requirements

## Vision

Titrate is a personal health metrics tracker built for privacy-conscious users who want full ownership of their data. It runs as a local-first web application accessible from any device, with an optional self-hosted sync server for multi-device use. It is a practical tool, not a commercial product — scope is kept intentionally tight.

---

## Core Principles

1. **Offline-first**: The app works entirely without a network. Data lives on-device in the browser.
2. **Privacy by default**: No third-party analytics, no cloud dependency, no accounts required.
3. **Extensible data model**: New metric types can be added without schema migrations or code rewrites.
4. **Correlation-ready**: Every data point is stored with precise timestamps and metadata so that cross-metric analysis (e.g., "does my blood pressure improve on days I take medication X?") is possible from day one — even if the analysis UI comes later.
5. **Data safety**: Accidental data loss must be structurally prevented. Edits require deliberate action; deletes require confirmation.
6. **Minimal footprint**: Small bundle, fast load, no unnecessary dependencies.
7. **Progressive enhancement**: Starts as a standalone PWA; gains sync, wearable integration, and richer analytics over time.

---

## Users

Single user (the owner). Multi-user is explicitly out of scope. Authentication only becomes relevant when the self-hosted sync server is introduced (a simple token or passphrase is sufficient).

---

## Feature Phases

### Phase 1 — MVP (Starting Point)

These features ship first. The app is usable day-one for manual health logging.

| Feature | Detail |
|---|---|
| **Medication logging** | Direct profile selection: molecule → drug profile → dose. Users choose from the built-in PK drug library (or custom profiles they create), then set dose/time. The form autofills with the most recently used molecule+profile+dose combination so daily logging is ≤ 2 taps. Support multiple entries per day. See [Medication Catalog](#medication-catalog) for the full model. |
| **Blood pressure logging** | Systolic, diastolic (mmHg). Optional: pulse (bpm) which creates/links to a heart rate entry at the same time, arm used, body position, source/device. |
| **Heart rate logging** | Standalone heart rate entry with time, optional source, optional notes. Also auto-created when pulse is entered on a blood pressure log. |
| **Weight logging** | Value in kg or lbs. Unit preference stored in settings. Optional source/device. |
| **Entry history** | Scrollable, filterable list of all logged entries, grouped by date. Filter by metric type. |
| **Basic trend charts** | Line charts for weight and blood pressure over a selectable time range (7d / 30d / 90d / all). |
| **Quick-add flow** | From the home screen, ≤ 2 taps to reach a pre-filled entry form. Medication form auto-selects the most recently used molecule+profile+dose combo. |
| **Entry editing & deletion** | All entries are editable and deletable. Editing requires tapping into a detail view first (not inline) to prevent accidental changes. Deletion requires a confirmation modal ("Delete this entry? This cannot be undone."). |
| **Timestamp handling** | When logging, time defaults to "Now." The user can manually edit it to any past time (for entries logged after the fact). The database stores `occurredAt` (when the event happened) separately from `createdAt` (when it was recorded). See [Timestamp Semantics](#timestamp-semantics). |
| **Dark theme** | Dark background, light text, single accent colour. Theme values defined as CSS custom properties. |
| **PWA installable** | Service worker for offline caching. Web app manifest for "Add to Home Screen" on Android/desktop. |
| **Data export** | Export all data as JSON. This is the backup/portability mechanism until sync exists. |
| **Settings** | Unit preferences (metric/imperial), accent colour selection, data export trigger. |

### Phase 1b — ADHD Focus Features

Built immediately after Phase 1 MVP. These features transform Titrate from a generic health tracker into a specialised ADHD medication and cognition tracker.

| Feature | Detail |
|---|---|
| **Personal profile** | Date of birth, sex (male/female/other), height (cm or ft/in). Stored in settings. These values may be entered manually initially but the data model must support automated updates (e.g., height from a smart scale API in the future). Each profile field is recorded with a `recordedAt` timestamp and an optional `source` (manual, api, device) so that when automated integrations are added later, the system can distinguish manual from automated entries and handle multiple readings over time. |
| **Pharmacokinetic modelling** | Predict plasma concentration curves for ADHD medications using a multi-phase one-compartment PK model. Ships with a pre-built library of common ADHD medications (methylphenidate and amphetamine formulations) with researched absorption/elimination parameters. Users can add custom drugs. The PK curve is computed client-side and displayed as a timeline chart overlaid with dose events. See [PHARMACOKINETICS.md](PHARMACOKINETICS.md) for the full drug library and formulae. |
| **Drug library** | Pre-populated medication catalog with pharmacokinetic parameters for: Ritalin (IR), Ritalin LA, Concerta, Delmosart, Equasym XL, Medikinet XL (methylphenidate); Elvanse/Vyvanse, Dexamfetamine, Adderall, Adderall XR (amphetamines); Strattera (atomoxetine); Intuniv, Tenex (guanfacine); Qelbree (viloxazine). Each drug entry includes absorption phases, elimination half-life, food effects, and available doses. Users can add custom drugs with their own parameters. |
| **Cognitive testing** | Four in-app cognitive tests: N-Back (working memory), Trail Making (attention/executive function), Digit Span (short-term memory), Reaction Time (processing speed). Tests are taken directly in the app — the user performs the test on-screen and results are auto-logged. See [COGNITIVE_TESTING.md](COGNITIVE_TESTING.md) for protocols, scoring, and implementation specs. |
| **Meal logging** | Log meals with optional nutritional information matching standard food labelling: calories (kcal), fat (g), of which saturates (g), carbohydrates (g), of which sugars (g), fibre (g), protein (g), salt (g). **All macro fields are optional at every level** — the user may log just a meal name, or a meal name with only calories, or with full macros. No assumption of completeness is ever made: some meals won't be logged at all, and some logged meals will have incomplete macros. Supports user-defined meal templates (saved food items with pre-filled macros) for frequently eaten foods. |
| **Generic notes** | Free-text timestamped notes not tied to any specific metric. Useful for flagging contextual information: illness, travel, stressful events, sleep changes, or anything that might explain anomalies in the data. Notes are visible on the timeline and can be seen when reviewing data for a given day. This enables manual data cleaning in the future (e.g., exclude days flagged with "ill" from trend analysis). |

### Phase 2 — Enrichment

Added once Phase 1 and 1b are stable and in daily use.

| Feature | Detail |
|---|---|
| **Custom metric types** | User-defined metrics via a form builder: name, category, and a list of fields (number, text, enum, time, boolean). Entries for custom types use the same storage and display pipeline. |
| **Richer visualisations** | Calendar heatmaps (medication adherence), overlay charts (BP vs weight vs cognitive scores), statistical summaries (averages, min/max, std dev). PK concentration curves overlaid with cognitive test results for medication-cognition correlation. |
| **Timestamp uncertainty** | Allow the user to mark an entry's time as "approximate" or "estimated." Stored as `occurredAtPrecision` on the entry. Analysis views can flag or de-weight imprecise points to avoid false correlations. |
| **CSV export** | Per-metric-type CSV export for spreadsheet analysis. |
| **Medication reminders** | Optional push notifications via the Notifications API for scheduled medications. |
| **Data import** | Import from a previously exported JSON file, with duplicate detection. |

### Phase 3 — Sync & Connected Devices

Requires the home server component.

| Feature | Detail |
|---|---|
| **Self-hosted sync server** | A lightweight server that accepts, stores, and distributes metric entries across devices. Runs alongside the static frontend on the same host. |
| **Multi-device sync** | Conflict-free replication of entries between browser instances via the sync server. |
| **Wearable integration (sleep)** | Ingest sleep data from a wearable. Two paths considered: (a) Web Bluetooth from the phone PWA, pushing to sync server; (b) a small companion process on the home server polling the wearable's API/BLE dongle. The phone path is preferred — fewer moving parts. |
| **Heart rate data** | Continuous or spot-check HR from the same wearable pipeline. |
| **Correlation analysis** | Cross-metric analysis: e.g., "does my BP trend lower on days I logged medication?" Simple statistical views, not ML. |

### Phase 4 — Nice-to-Haves (Backlog)

Not planned, but the architecture should not prevent them.

- Shareable read-only dashboards (e.g., show a doctor a link)
- PDF report generation
- Multiple user profiles on the same server
- Integration with Apple Health / Google Fit export files
- Barcode scanning for medication lookup

---

## Medication Catalog

Medication logging uses direct PK drug profiles. The conceptual hierarchy is: **molecule → formulation/profile → dose**. This keeps logging simple while preserving pharmacokinetic fidelity.

### Hierarchy

```
Molecule (e.g., "Methylphenidate", "Lisdexamfetamine", "Atomoxetine")
  └── Drug profile (e.g., "Concerta", "Medikinet XL", "Ritalin")
        └── Dose strength (e.g., "18 mg", "36 mg", "54 mg")
```

### How it works

1. **Molecule dropdown**: Lists molecules represented in the library and custom profiles.
2. **Drug profile dropdown**: Lists profiles filtered to the selected molecule (library + custom).
3. **Dose presets + manual dose input**: Presets come from the selected profile's `availableDoses`; users can still type a custom dose.
4. **Autofill**: On opening the medication form, the last-used molecule+profile+dose combination is pre-selected. For daily medications that don't change, logging is just: open form → confirm → save.
5. **Managing profiles**: "Manage Medications" in Settings shows all library profiles (read-only) and lets users create/delete custom profiles with full PK parameters.

### Pre-built drug library

The app ships with a pre-populated catalog of ADHD medications with full pharmacokinetic parameters. Library drugs have `isCustom: false` and cannot be deleted (only hidden). Users can add custom drugs with `isCustom: true`. The library includes all common methylphenidate formulations (Ritalin, Ritalin LA, Concerta, Delmosart, Equasym XL, Medikinet XL), amphetamine formulations (Elvanse/Vyvanse, Dexamfetamine, Adderall, Adderall XR), and non-stimulants (Strattera, Intuniv, Tenex, Qelbree). See [PHARMACOKINETICS.md](PHARMACOKINETICS.md) for the complete library.

### Why molecule and profile metadata matter

Molecule and formulation-level profile metadata (release mechanism, pharmacokinetic parameters) enable:
- Predicted plasma concentration curves after dosing
- Correlation of cognitive test results with estimated drug levels
- Understanding of food effects on absorption
- Multi-dose stacking visualisation

### Data stored per medication entry

When a medication entry is logged, the entry's `data` field stores the resolved values (`drugName`, `brand`, `dose`, `doseUnit`) as flat strings/numbers — not foreign keys to the catalog. Additionally, the `drugId` (reference to the drug library entry) is stored so the PK model can compute concentration curves. The entry remains self-describing even if the catalog changes later (the resolved text values are preserved), while the `drugId` enables PK computation. If the drug library entry is modified, the PK curve for historical doses updates accordingly — this is intentional, as PK parameter corrections should retroactively improve curve accuracy.

### "Taken with food" flag

Each medication dose entry includes an optional `withFood` boolean. When true, the PK model applies the drug's food effect parameters (absorption lag shift and rate multiplier). This is particularly important for medications like Medikinet XL (must be taken with food) and guanfacine (high-fat meals significantly increase exposure).

---

## Timestamp Semantics

Every entry has two timestamps:

| Field | Meaning | Set by |
|---|---|---|
| `occurredAt` | When the event actually happened (when you took the pill, when the BP was measured) | User — defaults to "Now", but editable |
| `createdAt` | When the entry was created in the app | System — automatic, immutable |

### Why this matters

If you take a medication at 8:00 AM but don't log it until 9:15 AM, those are different times. For correlation analysis (e.g., "did I take my morning dose before or after my BP reading?"), `occurredAt` is the relevant timestamp. `createdAt` exists for audit/sync purposes and is never shown to the user as the "time" of an entry.

### Uncertainty in timestamps (future consideration)

Sometimes `occurredAt` is a guess ("I think I took it around 8 AM"). The data model reserves an optional `occurredAtPrecision` field (see Architecture doc) that can be populated in a future phase to indicate confidence. Possible values: `exact`, `approximate`, `estimated`. This enables future analysis to flag or de-weight imprecise data points when looking for correlations. **Not built in Phase 1** — but the field exists in the schema so it can be added without migration.

---

## Data Safety Rules

Preventing accidental data loss is a core requirement, not a nice-to-have.

| Action | Protection |
|---|---|
| **Creating an entry** | No extra confirmation needed — this is the primary action and should be fast. |
| **Editing an entry** | Entry must be opened in a detail/edit view first. Fields are read-only by default; the user taps an "Edit" button to unlock them. This prevents accidental changes while scrolling or tapping. |
| **Deleting an entry** | A confirmation modal must be shown: "Delete this [medication/blood pressure/weight] entry from [date]? This cannot be undone." Two buttons: "Cancel" (default/primary) and "Delete" (danger style). No swipe-to-delete — it's too easy to trigger accidentally. |
| **Bulk actions** | Not in Phase 1. If added later, require explicit selection mode and a separate confirmation step. |
| **Data export** | Always available as a safety net. Encouraged by a periodic prompt ("You haven't exported your data in 30 days"). |

---

## Metric Types — Detailed Field Definitions

These are the built-in metric types that ship with Phase 1. The data model treats them identically to any user-defined type — they are simply pre-configured.

### Medication

| Field | Type | Required | Notes |
|---|---|---|---|
| `drugName` | string | yes | Molecule label (e.g., "Methylphenidate"). |
| `brand` | string | yes | Formulation/profile name (e.g., "Concerta", "Ritalin LA"). |
| `dose` | number | yes | |
| `doseUnit` | string | yes | Unit options are sourced from existing catalog values and can grow over time. |
| `route` | enum (oral, sublingual, topical, inhaled, injection, other) | no | Optional route metadata (not required for PK profile selection flow). |
| `notes` | string | no | |

### Blood Pressure

| Field | Type | Required | Notes |
|---|---|---|---|
| `systolic` | number | yes | mmHg |
| `diastolic` | number | yes | mmHg |
| `pulse` | number | no | bpm; when provided a linked heart rate entry is created so edits stay in sync |
| `pulseEntryId` | string | no | Internal pointer to the linked heart rate entry (created automatically) |
| `source` | string | no | Free-text device/source label shared with weight/heart rate forms |
| `arm` | enum (left, right) | no | |
| `position` | enum (sitting, standing, lying) | no | |
| `notes` | string | no | |

### Weight

| Field | Type | Required | Notes |
|---|---|---|---|
| `value` | number | yes | |
| `unit` | enum (kg, lbs) | yes | Pulled from user settings |
| `source` | string | no | Free-text device/source label shared with blood pressure/heart rate forms |
| `notes` | string | no | |

### Heart Rate

| Field | Type | Required | Notes |
|---|---|---|---|
| `bpm` | number | yes | |
| `source` | string | no | Free-text device/source label shared with blood pressure/weight forms |
| `notes` | string | no | |

### Height

| Field | Type | Required | Notes |
|---|---|---|---|
| `value` | number | yes | |
| `unit` | enum (cm, ft_in) | yes | From user settings |
| `source` | enum (manual, api, device) | yes | Defaults to "manual"; future integrations may set "api" or "device" |
| `notes` | string | no | |

### Cognitive Test

| Field | Type | Required | Notes |
|---|---|---|---|
| `testType` | enum (n_back, trail_making, digit_span, reaction_time) | yes | Discriminator for the specific test |
| `...testSpecificFields` | varies | yes | See [COGNITIVE_TESTING.md](COGNITIVE_TESTING.md) for full per-test field definitions |
| `interrupted` | boolean | yes | True if the user switched tabs during the test |
| `durationMs` | number | yes | Total test duration in milliseconds |

### Meal

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | Description of the meal (e.g., "Lunch — chicken wrap") |
| `templateId` | string | no | Reference to a saved meal template, if used |
| `calories` | number | no | kcal |
| `fat` | number | no | grams |
| `saturates` | number | no | grams — "of which saturates" |
| `carbohydrates` | number | no | grams |
| `sugars` | number | no | grams — "of which sugars" |
| `fibre` | number | no | grams |
| `protein` | number | no | grams |
| `salt` | number | no | grams |
| `notes` | string | no | |

**Important:** All nutritional fields are optional. A meal entry with just a name and no macros is valid. The app must never assume completeness of nutritional tracking — no "daily total" calculations should imply the user logged all meals. If showing a daily summary, clearly label it "logged total" not "daily total."

### Meal Template (not an entry type)

Stored separately in the database. Allows users to save frequently eaten foods with pre-filled nutritional data for fast logging.

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | UUID |
| `name` | string | yes | e.g., "Protein bar — Grenade Oreo" |
| `calories` | number | no | kcal |
| `fat` | number | no | grams |
| `saturates` | number | no | grams |
| `carbohydrates` | number | no | grams |
| `sugars` | number | no | grams |
| `fibre` | number | no | grams |
| `protein` | number | no | grams |
| `salt` | number | no | grams |
| `createdAt` | number | yes | Unix ms |
| `updatedAt` | number | yes | Unix ms |

### Note

| Field | Type | Required | Notes |
|---|---|---|---|
| `text` | string | yes | Free-form text |
| `tags` | string[] | no | Optional tags for categorisation (e.g., "illness", "travel", "stress") |

### Sleep (Phase 3 — deferred)

Sleep data structure is deferred. The shape of sleep data depends on which wearable/API provides it, and designing a structure now would likely require rewriting when the integration source is known. Sleep tracking will be specified when the source is identified.

### Heart Rate (Phase 3)

| Field | Type | Required | Notes |
|---|---|---|---|
| `bpm` | number | yes | |
| `type` | enum (resting, active, spot-check) | yes | |
| `source` | enum (manual, wearable) | yes | |
| `notes` | string | no | |

---

## User Stories (Phase 1)

1. As a user, I open the app on my phone and within two taps I have logged that I took 36 mg of Concerta at 8:00 AM — the form remembers my usual medication profile and pre-fills everything.
2. As a user, I switch to a different methylphenidate formulation. I select that profile directly in the medication form, and if it is not in the library I add it as a custom profile in Settings.
3. As a user, I log my blood pressure reading after a doctor's visit with systolic, diastolic, and pulse.
4. As a user, I weigh myself in the morning and log it; the app shows me a line chart of the last 30 days.
5. As a user, I scroll through my medication history to check whether I took my evening dose yesterday.
6. As a user, I realise I logged the wrong dose for this morning's entry. I tap the entry, tap "Edit", fix the dose, and save.
7. As a user, I accidentally created a duplicate entry. I tap it, tap "Delete", and confirm in the modal that appears.
8. As a user, I took my medication at 8 AM but forgot to log it. At 9:15 AM I open the app and change the time from "Now" to "8:00 AM" before saving.
9. As a user, I export my data as JSON and save it to my computer as a backup.
10. As a user, I change the accent colour in settings and the entire UI updates immediately.
11. As a user, I install the app to my Android home screen and it opens full-screen without a browser chrome.

## User Stories (Phase 1b)

12. As a user, I log my morning dose of Concerta 36 mg and see a predicted plasma concentration curve showing how the drug level will rise and fall over the next 12 hours.
13. As a user, I take a 2-minute Reaction Time test on my phone at 10 AM and the result is automatically saved with a timestamp — I can see my median RT and variability.
14. As a user, I compare my N-Back d-prime scores over the past month and see that my working memory is better on days when my medication is at peak concentration.
15. As a user, I log "Lunch — chicken salad" with just the calorie count (I don't know the macros), and that's fine — the app doesn't complain about missing fields.
16. As a user, I add a note saying "Coming down with a cold" so I can later exclude today's cognitive test results from my trend analysis.
17. As a user, I set up my profile with date of birth and sex so this information is available for future analysis features.
18. As a user, I create a meal template for my usual breakfast so I can log it with one tap each morning.
19. As a user, I flag that I took my Medikinet XL with breakfast (food flag) and the PK curve adjusts to show the food-effect absorption profile.

---

## Out of Scope (Permanently)

- AI-powered health recommendations or diagnoses
- Integration with insurance or healthcare provider systems
- Social features, sharing, or community
- Monetisation of any kind
