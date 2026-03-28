# Titrate — Design System & UI Specification

## Design Philosophy

1. **Clarity over decoration**: Every element earns its place. No ornamental borders, shadows, or gradients unless they communicate meaning (e.g., a card elevation to indicate interactivity).
2. **Data density without clutter**: Health data is repetitive — the interface must present many entries without visual fatigue. Generous whitespace, consistent alignment, and restrained typography do this.
3. **Touch-first, mouse-compatible**: Primary target is a phone held in one hand. Tap targets are ≥ 44px. The layout adapts to desktop but is designed mobile-first.
4. **One accent colour**: The entire colour personality of the app comes from a single accent colour. Changing it transforms the feel without touching layout or typography.

---

## Colour System

All colours are CSS Custom Properties on `:root`. Theme switching (system/light/dark + accent) mutates these properties at runtime — zero React re-rendering required.

### Dark Theme (Default)

```css
:root {
  /* Backgrounds — three-tier depth system */
  --color-bg-primary:    #0f0f0f;   /* page background */
  --color-bg-secondary:  #1a1a1a;   /* cards, panels */
  --color-bg-tertiary:   #252525;   /* inputs, wells */
  --color-bg-elevated:   #2a2a2a;   /* hover states, dropdowns */

  /* Text — three-tier hierarchy */
  --color-text-primary:   #f0f0f0;  /* headings, primary content */
  --color-text-secondary: #a0a0a0;  /* labels, supporting text */
  --color-text-muted:     #606060;  /* placeholders, disabled */

  /* Accent — single hue, multiple applications */
  --color-accent:         #6c8cbf;  /* buttons, active states, links */
  --color-accent-hover:   #7d9dcf;  /* hover on accent elements */
  --color-accent-muted:   rgba(108, 140, 191, 0.15); /* accent backgrounds */
  --color-accent-text:    #ffffff;  /* text on accent-coloured surfaces */

  /* Semantic — fixed across themes */
  --color-danger:         #c45050;
  --color-danger-muted:   rgba(196, 80, 80, 0.15);
  --color-success:        #50a060;
  --color-success-muted:  rgba(80, 160, 96, 0.15);
  --color-warning:        #c4a050;
  --color-warning-muted:  rgba(196, 160, 80, 0.15);

  /* Borders */
  --color-border:         #2a2a2a;
  --color-border-focus:   var(--color-accent);
}
```

### Light Theme

A light theme inverts the background/text tiers. It is activated by adding a `data-theme="light"` attribute to `<html>`. The accent and semantic colours remain largely the same (darkened slightly for contrast on white).

```css
[data-theme="light"] {
  --color-bg-primary:    #f8f8f8;
  --color-bg-secondary:  #ffffff;
  --color-bg-tertiary:   #f0f0f0;
  --color-bg-elevated:   #e8e8e8;
  --color-text-primary:   #1a1a1a;
  --color-text-secondary: #5a5a5a;
  --color-text-muted:     #999999;
  --color-accent:         #4a6fa5;
  --color-accent-hover:   #3d5f8f;
  --color-accent-muted:   rgba(74, 111, 165, 0.12);
  --color-accent-text:    #ffffff;
  --color-border:         #e0e0e0;
  --color-border-focus:   var(--color-accent);
}
```

### Accent Colour Customisation

The settings page will offer a palette of pre-defined accent colours. Selecting one updates three CSS properties on `document.documentElement.style`:

| Variable | Derivation |
|---|---|
| `--color-accent` | User's chosen colour |
| `--color-accent-hover` | Chosen colour lightened ~10% |
| `--color-accent-muted` | Chosen colour at 15% opacity |

Suggested palette:

| Name | Hex | Vibe |
|---|---|---|
| Steel Blue (default) | `#6c8cbf` | Calm, clinical |
| Teal | `#5a9e8f` | Fresh, health-oriented |
| Amber | `#c49a50` | Warm, approachable |
| Coral | `#c46060` | Energetic |
| Lavender | `#8a7abf` | Soft, modern |
| Sage | `#7a9a6c` | Earthy, natural |

The selected accent colour is persisted in the `settings` IndexedDB table under key `accentColor`.

### Theme Mode State

Theme mode is persisted in settings under key `theme` with:

- `system` (default)
- `light`
- `dark`

When mode is `system`, the app resolves the active theme from `prefers-color-scheme: dark`; if OS/browser preference is unavailable, it falls back to `dark`.

---

## Typography

One typeface family. System fonts for performance (no web font download).

```css
:root {
  --font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
                 "Helvetica Neue", Arial, sans-serif;
  --font-mono: "SF Mono", "Fira Code", "Fira Mono", Menlo, monospace;

  /* Scale — modular, base 16px */
  --font-size-xs:   0.75rem;   /* 12px — timestamps, fine print */
  --font-size-sm:   0.875rem;  /* 14px — secondary text, labels */
  --font-size-base: 1rem;      /* 16px — body text, inputs */
  --font-size-lg:   1.125rem;  /* 18px — card titles */
  --font-size-xl:   1.375rem;  /* 22px — page titles */
  --font-size-2xl:  1.75rem;   /* 28px — dashboard hero numbers */

  /* Weight */
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-bold:   600;

  /* Line height */
  --line-height-tight: 1.2;
  --line-height-normal: 1.5;
  --line-height-relaxed: 1.7;
}
```

### Hierarchy Rules

- **Page titles**: `--font-size-xl`, `--font-weight-bold`, `--color-text-primary`
- **Card/section titles**: `--font-size-lg`, `--font-weight-medium`, `--color-text-primary`
- **Body text / values**: `--font-size-base`, `--font-weight-normal`, `--color-text-primary`
- **Labels / secondary**: `--font-size-sm`, `--font-weight-normal`, `--color-text-secondary`
- **Timestamps / metadata**: `--font-size-xs`, `--font-weight-normal`, `--color-text-muted`

---

## Spacing & Layout

### Spacing Scale

An 4px base unit, powers-of-two-ish scale:

```css
:root {
  --space-1:  4px;
  --space-2:  8px;
  --space-3:  12px;
  --space-4:  16px;
  --space-5:  20px;
  --space-6:  24px;
  --space-8:  32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
}
```

### Border Radius

```css
:root {
  --radius-sm: 6px;    /* inputs, small elements */
  --radius-md: 10px;   /* cards, panels */
  --radius-lg: 14px;   /* modals, large surfaces */
  --radius-full: 9999px; /* pills, circular */
}
```

### Shadows

Minimal shadow use. One level for elevated elements (dropdowns, bottom sheets):

```css
:root {
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.4);
  --shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.5);
}
```

### Transitions

Consistent timing for interactive feedback:

```css
:root {
  --transition-fast: 100ms ease;
  --transition-normal: 200ms ease;
  --transition-slow: 300ms ease;
}
```

---

## Layout Structure

### Mobile Layout (< 768px) — Primary Target

```
┌──────────────────────────┐
│  Header (app title)      │  48px, fixed top
├──────────────────────────┤
│                          │
│                          │
│  Content Area            │  Scrollable
│  (page content)          │
│                          │
│                          │
├──────────────────────────┤
│  ●    ●    ●    ●    ●   │  Bottom nav bar, 56px, fixed
│ Home  Log  Hist Trend Set│
└──────────────────────────┘
```

- **Bottom navigation bar**: 5 items (Dashboard, Log Entry, History, Trends, Settings). Icon + tiny label. Active state uses accent colour. Fixed at viewport bottom.
- **Header**: Minimal — app name on the left, no right-side actions in v1.
- **Content**: Full-width, scrollable. Page-level padding: `--space-4` (16px) on sides.
- **No hamburger menus**: Everything is reachable from the bottom nav.

### Desktop Layout (≥ 768px)

```
┌─────┬────────────────────────────────┐
│     │  Header                        │
│ Nav │────────────────────────────────│
│     │                                │
│  ●  │  Content Area                  │
│  ●  │  (max-width: 720px, centred)   │
│  ●  │                                │
│  ●  │                                │
│  ●  │                                │
└─────┴────────────────────────────────┘
```

- **Side navigation**: Collapses to icons-only rail (56px wide) or expanded (200px) with labels. Same 5 items.
- **Content area**: Max-width 720px, centred. Prevents ultra-wide unreadable layouts.
- **Responsive breakpoints**: Single breakpoint at 768px. Below = mobile layout, above = desktop layout.

---

## Component Specifications

### Button

| Variant | Background | Text | Border | Use |
|---|---|---|---|---|
| Primary | `--color-accent` | `--color-accent-text` | none | Primary actions (Save, Log) |
| Secondary | transparent | `--color-accent` | 1px `--color-accent` | Secondary actions (Cancel, Back) |
| Ghost | transparent | `--color-text-secondary` | none | Tertiary actions (delete, clear) |
| Danger | `--color-danger` | white | none | Destructive actions |

All buttons: `height: 44px` (touch target), `border-radius: var(--radius-sm)`, `font-weight: 500`, `padding: 0 var(--space-4)`. Full-width on mobile for primary actions.

### Input Field

- Height: 44px
- Background: `--color-bg-tertiary`
- Border: 1px solid `--color-border`
- Border on focus: `--color-border-focus` (accent)
- Border radius: `--radius-sm`
- Font size: `--font-size-base`
- Label above, in `--color-text-secondary`, `--font-size-sm`
- Error state: border becomes `--color-danger`, error text below in `--color-danger`

### Card

- Background: `--color-bg-secondary`
- Border: 1px solid `--color-border`
- Border radius: `--radius-md`
- Padding: `--space-4`
- No shadow by default (flat design). Shadow only on elevated elements like dropdowns.

### Entry Card (in History view)

```
┌────────────────────────────────────┐
│ 💊  Lisinopril                     │
│ 10 mg · ACE Inhibitor              │
│                          8:00 AM   │
└────────────────────────────────────┘
```

- Icon on the left (per metric type, emoji or simple SVG)
- Primary data (brand name, or "120/80 mmHg") in `--font-size-base`, `--font-weight-medium`
- Secondary data (dose + medication type category) in `--font-size-sm`, `--color-text-secondary`
- Timestamp right-aligned, `--font-size-xs`, `--color-text-muted` — shows `occurredAt`, not `createdAt`
- Tap to open Entry Detail View (read-only). No inline editing — prevents accidental changes.

### Bottom Navigation Item

```
   ●          (24px icon)
  Home        (10px label)
```

- Active: icon + label in `--color-accent`
- Inactive: icon + label in `--color-text-muted`
- Tap target: full width of the 1/5th segment, 56px tall
- No background highlight on active — colour alone differentiates

### Confirmation Modal

Used for destructive actions (delete) to prevent accidental data loss.

```
┌────────────────────────────────────┐
│                                    │
│  (dimmed overlay behind modal)     │
│                                    │
│  ┌──────────────────────────────┐  │
│  │                              │  │
│  │  Delete this entry?          │  │
│  │                              │  │
│  │  Medication: Lisinopril      │  │
│  │  10 mg · Mar 26, 8:00 AM    │  │
│  │                              │  │
│  │  This cannot be undone.      │  │
│  │                              │  │
│  │  [ Cancel ]   [ Delete ]     │  │
│  │   (primary)    (danger)      │  │
│  │                              │  │
│  └──────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Background: `--color-bg-secondary`, `--radius-lg`, `--shadow-lg`
- Overlay: black at 60% opacity, tapping overlay = Cancel
- Title: `--font-size-lg`, `--font-weight-bold`
- Entry summary: shows enough context (type, value, date) to confirm the right entry
- "Cancel" is the **primary** styled button (safe action should be prominent)
- "Delete" uses the **danger** variant
- Modal animates in with a subtle scale-up (200ms ease-out)
- No swipe-to-delete anywhere in the app — too easy to trigger accidentally on a phone

### Chart

- Background: transparent (sits on card background)
- Grid lines: `--color-border`, dashed, subtle
- Data line: `--color-accent`, 2px stroke
- Data points: `--color-accent`, 4px circles on hover/tap
- Axis labels: `--color-text-muted`, `--font-size-xs`
- Tooltip: `--color-bg-elevated` background, `--color-text-primary` text, `--radius-sm`
- Time axis: adaptive labels (hours for 24h view, dates for 30d, months for 1y)

---

## Page Designs

### Dashboard (Home)

The landing page. Focused, high-signal snapshots that sit under the PK graph.

```
┌────────────────────────────────────┐
│ Today · Mar 26, 2026               │
├────────────────────────────────────┤
│ Predicted concentration (full width│
│ PK graph pinned to the top)        │
├────────────────────────────────────┤
│ Heart snapshot                     │
│  • BP 120/78 mmHg · 8:05 AM        │
│  • HR 72 bpm · 8:10 AM             │
│  • Mean heart rate: 74 bpm (3 readings last hour)│
├────────────────────────────────────┤
│ Body metrics                       │
│  • Weight 78.5 kg · today          │
│  • Height 178 cm · Mar 1           │
│  • BMI 24.8 (auto)                 │
├────────────────────────────────────┤
│ Nutrition                          │
│  • Calories 850 / 2200 kcal        │
│  • Fat 32 / 70 g                   │
│  • Saturates 8 / 20 g              │
│  • Carbs 95 / 240 g                │
│  • Sugars 30 / 90 g                │
│  • Fibre 12 / 30 g                 │
│  • Protein 60 / 160 g              │
│  • Salt 2.5 / 6 g                  │
├────────────────────────────────────┤
│ Cognitive tests                    │
│  • Reaction time — Median 285 ms   │
└────────────────────────────────────┘
```

- **PK graph pinned to the top**: Full-width predicted concentration chart; shown whenever today has at least one medication entry. Empty state prompts the user to log a dose.
- **Heart snapshot**: Latest blood pressure + timestamp, latest heart rate, and a mean heart rate for the past hour when at least two readings exist.
- **Body metrics**: Latest weight and height readings in the user’s preferred units, plus an auto-calculated BMI when both are present.
- **Nutrition progress**: Today’s calories and macros (fat, saturates, carbohydrates, sugars, fibre, protein, salt) against daily targets defined in **Settings → Profile → Meal targets**. Targets are purely for display; they don’t affect validation.
- **Cognitive tests**: Summary of the most recent cognitive test result with timestamp.

### Log Entry

A full-screen page for creating a new entry.

```
┌────────────────────────────────────┐
│ ← Log Entry                        │
├────────────────────────────────────┤
│                                    │
│  What are you logging?             │
│  ┌──────────┐ ┌──────────┐       │
│  │ 💊        │ │ ♥        │       │
│  │ Medication│ │ Blood    │       │
│  │           │ │ Pressure │       │
│  └──────────┘ └──────────┘       │
│  ┌──────────┐ ┌──────────┐       │
│  │ ⚖        │ │ ✏        │       │
│  │ Weight   │ │ Custom   │       │
│  └──────────┘ └──────────┘       │
│                                    │
│  (selecting Medication reveals:)   │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│                                    │
│  Molecule: [Methylphenidate  ▼]   │
│  Drug profile: [Concerta     ▼]   │
│  Dose preset: [36 mg         ▼]   │
│  Dose:  [36                 ] mg  │
│  With food: [ ]                    │
│  Time:  [Now · 9:15 AM    ✏ ]   │
│  Notes: [                     ]   │
│                                    │
│  [ Save Entry ]                    │
│                                    │
└────────────────────────────────────┘
```

- **Direct profile selection**: Selecting a molecule filters the drug profile dropdown to matching library/custom profiles. Dose presets come from the selected profile's available strengths.
- **Dose entry**: Users can pick a dose preset or type a custom dose value in mg.
- **Autofill**: On opening, the form pre-selects the last-used molecule+profile+dose combination. For daily medications that don't change, the user just confirms and saves.
- **With-food toggle**: A dedicated toggle captures meal timing effects for PK modelling. Some profiles (for example Medikinet XL) default this to on.
- **Time field**: Displays "Now" with the current time. Tapping the edit icon opens a time picker to set a past time (for entries logged after the fact). The label updates to show the manually set time instead of "Now."
- Save button: full-width primary button at the bottom.
- After save: brief success indicator (subtle toast or checkmark animation), then return to dashboard.

### History

```
┌────────────────────────────────────┐
│ History                    [Filter]│
├────────────────────────────────────┤
│                                    │
│  Today · Mar 26                    │
│  ┌─────────────────────────────┐  │
│  │ 💊 Lisinopril 10mg  8:00AM │  │
│  ├─────────────────────────────┤  │
│  │ ♥ 120/80 mmHg       7:45AM │  │
│  └─────────────────────────────┘  │
│                                    │
│  Yesterday · Mar 25                │
│  ┌─────────────────────────────┐  │
│  │ 💊 Lisinopril 10mg  8:15AM │  │
│  ├─────────────────────────────┤  │
│  │ ⚖ 79.0 kg           7:30AM │  │
│  └─────────────────────────────┘  │
│                                    │
│  Mar 24                            │
│  ┌─────────────────────────────┐  │
│  │ 💊 Lisinopril 10mg  8:00AM │  │
│  ├─────────────────────────────┤  │
│  │ ♥ 118/78 mmHg       7:50AM │  │
│  ├─────────────────────────────┤  │
│  │ ⚖ 79.2 kg           7:35AM │  │
│  └─────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Grouped by date, reverse chronological.
- Filter button opens a dropdown/bottom sheet with metric type checkboxes.
- Initial state requires selecting one or more metric types before entries are shown (explicit, user-driven filtering).
- Infinite scroll or "Load more" for older entries.
- Tap an entry to open the **Entry Detail View** (see below).

### Entry Detail View

Opened by tapping any entry in the History or Dashboard. Shows full details in read-only mode. Edit and delete are deliberate actions — not accidentally triggerable.

```
┌────────────────────────────────────┐
│ ← Entry Detail                     │
├────────────────────────────────────┤
│                                    │
│  💊 Medication                     │
│  ─────────────────────────────     │
│                                    │
│  Molecule   Methylphenidate        │
│  Profile    Concerta               │
│  Dose       10 mg                  │
│  Time       8:00 AM                │
│  Logged     9:15 AM                │
│  Notes      —                      │
│                                    │
│  ┌──────────────────────────────┐  │
│  │         [ Edit ]             │  │
│  └──────────────────────────────┘  │
│  ┌──────────────────────────────┐  │
│  │        [ Delete ]            │  │
│  └──────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- **Read-only by default**: All fields are displayed as static text, not editable inputs. This prevents accidental changes.
- **"Time" vs "Logged"**: Shows `occurredAt` as "Time" (the meaningful timestamp) and `createdAt` as "Logged" in muted text — only if they differ. If the entry was logged in real-time, only "Time" is shown.
- **Edit button** (Secondary style): Tapping switches all fields to editable inputs (same layout as the Log Entry form, pre-filled with current values). A "Save" and "Cancel" button pair replaces the Edit/Delete buttons.
- **Delete button** (Ghost/danger style): Tapping opens the Confirmation Modal (see below). Never deletes directly.

### Trends

```
┌────────────────────────────────────┐
│ Trends                             │
├────────────────────────────────────┤
│                                    │
│  [Blood Pressure ▼]  [30 days ▼]  │
│                                    │
│  ┌─────────────────────────────┐  │
│  │                         ·   │  │
│  │           ·    ·   ·  ·     │  │
│  │    ·   ·    ·    ·          │  │
│  │  ·                          │  │
│  │─────────────────────────────│  │
│  │  Mar 1        Mar 15  Mar 26│  │
│  └─────────────────────────────┘  │
│                                    │
│  Summary                           │
│  ┌─────────────────────────────┐  │
│  │  Avg: 122/79  Min: 115/72  │  │
│  │  Max: 135/88  Entries: 24  │  │
│  └─────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Metric type selector and time range selector at the top.
- Chart fills the available width.
- Summary statistics below the chart.
- For medication: no line chart; instead show an adherence calendar (dots per day, colour-coded by whether the expected dose was logged).

### Settings

```
┌────────────────────────────────────┐
│ Settings                           │
├────────────────────────────────────┤
│                                    │
│  Appearance                        │
│  ┌─────────────────────────────┐  │
│  │ Theme          [Dark     ▼] │  │
│  │ Accent Colour  ● ● ● ● ● ● │  │
│  └─────────────────────────────┘  │
│                                    │
│  Units                             │
│  ┌─────────────────────────────┐  │
│  │ Weight unit    [kg       ▼] │  │
│  └─────────────────────────────┘  │
│                                    │
│  Data                              │
│  ┌─────────────────────────────┐  │
│  │ Export data        [Export] │  │
│  │ Import data        [Import]│  │
│  └─────────────────────────────┘  │
│                                    │
│  Sync (Phase 3)                    │
│  ┌─────────────────────────────┐  │
│  │ Server URL     [         ] │  │
│  │ Auth token     [         ] │  │
│  │ Status:  Not connected      │  │
│  └─────────────────────────────┘  │
│                                    │
│  About                             │
│  ┌─────────────────────────────┐  │
│  │ Version         0.1.0       │  │
│  │ Entries         142         │  │
│  │ Storage used    0.8 MB      │  │
│  └─────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Accent colour picker: a row of coloured circles. Tapping one applies it immediately.
- Export triggers a JSON file download.
- Sync section is visible but disabled until Phase 3, showing placeholder text.

### Manage Medications (accessible from Settings)

A dedicated page for managing drug profiles. Can also be reached via a link from the medication logging form.

```
┌────────────────────────────────────┐
│ ← Manage Medications               │
├────────────────────────────────────┤
│                                    │
│  Library profiles (read-only)      │
│  • Concerta (methylphenidate)      │
│    XR OROS · t½ 3.5h · 18/27/36/54 │
│  • Ritalin LA (methylphenidate)    │
│    XR biphasic · t½ 3.5h           │
│  • Vyvanse (lisdexamfetamine)      │
│    XR prodrug · t½ 10.4h           │
│                                    │
│  Custom profiles                    │
│  • Generic MPH IR (custom)         │
│    [Delete]                         │
│                                    │
│  [ Create custom profile ]          │
│                                    │
└────────────────────────────────────┘
```

- Library profiles are displayed with molecule, release type, half-life, dose strengths, and notes.
- Custom profiles can be created with full PK parameters (phases, food effect, half-life, available doses).
- Deleting a custom profile requires confirmation and warns if historical entries reference it.
- Deleting a profile does **not** delete entries that reference it — entries store resolved values, not references.

---

## Motion & Feedback

- **Page transitions**: None. Instant page swaps. Animations between pages add perceived latency on mobile.
- **Interactive feedback**: Buttons get a subtle background darken on `:active` (100ms). Inputs get a border colour transition on focus (200ms).
- **Success feedback**: After saving an entry, a brief checkmark icon or green flash on the save button (300ms), then navigate back.
- **Loading states**: Skeleton screens (pulsing `--color-bg-tertiary` rectangles) for chart data. Not needed for local DB queries (they're sub-millisecond) but good practice for when sync introduces latency.
- **No spinners**: The app is local-first — nothing should take long enough to need a spinner in Phase 1.

---

## Accessibility

- All interactive elements are keyboard-navigable.
- Colour contrast ratios meet WCAG AA (4.5:1 for normal text, 3:1 for large text). The dark theme values above are chosen to satisfy this.
- Form inputs have associated `<label>` elements.
- Icons are decorative (paired with text labels) and marked `aria-hidden="true"`.
- Charts have `aria-label` descriptions summarising the trend.
- Focus indicators: 2px solid `--color-accent` outline with 2px offset.

---

## Iconography

Use a single, consistent icon set. Recommendations (in preference order):

1. **Lucide** (open source, MIT license, ~1kB per icon as React components via `lucide-react`). Clean, minimal line icons. Tree-shakeable — only imported icons are bundled.
2. **Phosphor Icons** — also excellent, slightly more playful.

Avoid icon fonts (Font Awesome, Material Icons) — they load the entire set even if you use 10 icons.

For metric type icons on the dashboard and in lists, use small, recognisable symbols:
- Medication: `Pill` icon
- Blood Pressure: `Heart` or `HeartPulse` icon
- Weight: `Scale` icon
- Sleep: `Moon` icon
- Heart Rate: `Activity` icon
- Custom: `Plus` or user-chosen icon from a picker

---

## File Structure for Styles

```
src/styles/
├── theme.css         # All CSS custom properties (colours, spacing, type, radius, shadows, transitions)
├── reset.css         # Minimal CSS reset (box-sizing, margin/padding reset, font inheritance)
└── global.css        # Body styles, html font-size, scrollbar styling, selection colour
```

`theme.css` is the single source of truth for all visual tokens. Component CSS Modules reference these variables — they never contain raw colour or spacing values. This guarantees that theme changes propagate everywhere.

---

## Implementation Notes

### Adding a New Accent Colour

1. Add the hex value to the palette array in the settings feature.
2. The colour picker renders it automatically.
3. On selection, three CSS variables are computed and set on `:root`.

### Adding a New Metric Type (for developers)

1. Define a `MetricTypeDefinition` in `src/types/metrics.ts`.
2. Create a folder under `src/features/your-metric/`.
3. Build a form component that reads the field definitions and renders inputs.
4. Add a route and a nav entry.
5. The history view, trends view, and export already handle arbitrary types via the `type` discriminator.

### Switching to Light Theme

1. Settings toggle sets `data-theme="light"` on `<html>`.
2. The `[data-theme="light"]` block in `theme.css` overrides all colour variables.
3. Nothing else changes. No React state, no context, no re-render.

### Entry Lifecycle (Create → View → Edit → Delete)

1. **Create**: Log Entry page → fill form (autofilled for medications) → Save → toast → return to dashboard.
2. **View**: Tap any entry in History or Dashboard → Entry Detail View opens in read-only mode.
3. **Edit**: From Detail View → tap "Edit" → fields become editable → change values → "Save" or "Cancel."
4. **Delete**: From Detail View → tap "Delete" → Confirmation Modal → "Cancel" or "Delete."

At no point can a user accidentally modify or delete data. Every destructive or mutative action requires a deliberate tap into a secondary state.

### Medication Catalog Management

One primary path to manage profiles:
1. **Settings → Manage Medications**: Review read-only library profiles and create/delete custom PK profiles.

---

## Phase 1b Page Designs

### PK Concentration Curve (Dashboard Card)

When medication doses are logged for today, a concentration curve card appears on the dashboard:

```
┌────────────────────────────────────┐
│ Predicted Concentration            │
│                                    │
│  ┌─────────────────────────────┐  │
│  │     ╱╲                      │  │
│  │    ╱  ╲         ╱╲          │  │
│  │   ╱    ╲       ╱  ╲         │  │
│  │  ╱      ╲     ╱    ╲        │  │
│  │ ╱        ╲___╱      ╲___    │  │
│  │──────────────────────────── │  │
│  │ 8AM    10    12    2PM  4PM │  │
│  └─────────────────────────────┘  │
│  ▲ 8:00 Concerta 36mg             │
│  ▲ 12:30 Ritalin 10mg (🍴 food)  │
└────────────────────────────────────┘
```

- Area fill under the curve using `--color-accent-muted`
- Line: `--color-accent`, 2px
- Dose markers: small triangles below the X-axis with drug name
- Food icon (🍴) on doses flagged as "taken with food"
- Current time: vertical dashed line at now
- Y-axis: normalised 0–1 (no units shown — labelled "relative level")

### Cognitive Test Page

```
┌────────────────────────────────────┐
│ Cognitive Tests                    │
├────────────────────────────────────┤
│                                    │
│  [ Run All Tests ]                 │
│                                    │
│  ┌─────────────────────────────┐  │
│  │ ⏱  Reaction Time            │  │
│  │ Last: 285 ms · CV 0.18      │  │
│  │ ▁▂▃▂▃▄▃▅                    │  │
│  │ Tested today     [ Start ]  │  │
│  └─────────────────────────────┘  │
│                                    │
│  ┌─────────────────────────────┐  │
│  │ 🧠  N-Back (2-back)         │  │
│  │ Last: d' = 2.1 · 85%       │  │
│  │ ▁▂▃▂▃▃▃▄                    │  │
│  │ Tested 2 days ago [ Start ] │  │
│  └─────────────────────────────┘  │
│                                    │
│  ┌─────────────────────────────┐  │
│  │ 🔗  Trail Making            │  │
│  │ Last: A 28s · B 62s         │  │
│  │ ▅▄▃▃▃▂▂▂                    │  │
│  │ Tested 5 days ago [ Start ] │  │
│  └─────────────────────────────┘  │
│                                    │
│  ┌─────────────────────────────┐  │
│  │ 🔢  Digit Span              │  │
│  │ Last: Fwd 7 · Bwd 5        │  │
│  │ ▃▃▃▄▄▅▅▅                    │  │
│  │ Tested 5 days ago [ Start ] │  │
│  └─────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Cards are tappable to start the test directly
- Sparkline shows last 8 sessions
- "Run All Tests" launches the recommended sequence: RT → N-Back → TMT → Digit Span

### Cognitive Test — Active State (Reaction Time Example)

```
┌────────────────────────────────────┐
│                                    │
│                                    │
│                                    │
│                                    │
│              ●                     │  ← Green circle (80px)
│           (stimulus)               │
│                                    │
│                                    │
│                                    │
│                                    │
│         Trial 12 of 30            │
│  ━━━━━━━━━━━━━━━━░░░░░░░░░░      │  ← Progress bar
│                                    │
└────────────────────────────────────┘
```

- Full-screen, minimal UI during test
- No navigation elements visible (prevents accidental exit)
- Progress bar at bottom

### Cognitive Test — Results Screen

```
┌────────────────────────────────────┐
│ ✓  Reaction Time Complete          │
├────────────────────────────────────┤
│                                    │
│  Median RT      285 ms            │
│  Mean RT        301 ms            │
│  Variability    CV = 0.18         │
│  Fastest        210 ms            │
│  Slowest        485 ms            │
│                                    │
│  vs. last:  ↓ 12ms faster         │
│  vs. 7-day: → stable              │
│                                    │
│  ┌──────────────────────────────┐  │
│  │      [ Save & Close ]        │  │
│  └──────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

### Meal Logging Form

```
┌────────────────────────────────────┐
│ ← Log Meal                        │
├────────────────────────────────────┤
│                                    │
│  Template: [Select template  ▼]   │
│                                    │
│  Meal name: [                  ]  │
│                                    │
│  ▼ Nutrition details               │
│  ┌─────────────────────────────┐  │
│  │ Calories:  [       ] kcal   │  │
│  │ Fat:       [       ] g      │  │
│  │  Saturates:[       ] g      │  │
│  │ Carbs:     [       ] g      │  │
│  │  Sugars:   [       ] g      │  │
│  │ Fibre:     [       ] g      │  │
│  │ Protein:   [       ] g      │  │
│  │ Salt:      [       ] g      │  │
│  └─────────────────────────────┘  │
│                                    │
│  Time:  [Now · 12:30 PM     ✏ ]  │
│  Notes: [                      ]  │
│  ☐ Save as template                │
│                                    │
│  [ Save Entry ]                    │
│                                    │
└────────────────────────────────────┘
```

- "Nutrition details" section is **collapsed by default** — most quick logs only need a meal name
- Template selector at top for fast entry of saved foods
- All nutrition fields are optional — the form never shows validation errors for empty macros

### Note Entry Form

```
┌────────────────────────────────────┐
│ ← Add Note                        │
├────────────────────────────────────┤
│                                    │
│  ┌─────────────────────────────┐  │
│  │                             │  │
│  │  (text area, 4+ lines)     │  │
│  │                             │  │
│  └─────────────────────────────┘  │
│                                    │
│  Tags:                             │
│  [illness] [travel] [stress]       │
│  [poor sleep] [exercise] [alcohol] │
│  [+ custom]                        │
│                                    │
│  Time:  [Now · 3:15 PM     ✏ ]   │
│                                    │
│  [ Save Note ]                     │
│                                    │
└────────────────────────────────────┘
```

- Tags are shown as tappable pills — tap to toggle
- "+ custom" allows adding a custom tag
- Selected tags appear in a different colour (accent)

### Profile Page

```
┌────────────────────────────────────┐
│ ← Profile                         │
├────────────────────────────────────┤
│                                    │
│  Personal                          │
│  ┌─────────────────────────────┐  │
│  │ Date of birth  [1990-05-15] │  │
│  │ Sex            [Male     ▼] │  │
│  └─────────────────────────────┘  │
│                                    │
│  Meal targets                      │
│  ┌─────────────────────────────┐  │
│  │ Calories (kcal) [2200     ] │  │
│  │ Fat (g)         [70       ] │  │
│  │ Saturates (g)   [20       ] │  │
│  │ Carbs (g)       [240      ] │  │
│  │ Sugars (g)      [90       ] │  │
│  │ Fibre (g)       [30       ] │  │
│  │ Protein (g)     [160      ] │  │
│  │ Salt (g)        [6        ] │  │
│  └─────────────────────────────┘  │
│                                    │
│  Latest Measurements               │
│  ┌─────────────────────────────┐  │
│  │ Weight   78.5 kg   (today)  │  │
│  │ Height   178 cm    (Mar 1)  │  │
│  └─────────────────────────────┘  │
│                                    │
└────────────────────────────────────┘
```

- Meal targets are optional numeric goals that only inform the dashboard nutrition progress bar. They never block saving meals.

### Navigation (updated for Phase 1b)

Bottom nav / side nav gains a 6th item for cognitive tests:

```
Mobile bottom nav (6 items):
  ●    ●    ●    ●    ●    ●
Home  Log  Hist Tests Trend Set

Desktop side nav:
  🏠 Dashboard
  ✏️ Log Entry
  📋 History
  🧠 Tests        ← new
  📈 Trends
  ⚙️ Settings
```

The Tests item uses the Brain icon from Lucide (`Brain`).
