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
| **Medication logging** | Hierarchical selection: medication type → brand → dosage, with cascading dropdowns. All options are user-defined and manageable in-app (add new types, brands, dosages at any time). The form autofills with the most recently used combination so daily logging is ≤ 2 taps. Support multiple entries per day. See [Medication Catalog](#medication-catalog) for the full model. |
| **Blood pressure logging** | Systolic, diastolic (mmHg). Optional: pulse (bpm), arm used, body position. |
| **Weight logging** | Value in kg or lbs. Unit preference stored in settings. |
| **Entry history** | Scrollable, filterable list of all logged entries, grouped by date. Filter by metric type. |
| **Basic trend charts** | Line charts for weight and blood pressure over a selectable time range (7d / 30d / 90d / all). |
| **Quick-add flow** | From the home screen, ≤ 2 taps to reach a pre-filled entry form. Medication form auto-selects the most recently used type+brand+dose combo. |
| **Entry editing & deletion** | All entries are editable and deletable. Editing requires tapping into a detail view first (not inline) to prevent accidental changes. Deletion requires a confirmation modal ("Delete this entry? This cannot be undone."). |
| **Timestamp handling** | When logging, time defaults to "Now." The user can manually edit it to any past time (for entries logged after the fact). The database stores `occurredAt` (when the event happened) separately from `createdAt` (when it was recorded). See [Timestamp Semantics](#timestamp-semantics). |
| **Dark theme** | Dark background, light text, single accent colour. Theme values defined as CSS custom properties. |
| **PWA installable** | Service worker for offline caching. Web app manifest for "Add to Home Screen" on Android/desktop. |
| **Data export** | Export all data as JSON. This is the backup/portability mechanism until sync exists. |
| **Settings** | Unit preferences (metric/imperial), accent colour selection, data export trigger. |

### Phase 2 — Enrichment

Added once Phase 1 is stable and in daily use.

| Feature | Detail |
|---|---|
| **Custom metric types** | User-defined metrics via a form builder: name, category, and a list of fields (number, text, enum, time, boolean). Entries for custom types use the same storage and display pipeline. |
| **Richer visualisations** | Calendar heatmaps (medication adherence), overlay charts (BP vs weight), statistical summaries (averages, min/max, std dev). |
| **Timestamp uncertainty** | Allow the user to mark an entry's time as "approximate" or "estimated." Stored as `occurredAtPrecision` on the entry. Analysis views can flag or de-weight imprecise points to avoid false correlations. |
| **CSV export** | Per-metric-type CSV export for spreadsheet analysis. |
| **Medication reminders** | Optional push notifications via the Notifications API for scheduled medications. |
| **Notes** | Free-text note field on any entry. Separate "journal" entries with timestamp and text. |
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

Medication logging uses a three-level hierarchy: **type → brand → dosage**. This lets you quickly select your usual medication while keeping the data structured enough for meaningful analysis later.

### Hierarchy

```
Medication Type (e.g., "ACE Inhibitor", "Statin", "SSRI")
  └── Brand (e.g., "Lisinopril", "Ramipril")
        └── Dosage (e.g., "10 mg", "20 mg")
```

### How it works

1. **Type dropdown**: Lists all medication types the user has defined. Selecting one filters the brand dropdown.
2. **Brand dropdown**: Lists brands associated with the selected type. Selecting one filters the dosage dropdown.
3. **Dosage dropdown**: Lists dosages associated with the selected brand.
4. **Autofill**: On opening the medication form, the last-used type+brand+dosage combination is pre-selected. For daily medications that don't change, logging is just: open form → confirm → save.
5. **Adding new options**: Each dropdown has an "+ Add new" option at the bottom. Tapping it opens an inline field to type a new value and save it to the catalog. New types, brands, and dosages can also be managed in a dedicated "Manage Medications" section of Settings.

### Why medication type matters

The type field (therapeutic category) is what makes correlation analysis possible. Grouping by brand alone is insufficient — if you switch from Lisinopril to Ramipril (both ACE inhibitors), you want to see "days I took an ACE inhibitor" as a continuous variable for correlation with blood pressure, not two separate unrelated series.

### Data stored per medication entry

When a medication entry is logged, the entry's `data` field stores the resolved values (`medicationType`, `brand`, `dose`, `doseUnit`) as flat strings/numbers — not foreign keys to the catalog. This means the entry remains self-describing even if the catalog changes later (e.g., you rename a type). The catalog is an input aid, not a normalisation requirement.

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
| `medicationType` | string | yes | Therapeutic category (e.g., "ACE Inhibitor"). Selected from user-defined catalog. |
| `brand` | string | yes | Brand/generic name (e.g., "Lisinopril"). Filtered by selected type. |
| `dose` | number | yes | |
| `doseUnit` | enum (mg, mcg, g, mL, IU, units, tablets, capsules, puffs, drops, patches) | yes | Default: mg. Options filtered by selected brand in catalog. |
| `route` | enum (oral, sublingual, topical, inhaled, injection, other) | no | Default: oral |
| `notes` | string | no | |

### Blood Pressure

| Field | Type | Required | Notes |
|---|---|---|---|
| `systolic` | number | yes | mmHg |
| `diastolic` | number | yes | mmHg |
| `pulse` | number | no | bpm |
| `arm` | enum (left, right) | no | |
| `position` | enum (sitting, standing, lying) | no | |
| `notes` | string | no | |

### Weight

| Field | Type | Required | Notes |
|---|---|---|---|
| `value` | number | yes | |
| `unit` | enum (kg, lbs) | yes | Pulled from user settings |
| `notes` | string | no | |

### Sleep (Phase 3)

| Field | Type | Required | Notes |
|---|---|---|---|
| `startTime` | datetime | yes | |
| `endTime` | datetime | yes | |
| `durationMinutes` | number | computed | |
| `quality` | number (1-5) | no | Manual rating |
| `source` | enum (manual, wearable) | yes | |
| `deepSleepMinutes` | number | no | From wearable |
| `remSleepMinutes` | number | no | From wearable |
| `notes` | string | no | |

### Heart Rate (Phase 3)

| Field | Type | Required | Notes |
|---|---|---|---|
| `bpm` | number | yes | |
| `type` | enum (resting, active, spot-check) | yes | |
| `source` | enum (manual, wearable) | yes | |
| `notes` | string | no | |

---

## User Stories (Phase 1)

1. As a user, I open the app on my phone and within two taps I have logged that I took 10 mg of Lisinopril at 8:00 AM — the form remembers my usual medication and pre-fills everything.
2. As a user, I switch to a new brand of ACE inhibitor. I add the new brand and its dosages to my medication catalog, and from now on it appears in the dropdown.
3. As a user, I log my blood pressure reading after a doctor's visit with systolic, diastolic, and pulse.
4. As a user, I weigh myself in the morning and log it; the app shows me a line chart of the last 30 days.
5. As a user, I scroll through my medication history to check whether I took my evening dose yesterday.
6. As a user, I realise I logged the wrong dose for this morning's entry. I tap the entry, tap "Edit", fix the dose, and save.
7. As a user, I accidentally created a duplicate entry. I tap it, tap "Delete", and confirm in the modal that appears.
8. As a user, I took my medication at 8 AM but forgot to log it. At 9:15 AM I open the app and change the time from "Now" to "8:00 AM" before saving.
9. As a user, I export my data as JSON and save it to my computer as a backup.
10. As a user, I change the accent colour in settings and the entire UI updates immediately.
11. As a user, I install the app to my Android home screen and it opens full-screen without a browser chrome.

---

## Out of Scope (Permanently)

- AI-powered health recommendations or diagnoses
- Integration with insurance or healthcare provider systems
- Social features, sharing, or community
- Monetisation of any kind
