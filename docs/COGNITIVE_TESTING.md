# Titrate — Cognitive Testing Specification

## Table of Contents

1. [Overview](#overview)
2. [Cross-Cutting Concerns](#cross-cutting-concerns)
3. [Test 1: N-Back](#test-1-n-back)
4. [Test 2: Trail Making](#test-2-trail-making)
5. [Test 3: Digit Span](#test-3-digit-span)
6. [Test 4: Reaction Time](#test-4-reaction-time)
7. [Data Model](#data-model)
8. [Testing Schedule & Practice Effects](#testing-schedule--practice-effects)
9. [UI/UX Principles](#uiux-principles)
10. [Trends Integration](#trends-integration)

---

## Overview

Titrate includes four cognitive tests relevant to ADHD monitoring. These tests are implemented directly in the app — the user takes the test on-screen and results are auto-logged as entries. The tests measure:

| Test | Cognitive Domain | Duration | Key Metric |
|---|---|---|---|
| **N-Back** | Working memory | ~2.5 min | d-prime (signal detection) |
| **Trail Making** | Visual attention, executive switching | ~1–3 min | Completion time (seconds) |
| **Digit Span** | Short-term / working memory capacity | ~3–5 min | Maximum span |
| **Reaction Time** | Processing speed, sustained attention | ~2–3 min | Median RT (ms) |

All four tests are scientifically validated cognitive measures used in ADHD research. They are self-administered — no clinician is required.

---

## Cross-Cutting Concerns

### Timing Accuracy

All tests use `performance.now()` for timing — it provides sub-millisecond resolution and is monotonic (unaffected by clock adjustments). Never use `Date.now()` for stimulus timing.

Stimulus presentation uses `requestAnimationFrame` to synchronise with the display refresh cycle. This ensures stimuli appear at the start of a frame, avoiding partial-frame artifacts.

### Tab Visibility

If the user switches tabs or minimises the app during a test, the session is **paused** (for untimed tests) or **invalidated** (for timed tests). Use the `document.visibilitychange` event to detect focus loss:

- **Reaction Time / N-Back:** Pause the trial sequence. Resume when focus returns but flag the session as interrupted. If more than 5 seconds elapsed while hidden, discard the current trial.
- **Trail Making:** Pause the timer. Resume on return.
- **Digit Span:** If hidden during digit presentation, invalidate the current trial and re-present.

### Input Handling

Use `pointerdown` events (unified mouse/touch/pen) rather than `click` (which has a ~300ms delay on mobile). For keyboard-driven tests (Reaction Time), use `keydown`.

### Test Lifecycle State Machine

Every test follows the same lifecycle:

```
IDLE → INSTRUCTIONS → COUNTDOWN → RUNNING → COMPLETED
```

1. **IDLE:** Test card on the testing page. Tap to start.
2. **INSTRUCTIONS:** Brief explanation of what to do. "Start" button.
3. **COUNTDOWN:** 3-2-1 countdown (1 second each). Prepares the user.
4. **RUNNING:** The test is active. No navigation allowed.
5. **COMPLETED:** Results displayed. "Save & Close" button logs the entry.

The app prevents accidental navigation during RUNNING state (e.g., back button, nav bar taps).

### Rendering Strategy

| Test | Renderer | Why |
|---|---|---|
| N-Back | DOM | Simple text stimulus (single letter). DOM is sufficient. |
| Trail Making | Canvas | Free-form circle layout with drawn line connections. Canvas is required. |
| Digit Span | DOM | Sequential digit display and number pad input. |
| Reaction Time | DOM | Single stimulus element (coloured circle). Timing-critical but DOM is adequate with `requestAnimationFrame`. |

---

## Test 1: N-Back

### What it measures

Working memory — the ability to hold and update information over short intervals. Highly relevant to ADHD: working memory deficits are one of the most consistent cognitive findings in ADHD.

### Protocol

| Parameter | Value | Rationale |
|---|---|---|
| N level | 2 (default) | 2-back is the standard for clinical/research use. 1-back is a warm-up/practice level. 3-back is available for advanced users. |
| Stimulus type | Single uppercase letter | Visual, language-independent, clear on mobile screens. |
| Letter set | A B C D E F G H K M N P R S T U W X Y Z (20 letters) | Excludes confusable pairs: I/L, O/Q. |
| Stimulus duration | 500 ms | Letter displayed for 500ms. |
| Inter-stimulus interval | 2000 ms | Blank screen for 2000ms between letters. |
| Total trial duration | 2500 ms per trial | 500ms stimulus + 2000ms ISI. |
| Scorable trials | 20 | Provides adequate statistical power for d-prime. |
| Buffer trials | N (e.g., 2 for 2-back) | Non-scorable trials at the start to fill the buffer. |
| Total trials | 20 + N | 22 total for 2-back. |
| Target ratio | 30% | 6 of 20 scorable trials are targets (matches). |
| Response window | Full 2500ms trial period | User can respond at any point during stimulus + ISI. |
| Session duration | ~55 seconds (22 × 2.5s) | Short enough for daily testing. |

### Sequence Generation

Generate the letter sequence with these constraints:

1. Randomly select letters from the 20-letter set.
2. For target trials (30%), force the letter to match the letter N positions back.
3. **No consecutive targets** — a target cannot immediately follow another target.
4. **No lure matches** — the current letter should not match the (N-1)-back or (N+1)-back letter, as these create interference that makes the test harder in a way that varies by sequence (reducing reliability).
5. If constraints cannot be satisfied, regenerate the sequence.

### Scoring

Four raw counts from the 20 scorable trials:

| | Responded "Match" | No response |
|---|---|---|
| **Was a target** | Hit (H) | Miss (M) |
| **Was not a target** | False Alarm (FA) | Correct Rejection (CR) |

**Hit Rate:** HR = H / (H + M)

**False Alarm Rate:** FAR = FA / (FA + CR)

**d-prime (d')** — signal detection sensitivity:

```
d' = Z(HR) − Z(FAR)
```

Where Z is the inverse of the standard normal CDF (z-score).

**Edge case correction (log-linear):** If HR = 1.0 or FAR = 0.0, the Z-transform is undefined. Apply log-linear correction before computing d':

```
HR_corrected  = (H + 0.5) / (H + M + 1)
FAR_corrected = (FA + 0.5) / (FA + CR + 1)
```

Always use the corrected values to avoid division issues.

**Z-transform implementation** (Abramowitz & Stegun rational approximation):

```
function zScore(p: number): number {
  if (p <= 0 || p >= 1) throw new Error("p must be in (0, 1)");
  if (p > 0.5) return -zScore(1 - p);
  const t = Math.sqrt(-2 * Math.log(p));
  const c0 = 2.515517, c1 = 0.802853, c2 = 0.010328;
  const d1 = 1.432788, d2 = 0.189269, d3 = 0.001308;
  return -(t - (c0 + c1 * t + c2 * t * t) /
           (1 + d1 * t + d2 * t * t + d3 * t * t * t));
}
```

**Additional metrics stored:**

- `accuracy`: (H + CR) / 20 — overall proportion correct
- `meanResponseTimeMs`: Average RT for hits only (time from stimulus onset to response)

### UI

- Centre screen: large letter (72px+ font), displayed for 500ms then replaced by a fixation cross.
- Bottom: single large "MATCH" button (or spacebar on desktop). User taps/presses when current letter matches the letter N positions back.
- Progress bar at top showing trial count.
- No feedback during the test (no green/red indicators on individual trials — this would change behaviour).

### Session Flow

1. Instructions screen: "You will see letters one at a time. Press MATCH when the current letter is the same as the letter shown **2** letters ago."
2. Three worked examples with visual arrows showing the match.
3. "Start" button → 3-2-1 countdown.
4. 22 trials (2 buffer + 20 scored).
5. Results: d-prime score, accuracy percentage, mean RT for hits.

---

## Test 2: Trail Making

### What it measures

- **Part A:** Visual scanning, number sequencing, motor speed.
- **Part B:** Executive function (set-switching between numbers and letters). The B/A ratio isolates executive switching cost from baseline motor speed.

### Protocol

| Parameter | Part A | Part B |
|---|---|---|
| Circles | 25 numbered (1–25) | 25 alternating (1, A, 2, B, ... 13) |
| Task | Tap circles in numerical order | Tap alternating number-letter (1→A→2→B→...) |
| Scoring | Time to completion (ms) | Time to completion (ms) |
| Error handling | Wrong tap → red flash, does not advance, error counted | Same |

### Layout Generation

Circles are positioned using **Poisson disk sampling** to ensure even distribution without clustering:

1. Define the canvas area (responsive to screen size, minimum 300×300px).
2. Set minimum distance between circle centres: `min_dist = canvas_short_side / 7`.
3. Use Bridson's algorithm to generate 25 candidate positions.
4. Assign numbers (Part A) or number-letter pairs (Part B) to positions.
5. **Path crossing constraint:** Check that connecting the circles in order doesn't create excessive path crossings (> 3 crossings). If it does, regenerate. Some crossing is expected and desirable — a trivially easy layout reduces test validity.
6. **Edge padding:** No circle centre within 30px of the canvas edge.
7. Circle radius: 18–22px (scales with canvas size). Must maintain ≥44px tap target (including touch expansion zone).

### Canvas Rendering

- Background: `--color-bg-primary`
- Inactive circles: `--color-bg-tertiary` fill, `--color-border` stroke, white label text.
- Current target circle: subtle pulse animation (accent colour border).
- Completed circles: `--color-accent-muted` fill, line drawn connecting them in order using `--color-accent` at 40% opacity.
- Error flash: circle border flashes `--color-danger` for 200ms.
- Active trail line: drawn from last completed circle to the user's finger/cursor position as they move toward the next target.

### Touch Handling

- Use `pointerdown` on the canvas.
- Hit detection: check if the tap point is within `circle_radius + 10px` of any circle centre (generous touch target).
- Only the next expected circle is a valid target. Tapping any other circle is an error.
- On correct tap: circle fills with accent colour, line extends to it, advance to next target.
- On last circle: stop timer, show results.

### Scoring

Primary: **completion time** in milliseconds (from first circle tap to last).

Secondary:
- **Error count:** Number of incorrect taps.
- **Per-segment times:** Array of times between consecutive correct taps (25 values for Part A). Useful for detecting fatigue or specific slow segments.
- **B/A ratio:** `timePartB / timePartA` — isolates executive switching cost. Typical ratio is 2.0–3.0. Higher ratios suggest greater executive function difficulty.

### Session Flow

1. Instructions: "Tap the circles in order: 1, 2, 3, ... as fast as you can." (Part A)
2. Practice round: 5 circles to familiarise with the mechanic. Results discarded.
3. "Start" → 3-2-1 countdown.
4. Full 25-circle test. Timer starts on first tap.
5. Results: completion time, errors.
6. Optionally proceed to Part B: "Now alternate between numbers and letters: 1, A, 2, B, 3, C..."

---

## Test 3: Digit Span

### What it measures

- **Forward:** Short-term memory capacity (phonological loop).
- **Backward:** Working memory manipulation (requires mental reversal).

Both are core ADHD-relevant measures. Digit span backward is particularly sensitive to medication effects.

### Protocol

| Parameter | Forward | Backward |
|---|---|---|
| Starting span | 3 digits | 2 digits |
| Trials per span | 2 | 2 |
| Max span | 9 digits | 8 digits |
| Stopping rule | Fail both trials at a span length | Same |
| Digit set | 1–9 (no zero — avoids confusion) | Same |
| Presentation rate | 1 digit per second (800ms visible, 200ms blank) | Same |
| Recall direction | Same order as presented | Reverse order |

### Digit Sequence Generation

- No digit repeats within a sequence (e.g., for span 5, select 5 unique digits from 1–9).
- The two trials at the same span length must use different sequences.
- No ascending or descending runs of 3+ (e.g., "3 4 5" is avoided — too easy to chunk).

### Presentation

1. Screen shows "Get ready..." for 1 second.
2. Digits appear one at a time, centred, in large font (48px+):
   - Digit visible for 800ms.
   - Blank for 200ms.
   - Total: 1 second per digit.
3. After the last digit: "Recall" prompt appears with a number pad.

### Input Method

An on-screen number pad (1–9 grid + backspace + submit) is used rather than a keyboard. This ensures consistent input on mobile and desktop:

```
┌───┬───┬───┐
│ 1 │ 2 │ 3 │
├───┼───┼───┤
│ 4 │ 5 │ 6 │
├───┼───┼───┤
│ 7 │ 8 │ 9 │
├───┼───┼───┤
│ ⌫ │   │ ✓ │
└───┴───┴───┘
```

- Each tap appends a digit to the response display.
- Backspace removes the last digit.
- Submit (✓) submits the response when the correct number of digits have been entered.
- Entered digits are shown above the pad as circles/dots that fill in as the user types.
- For **backward mode:** a clear label "Enter digits in REVERSE order" is shown above the pad. If the user enters the sequence in forward order and it matches the forward sequence, show a reminder toast: "Remember: enter the digits backwards."

### Scoring

- **Span:** The longest span at which at least 1 of 2 trials was correct.
- **Total correct trials:** Count of all trials answered correctly across all span lengths.
- **Forward span** and **Backward span** are scored independently.
- **Combined score:** Forward span + Backward span (used in some clinical scoring systems).

### Session Flow

1. Mode selection: "Forward" or "Backward" (or run both sequentially: forward first, then backward).
2. Instructions: "You will see a sequence of numbers. After the sequence, enter them in the [same / reverse] order."
3. Span 3 (forward) or Span 2 (backward) begins.
4. For each span: up to 2 trials. If both fail → test ends.
5. If at least 1 trial correct → advance to next span length.
6. Results: maximum span, total correct, mode.

---

## Test 4: Reaction Time

### What it measures

- **Simple RT:** Basic processing speed — how fast can you respond to a stimulus.
- **Choice RT:** Discrimination and response selection — respond differently based on stimulus type.

Both are sensitive to ADHD medication effects. The **coefficient of variation** (CV = SD/mean) of RT is a particularly useful ADHD marker — high RT variability is a hallmark of ADHD.

### Simple Reaction Time Protocol

| Parameter | Value |
|---|---|
| Trials | 25 valid trials (excluding catch trials) |
| Catch trials | 5 (randomly interspersed — no stimulus appears, user should not respond) |
| Total trials | 30 |
| Stimulus | Green circle (80px diameter) appearing at screen centre |
| Pre-stimulus | Grey fixation cross at centre |
| Inter-stimulus interval | Random 1.0–4.0 seconds (uniform distribution) |
| Response | Tap anywhere on screen or press spacebar |
| Anticipation threshold | RT < 100ms → anticipatory (excluded from analysis) |
| Lapse threshold | RT > 1500ms → lapse (counted separately) |

### Choice Reaction Time Protocol

| Parameter | Value |
|---|---|
| Trials | 40 valid trials |
| Catch trials | 5 |
| Total trials | 45 |
| Stimuli | Arrow pointing left (←) or right (→), displayed at centre |
| Response | Tap left or right side of screen, or press left/right arrow key |
| ISI | Random 1.0–4.0 seconds |
| Anticipation threshold | RT < 150ms |
| Lapse threshold | RT > 2000ms |

### Timing Precision

Response timing uses `event.timeStamp` (from the `keydown` or `pointerdown` event) rather than `performance.now()` called inside the handler. `event.timeStamp` is set by the browser at the moment the input event enters the event queue, before any JavaScript processing delay. This provides the most accurate response timing.

Stimulus onset time is recorded via `requestAnimationFrame` — the callback's `DOMHighResTimeStamp` parameter marks the frame at which the stimulus was first painted.

```
RT = event.timeStamp − stimulus_onset_time
```

### Scoring

**Simple RT:**
- `meanRtMs`: Mean of valid RTs (excluding anticipatory and lapses)
- `medianRtMs`: Median of valid RTs (more robust to outliers)
- `sdRtMs`: Standard deviation of valid RTs
- `cv`: Coefficient of variation = sdRtMs / meanRtMs (key ADHD marker)
- `fastestRtMs`: Minimum valid RT
- `slowestRtMs`: Maximum valid RT (excluding lapses)
- `anticipationCount`: Trials with RT < 100ms
- `lapseCount`: Trials with RT > 1500ms
- `falseAlarmCount`: Responses during catch trials

**Choice RT** (additional):
- `accuracy`: Proportion of correct responses (correct direction)
- `meanCorrectRtMs`: Mean RT for correct responses only
- `errorCount`: Wrong-direction responses

### Catch Trial Handling

During a catch trial, no stimulus appears — the ISI simply continues for 3 seconds. If the user responds during a catch trial, it's a false alarm. The trial then ends and the next trial begins after a normal ISI.

### Session Flow

1. Instructions: "A green circle will appear. Tap as fast as you can when you see it. Sometimes nothing will appear — don't tap then."
2. 3-2-1 countdown.
3. 30 trials (25 stimulus + 5 catch, random order).
4. Results: median RT, CV, accuracy.
5. Optional: proceed to Choice RT.

### UI

- Full-screen test area with dark background.
- Fixation cross (thin, `--color-text-muted`) at centre between stimuli.
- Simple RT stimulus: filled green circle (80px, `--color-success`) at centre.
- Choice RT stimulus: large arrow (64px) at centre — left or right.
- For choice RT: left and right halves of the screen are the tap zones, with a subtle dividing line. Labels "← LEFT" and "RIGHT →" in muted text at bottom.
- No distracting elements — the test area should be visually minimal.
- After each response: brief blank (200ms) before the next ISI begins.

---

## Data Model

All cognitive test results are stored as entries in the same `entries` table using the standard `Entry` schema with `type: "cognitive-test"`. The `data` field uses a discriminated union on `testType`:

```typescript
type CognitiveTestData =
  | NBackResult
  | TrailMakingResult
  | DigitSpanResult
  | ReactionTimeResult;

interface NBackResult {
  testType: "n_back";
  nLevel: number;              // 1, 2, or 3
  dPrime: number;              // signal detection sensitivity
  accuracy: number;            // proportion correct (0–1)
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  meanHitRtMs: number;         // mean RT for hits
  trialCount: number;          // scorable trials (should be 20)
  sequenceLength: number;      // total trials including buffer
  durationMs: number;          // total test duration
  interrupted: boolean;        // true if tab was hidden during test
}

interface TrailMakingResult {
  testType: "trail_making";
  part: "A" | "B";
  completionTimeMs: number;    // time from first tap to last
  errorCount: number;          // incorrect taps
  segmentTimesMs: number[];    // time between each consecutive correct tap
  circleCount: number;         // should be 25
  durationMs: number;          // total test duration including errors
  interrupted: boolean;
}

interface DigitSpanResult {
  testType: "digit_span";
  mode: "forward" | "backward";
  maxSpan: number;             // longest span with ≥1 correct trial
  totalCorrectTrials: number;  // across all span lengths
  totalTrials: number;         // total trials attempted
  startingSpan: number;        // 3 for forward, 2 for backward
  durationMs: number;
  interrupted: boolean;
}

interface ReactionTimeResult {
  testType: "reaction_time";
  mode: "simple" | "choice";
  medianRtMs: number;
  meanRtMs: number;
  sdRtMs: number;
  cv: number;                  // coefficient of variation
  fastestRtMs: number;
  slowestRtMs: number;         // excluding lapses
  validTrialCount: number;
  anticipationCount: number;   // RT < threshold
  lapseCount: number;          // RT > threshold
  falseAlarmCount: number;     // response on catch trial
  accuracy?: number;           // choice RT only: proportion correct
  trialRts: number[];          // individual trial RTs (for trend analysis)
  durationMs: number;
  interrupted: boolean;
}
```

### Entry structure

A cognitive test entry:

```typescript
{
  id: "uuid",
  type: "cognitive-test",
  occurredAt: 1711540200000,    // when the test was taken
  createdAt: 1711540200000,
  updatedAt: 1711540200000,
  data: {
    testType: "reaction_time",
    mode: "simple",
    medianRtMs: 285,
    meanRtMs: 301,
    // ... all fields
  }
}
```

---

## Testing Schedule & Practice Effects

### Recommended Frequency

| Test | Frequency | Rationale |
|---|---|---|
| Reaction Time | Daily | Quick (~2 min), minimal practice effect, sensitive to daily medication changes |
| N-Back | 2–3× per week | Moderate practice effect in first few sessions, then stable |
| Digit Span | Weekly | Significant practice effect; less frequent testing reduces it |
| Trail Making | Weekly | Layout regeneration limits practice effect, but motor learning persists |

The app should not enforce a schedule but can show a "last tested" indicator and suggest which tests are due.

### Practice Effects

Cognitive test scores improve with practice, especially in the first 3–5 sessions. This is a confound for medication analysis. Strategies:

1. **Baseline period:** The first 5 sessions of each test are flagged as `baseline: true`. They are shown on charts but visually distinguished (e.g., dashed line or shaded region). Trend analysis excludes baseline sessions by default.
2. **Reliable Change Index (RCI):** To determine if a score change is "real" (not just practice/noise), compute the RCI:

```
RCI = (score₂ − score₁) / SE_diff
SE_diff = SD_baseline × √(2) × √(1 − r_test_retest)
```

Where `r_test_retest` is the test-retest reliability coefficient (literature values: N-Back ~0.65, Trail Making ~0.75, Digit Span ~0.80, Simple RT ~0.85). An RCI > 1.96 indicates a statistically significant change (p < 0.05).

3. **Within-session consistency:** If a session's score is more than 2 SD from the user's rolling mean (last 10 sessions), flag it as an outlier. Don't exclude it automatically — let the user decide via the notes system.

### Test Order

When running multiple tests in a session, use a fixed order to control for fatigue:

1. Reaction Time (least demanding, serves as warm-up)
2. N-Back (attention-demanding)
3. Trail Making (motor + cognitive)
4. Digit Span (memory-demanding, least affected by prior tests)

The app should allow individual test selection — the full battery is optional.

---

## UI/UX Principles

### Engagement Without Gamification

The tests should feel **clean and purposeful**, not gamified. Avoid:
- Points, scores, levels, or achievements
- Sound effects or celebratory animations
- Leaderboards
- Streaks with penalties for missed days

These distort test-taking behaviour (e.g., rushing for points rather than performing naturally).

**Appropriate engagement:**
- Show personal best for each test (e.g., "Your best d' is 2.4")
- Show sparkline of recent sessions on the test card
- Colour-code results: green if improved from last session, neutral otherwise (never red/punishing)
- After completing a test, show a brief summary comparing to the previous session
- "Test battery" mode: run all four tests in sequence with a single tap

### Test Card Design

Each test appears as a card on the cognitive testing page:

```
┌────────────────────────────────────┐
│ 🧠  N-Back (2-back)               │
│ Last: d' = 2.1 · 85% accuracy     │
│ ▁▂▃▂▃▄▃▅  (sparkline)             │
│ Tested 2 days ago                  │
│                     [ Start Test ] │
└────────────────────────────────────┘
```

### Results Screen

After each test, show:

```
┌────────────────────────────────────┐
│ ✓  N-Back Complete                 │
│                                    │
│  d-prime        2.3  (+0.2)       │
│  Accuracy       90%               │
│  Hit RT         425 ms            │
│                                    │
│  vs. last session: ↑ improved     │
│  vs. 7-day avg:    → stable       │
│                                    │
│  [ Save & Close ]                  │
└────────────────────────────────────┘
```

### Accessibility

- All test stimuli meet WCAG AA contrast ratios.
- Tap targets ≥ 44px.
- Keyboard alternatives for all interactions (spacebar for RT, arrow keys for choice RT, keyboard number input for digit span).
- Screen reader announcements at test start/end (but tests are inherently visual — no attempt to make Trail Making accessible to screen readers, as it's a visual-motor test).

---

## Trends Integration

Cognitive test results integrate with the existing Trends page:

### Chart Types

- **Reaction Time:** Line chart of median RT over time. Secondary line for CV.
- **N-Back:** Line chart of d-prime over time.
- **Trail Making:** Dual line chart (Part A and Part B completion times). Secondary chart for B/A ratio.
- **Digit Span:** Line chart of max span (forward and backward as separate lines).

### Medication Correlation

The PK model's normalised concentration curve can be overlaid with cognitive test results to visualise medication effects:

- X-axis: time of day
- Left Y-axis: normalised drug concentration (0–1)
- Right Y-axis: cognitive test score
- Plot test results as point markers on the timeline
- This allows the user to see if their best cognitive scores correlate with peak medication levels

This correlation view is a future enhancement — the data model supports it from day one because both medication doses and cognitive tests share the same `occurredAt` timestamp in the entries table.
