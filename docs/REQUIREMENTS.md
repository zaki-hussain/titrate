# Titrate — Product Requirements

## Vision

Titrate is a personal health metrics tracker built for privacy-conscious users who want full ownership of their data. It runs as a local-first web application accessible from any device, with an optional self-hosted sync server for multi-device use. It is a practical tool, not a commercial product — scope is kept intentionally tight.

---

## Core Principles

1. **Offline-first**: The app works entirely without a network. Data lives on-device in the browser.
2. **Privacy by default**: No third-party analytics, no cloud dependency, no accounts required.
3. **Extensible data model**: New metric types can be added without schema migrations or code rewrites.
4. **Minimal footprint**: Small bundle, fast load, no unnecessary dependencies.
5. **Progressive enhancement**: Starts as a standalone PWA; gains sync, wearable integration, and richer analytics over time.

---

## Users

Single user (the owner). Multi-user is explicitly out of scope. Authentication only becomes relevant when the self-hosted sync server is introduced (a simple token or passphrase is sufficient).

---

## Feature Phases

### Phase 1 — MVP (Starting Point)

These features ship first. The app is usable day-one for manual health logging.

| Feature | Detail |
|---|---|
| **Medication logging** | Record drug name, dose (numeric + unit), and timestamp. Support multiple entries per day. Autocomplete from previously logged drugs. |
| **Blood pressure logging** | Systolic, diastolic (mmHg). Optional: pulse (bpm), arm used, body position. |
| **Weight logging** | Value in kg or lbs. Unit preference stored in settings. |
| **Entry history** | Scrollable, filterable list of all logged entries, grouped by date. Filter by metric type. |
| **Basic trend charts** | Line charts for weight and blood pressure over a selectable time range (7d / 30d / 90d / all). |
| **Quick-add flow** | From the home screen, ≤ 2 taps to reach a pre-filled entry form. Medication form remembers the last drug+dose combo. |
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

## Metric Types — Detailed Field Definitions

These are the built-in metric types that ship with Phase 1. The data model treats them identically to any user-defined type — they are simply pre-configured.

### Medication

| Field | Type | Required | Notes |
|---|---|---|---|
| `drugName` | string | yes | Autocomplete from history |
| `dose` | number | yes | |
| `doseUnit` | enum (mg, mcg, g, mL, IU, units, tablets, capsules, puffs, drops, patches) | yes | Default: mg |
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

1. As a user, I open the app on my phone and within two taps I have logged that I took 10 mg of Lisinopril at 8:00 AM.
2. As a user, I log my blood pressure reading after a doctor's visit with systolic, diastolic, and pulse.
3. As a user, I weigh myself in the morning and log it; the app shows me a line chart of the last 30 days.
4. As a user, I scroll through my medication history to check whether I took my evening dose yesterday.
5. As a user, I export my data as JSON and save it to my computer as a backup.
6. As a user, I change the accent colour in settings and the entire UI updates immediately.
7. As a user, I install the app to my Android home screen and it opens full-screen without a browser chrome.

---

## Out of Scope (Permanently)

- AI-powered health recommendations or diagnoses
- Integration with insurance or healthcare provider systems
- Social features, sharing, or community
- Monetisation of any kind
