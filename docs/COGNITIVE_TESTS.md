# Titrate — Cognitive Test Specifications

> **Superseded in part.** See [COGNITIVE_TEST_REVIEW.md](COGNITIVE_TEST_REVIEW.md)
> for the current verdict on which tests are worth running and the corrected
> parameters for reaction time and n-back. Where the two disagree, the review
> wins. This document remains the reference for test mechanics.

Detailed implementation specifications for four cognitive tests designed for ADHD self-monitoring. Each test is scientifically grounded, implementable in-browser with accurate timing, and produces auto-logged results stored in IndexedDB alongside other health metrics.

---

## Table of Contents

1. [Cross-Cutting Concerns](#cross-cutting-concerns)
2. [Test 1: N-Back](#test-1-n-back)
3. [Test 2: Trail Making Test (TMT)](#test-2-trail-making-test-tmt)
4. [Test 3: Digit Span](#test-3-digit-span)
5. [Test 4: Reaction Time](#test-4-reaction-time)
6. [Testing Session Management](#testing-session-management)
7. [Data Model](#data-model)
8. [Engagement Without Compromising Validity](#engagement-without-compromising-validity)
9. [Feedback and Longitudinal Tracking](#feedback-and-longitudinal-tracking)
10. [References](#references)

---

## Cross-Cutting Concerns

### Browser Timing Accuracy

All four tests require precise timing. The following principles apply across all implementations:

**Use `performance.now()` for all timing measurements.**
- Returns a `DOMHighResTimeStamp` (floating-point milliseconds since page load) with sub-millisecond precision.
- Monotonic — never decreases, unaffected by system clock adjustments.
- Reduced precision in background tabs or cross-origin-isolated contexts; tests must enforce foreground-only execution.

**Use `requestAnimationFrame` for stimulus presentation.**
- Ensures stimuli appear on the next screen paint, not at an arbitrary JS execution moment.
- The callback receives a high-resolution timestamp synchronized with the display refresh.
- At 60 Hz, the minimum achievable stimulus duration is ~16.7 ms. All stimulus durations should be specified as multiples of one frame where precision matters (reaction time test).

**Timing measurement pattern:**

```typescript
// Stimulus onset
const onsetTime = performance.now();
requestAnimationFrame(() => {
  renderStimulus();
  // onsetTime is the accurate pre-render timestamp
});

// Response capture (on keydown/pointerdown)
const responseTime = performance.now();
const reactionTime = responseTime - onsetTime;
```

**Tab visibility enforcement:**
- Listen for `document.visibilitychange`. If the tab becomes hidden during a test session, pause the test and discard the current trial. Record a `tabHiddenCount` in the session metadata. Sessions with `tabHiddenCount > 0` are flagged as potentially invalid.

**Touch vs Click handling:**
- Use `pointerdown` events (unified API for mouse/touch/pen).
- On touch devices, prevent the 300 ms click delay by using `touch-action: manipulation` CSS on interactive test elements.
- For the TMT (canvas-based), handle `pointerdown` + `pointermove` for drawing trails.

### State Management

Each test follows a finite state machine pattern:

```
IDLE → INSTRUCTIONS → COUNTDOWN → RUNNING → COMPLETED
                                    ↕
                                  PAUSED (tab hidden)
```

State is managed via a `useReducer` hook local to each test component. No global state management is needed — test state is ephemeral and only the final results are persisted to the database.

### Rendering Strategy

| Test | Rendering | Rationale |
|---|---|---|
| N-Back | DOM (React) | Single letter in center of screen; no complex graphics |
| Trail Making | HTML Canvas | Free-form circle placement, line drawing, hit detection |
| Digit Span | DOM (React) | Sequential digit display, number pad input |
| Reaction Time | DOM (React) | Single stimulus element; CSS transitions sufficient |

Canvas is only used where spatial hit-testing or free-form drawing is required (TMT). DOM rendering is preferred elsewhere for accessibility and simplicity.

### Accessibility

- All tests provide clear text instructions before starting.
- Keyboard alternatives exist where feasible (N-Back: spacebar for match; Digit Span: number keys; RT: spacebar).
- Color is never the sole indicator of state — always paired with shape, text, or animation.
- `aria-live` regions announce test state changes (trial count, score) for screen readers when the test is not timing-critical.

---

## Test 1: N-Back

### Overview

The N-Back test measures working memory by requiring the user to compare each stimulus to the one presented N positions back in a sequence. It is the most widely used working memory paradigm in cognitive neuroscience and is sensitive to ADHD-related working memory deficits.

### Protocol Specification

| Parameter | Value | Rationale |
|---|---|---|
| **Stimulus type** | Single uppercase letter (A–Z, excluding similar pairs like I/L, O/Q) | Visual letter N-Back is the most practical for web; 20 distinct letters after exclusions |
| **Usable letter set** | A, B, C, D, E, F, G, H, J, K, M, N, P, R, S, T, U, V, W, Y | 20 letters, avoiding I/L, O/Q/0 confusion |
| **N values supported** | 1-back, 2-back, 3-back | 1-back is warm-up/control; 2-back is the standard difficulty; 3-back is challenging |
| **Default N** | 2 | Standard in research literature |
| **Stimulus duration** | 500 ms | Letter appears for 500 ms, then blank |
| **Inter-stimulus interval** | 2000 ms (blank screen between stimuli) | Total trial duration = 2500 ms (stimulus + ISI) |
| **Total trial duration** | 2500 ms per trial | Matches Jaeggi et al. protocol |
| **Trials per block** | 20 + N (N initial non-matchable trials) | For 2-back: 22 total presentations, 20 scorable trials |
| **Target ratio** | 30% of scorable trials are matches (6 out of 20) | Standard ratio; prevents response bias |
| **Blocks per session** | 3 blocks (one at each N level) or 1 block at selected N | User can choose single-N or full battery |
| **Response window** | Entire 2500 ms trial duration (stimulus + ISI) | User can respond while letter is visible or during blank |
| **Response mechanism** | Press spacebar or tap "Match" button | Single-response paradigm: respond only on match trials |

### What Constitutes a Match

A trial is a **match** if the current letter is identical to the letter presented N positions earlier.

Example for 2-back with sequence `A B C B A`:
- Trial 1 (A): no match possible (no letter 2 back)
- Trial 2 (B): no match possible (no letter 2 back)
- Trial 3 (C): compare to trial 1 (A) → **no match**
- Trial 4 (B): compare to trial 2 (B) → **MATCH**
- Trial 5 (A): compare to trial 3 (C) → **no match**

### Sequence Generation Algorithm

```typescript
function generateNBackSequence(n: number, totalTrials: number, targetRatio: number): string[] {
  const letters = 'ABCDEFGHJKMNPRSTUVWY'.split('');
  const totalPresentations = totalTrials + n;
  const targetCount = Math.round(totalTrials * targetRatio);

  // 1. Decide which scorable trials will be targets
  const scorableIndices = Array.from({ length: totalTrials }, (_, i) => i + n);
  const targetIndices = new Set<number>();
  // Randomly select targetCount indices, ensuring no consecutive targets
  // (consecutive targets create lure effects that complicate scoring)
  while (targetIndices.size < targetCount) {
    const idx = scorableIndices[Math.floor(Math.random() * scorableIndices.length)];
    if (!targetIndices.has(idx) && !targetIndices.has(idx - 1) && !targetIndices.has(idx + 1)) {
      targetIndices.add(idx);
    }
  }

  // 2. Fill sequence
  const sequence: string[] = [];
  for (let i = 0; i < totalPresentations; i++) {
    if (targetIndices.has(i)) {
      // This trial must match the letter n positions back
      sequence.push(sequence[i - n]);
    } else {
      // This trial must NOT match the letter n positions back
      let letter: string;
      do {
        letter = letters[Math.floor(Math.random() * letters.length)];
      } while (i >= n && letter === sequence[i - n]);
      sequence.push(letter);
    }
  }
  return sequence;
}
```

### Scoring Formulas

For each scorable trial (trials after the first N), classify the outcome:

| | User pressed "Match" | User did not respond |
|---|---|---|
| **Trial IS a match** | Hit | Miss |
| **Trial is NOT a match** | False Alarm | Correct Rejection |

**Metrics:**

| Metric | Formula |
|---|---|
| Hit Rate (HR) | hits / (hits + misses) |
| False Alarm Rate (FAR) | false alarms / (false alarms + correct rejections) |
| Accuracy | (hits + correct rejections) / total scorable trials |
| d-prime (d') | Z(HR) - Z(FAR) |
| Response Bias (c) | -0.5 × (Z(HR) + Z(FAR)) |
| Mean RT (hits only) | mean of reaction times on hit trials (ms) |

**d-prime edge cases:**
- If HR = 1.0 or FAR = 0.0, the Z-transform is undefined (±∞). Apply the log-linear correction: add 0.5 to all cells before computing rates. So HR = (hits + 0.5) / (hits + misses + 1) and FAR = (false alarms + 0.5) / (false alarms + correct rejections + 1).

**Z-transform implementation:**

```typescript
function zScore(p: number): number {
  // Rational approximation of the inverse normal CDF (Abramowitz & Stegun 26.2.23)
  if (p <= 0) return -5;
  if (p >= 1) return 5;
  if (p < 0.5) return -zScore(1 - p);

  const t = Math.sqrt(-2 * Math.log(1 - p));
  const c0 = 2.515517, c1 = 0.802853, c2 = 0.010328;
  const d1 = 1.432788, d2 = 0.189269, d3 = 0.001308;
  return t - (c0 + c1 * t + c2 * t * t) / (1 + d1 * t + d2 * t * t + d3 * t * t * t);
}
```

### UI/UX Design

**Instructions screen:**
```
╔══════════════════════════════════════╗
║                                      ║
║  N-Back Working Memory Test          ║
║                                      ║
║  Letters will appear one at a time.  ║
║                                      ║
║  Press SPACE (or tap the button)     ║
║  when the current letter matches     ║
║  the one from 2 steps ago.           ║
║                                      ║
║  Example:  A  B  C  B ← match!      ║
║                                      ║
║  Difficulty: [1] [2] [3]            ║
║                                      ║
║        [ Start Test ]                ║
║                                      ║
╚══════════════════════════════════════╝
```

**Running test screen:**
```
╔══════════════════════════════════════╗
║  2-Back        Trial 8 of 22        ║
║                                      ║
║                                      ║
║                                      ║
║               ┌───┐                  ║
║               │ K │                  ║
║               └───┘                  ║
║                                      ║
║                                      ║
║                                      ║
║          [ MATCH ]                   ║
║                                      ║
║  ████████░░░░░░░░░░ 36%             ║
╚══════════════════════════════════════╝
```

- Letter displayed in center, large font (72px+), white on dark background.
- Letter appears for 500 ms, then screen goes blank for 2000 ms.
- "MATCH" button at bottom center (for touch users). Keyboard users press spacebar.
- Brief visual feedback on response: button pulses green (correct) or red (incorrect). Feedback duration: 200 ms. Feedback is non-blocking — the next trial continues on schedule regardless.
- Progress bar at bottom showing trial completion percentage.
- Trial counter in the header.

**Results screen:**
```
╔══════════════════════════════════════╗
║                                      ║
║  Results: 2-Back                     ║
║                                      ║
║  ┌────────────────────────────────┐  ║
║  │  Accuracy     85%              │  ║
║  │  d-prime      2.14             │  ║
║  │  Hits         5 / 6            │  ║
║  │  False Alarms 1                │  ║
║  │  Avg RT       482 ms           │  ║
║  └────────────────────────────────┘  ║
║                                      ║
║  vs. Previous: ▲ +0.3 d'            ║
║                                      ║
║  [ Try Again ]  [ Done ]            ║
║                                      ║
╚══════════════════════════════════════╝
```

### Session Flow

1. User navigates to Cognitive Tests → N-Back.
2. Instructions screen with N-level selector (1, 2, 3). Default: 2.
3. User taps "Start Test". 3-second countdown (3… 2… 1…).
4. First N trials are non-scorable warm-up (displayed the same way, but no match is possible).
5. For each trial:
   a. Show letter for 500 ms.
   b. Blank screen for 2000 ms.
   c. Listen for spacebar/tap during the entire 2500 ms window.
   d. Record: stimulus, whether it was a target, whether user responded, reaction time (if responded).
   e. Show brief feedback flash (200 ms, non-blocking).
6. After all trials: compute scores, display results screen.
7. Auto-save results to database.
8. User can tap "Try Again" (restarts with new sequence) or "Done" (returns to test menu).

### Technical Implementation Notes

- **Timing loop**: Use `setInterval` is NOT suitable (drifts). Instead, use a `requestAnimationFrame` loop that checks elapsed time against `performance.now()` to determine when to advance trials. This prevents drift over 20+ trials.
- **State per trial**: `{ index: number, stimulus: string, isTarget: boolean, responded: boolean, responseTime: number | null, onset: number }`.
- **Premature response prevention**: Ignore responses during the first 100 ms of stimulus presentation (likely accidental/anticipatory).

### Validity Considerations

- **Tab switching**: If the user switches tabs or the window loses focus during a trial, discard that trial and flag the session. If more than 2 trials are discarded, mark the session as invalid.
- **Response pattern detection**: If the user presses "Match" on every trial (or never), the session is invalid. Flag if hit rate > 0.95 or FAR > 0.5.
- **Minimum RT**: Responses faster than 100 ms are anticipatory and excluded from RT calculations (but the response itself still counts as a hit/FA for accuracy).
- **Session duration**: ~55 seconds per block of 22 trials. A full 3-block session (1-back, 2-back, 3-back) takes ~3 minutes.

### Key References

- Kirchner, W.K. (1958). Age differences in short-term retention of rapidly changing information. *Journal of Experimental Psychology*, 55(4), 352–358. (Original N-Back paradigm)
- Jaeggi, S.M., et al. (2010). The relationship between n-back performance and matrix reasoning. *Intelligence*, 38(6), 625–635. (Standard protocol parameters)
- Haatveit, B.C., et al. (2010). The validity of d-prime as a working memory index. *Neuropsychology*, 24(1), 101–107.
- Kane, M.J., et al. (2007). Working memory, attention control, and the N-back task. *Journal of Experimental Psychology: Learning, Memory, and Cognition*, 33(3), 615–622.

---

## Test 2: Trail Making Test (TMT)

### Overview

The TMT measures visual attention, processing speed, and executive function (set-shifting). Part A (numbers only) measures baseline visual-motor speed. Part B (numbers and letters alternating) adds a cognitive switching component. The B/A ratio isolates executive function from motor speed.

### Protocol Specification

| Parameter | Value | Rationale |
|---|---|---|
| **Part A circles** | 25 numbered circles (1–25) | Standard Reitan protocol |
| **Part B circles** | 25 circles: numbers 1–13 and letters A–L | Standard protocol; alternation 1→A→2→B→…→13 |
| **Part A sequence** | 1 → 2 → 3 → … → 25 | Sequential numeric |
| **Part B sequence** | 1 → A → 2 → B → 3 → C → … → 12 → L → 13 | Alternating number-letter |
| **Circle diameter** | 44px minimum (touch target), 48px recommended | WCAG touch target; scales with canvas size |
| **Minimum spacing** | 20px between circle edges (not centers) | Prevents accidental mis-taps on adjacent circles |
| **Canvas size** | Responsive: fills available width, aspect ratio ~4:3 | Scales from phone (360px wide) to tablet/desktop |
| **Time limit** | 300 seconds (5 minutes) per part | Standard clinical cutoff |
| **Practice trial** | 8-circle mini version before each part | Standard; ensures comprehension |

### Circle Layout Generation

Circles must be placed so that:
1. No two circles overlap (minimum 20px gap between edges).
2. The correct path doesn't cross itself excessively (some crossing is acceptable — the original paper test has crossings).
3. Circles are distributed across the full canvas area (no large empty regions).
4. The layout is randomized per session to prevent memorization.

**Algorithm — Poisson Disk Sampling with Path Optimization:**

```typescript
interface Circle {
  x: number;
  y: number;
  label: string;
  index: number;  // sequence order
}

function generateTMTLayout(
  canvasWidth: number,
  canvasHeight: number,
  labels: string[],
  circleDiameter: number,
  minGap: number
): Circle[] {
  const margin = circleDiameter;
  const minDist = circleDiameter + minGap;
  const maxAttempts = 1000;

  // Phase 1: Place circles using rejection sampling
  const circles: Circle[] = [];
  for (let i = 0; i < labels.length; i++) {
    let placed = false;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const x = margin + Math.random() * (canvasWidth - 2 * margin);
      const y = margin + Math.random() * (canvasHeight - 2 * margin);
      const tooClose = circles.some(c =>
        Math.hypot(c.x - x, c.y - y) < minDist
      );
      if (!tooClose) {
        circles.push({ x, y, label: labels[i], index: i });
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Fallback: use grid placement with jitter
      const cols = Math.ceil(Math.sqrt(labels.length));
      const cellW = (canvasWidth - 2 * margin) / cols;
      const cellH = (canvasHeight - 2 * margin) / Math.ceil(labels.length / cols);
      const col = i % cols;
      const row = Math.floor(i / cols);
      circles.push({
        x: margin + col * cellW + cellW / 2 + (Math.random() - 0.5) * cellW * 0.4,
        y: margin + row * cellH + cellH / 2 + (Math.random() - 0.5) * cellH * 0.4,
        label: labels[i],
        index: i,
      });
    }
  }

  // Phase 2: Shuffle spatial positions (labels stay in order,
  // positions are randomized so sequence order ≠ spatial order)
  const positions = circles.map(c => ({ x: c.x, y: c.y }));
  shuffleArray(positions);
  circles.forEach((c, i) => { c.x = positions[i].x; c.y = positions[i].y; });

  return circles;
}
```

### Scoring Formulas

| Metric | Formula | Description |
|---|---|---|
| **Completion Time (Part A)** | `endTime - startTime` (seconds, 2 decimal places) | Primary Part A score |
| **Completion Time (Part B)** | `endTime - startTime` (seconds, 2 decimal places) | Primary Part B score |
| **B/A Ratio** | `timeB / timeA` | Isolates executive switching; typical ratio 2.0–3.0 |
| **B−A Difference** | `timeB - timeA` (seconds) | Alternative executive function index |
| **Error Count (Part A)** | Total wrong circles tapped | Secondary measure |
| **Error Count (Part B)** | Total wrong circles tapped | Often higher due to set-switching errors |
| **Time per segment** | Time between each consecutive correct tap | Reveals where slowdowns occur |

**Normative reference points (ages 25–54):**

| Measure | Average | Below Average | Impaired |
|---|---|---|---|
| Part A | 29 seconds | > 40 seconds | > 78 seconds |
| Part B | 75 seconds | > 100 seconds | > 273 seconds |

### UI/UX Design

**Instructions screen:**
```
╔══════════════════════════════════════╗
║                                      ║
║  Trail Making Test — Part A          ║
║                                      ║
║  Tap the numbered circles in order,  ║
║  as fast as you can:                 ║
║  1 → 2 → 3 → ... → 25              ║
║                                      ║
║  If you tap the wrong circle,        ║
║  it will flash red. Keep going.      ║
║                                      ║
║        [ Start ]                     ║
║                                      ║
╚══════════════════════════════════════╝
```

**Running test screen (Part A):**
```
╔══════════════════════════════════════╗
║  Part A          ⏱ 00:12.3          ║
║  Next: 7                             ║
║  ┌──────────────────────────────┐   ║
║  │    (14)        (3)           │   ║
║  │         (21)       (8)      │   ║
║  │  (7)                  (19)  │   ║
║  │       (1)    (11)          │   ║
║  │  (16)     (25)    (5)     │   ║
║  │       (9)      (22)       │   ║
║  │  (13)  ─ ─ ─ ─ ─ (2)     │   ║
║  │     (18)    (6)   (15)    │   ║
║  │  (24)  (10)    (20)       │   ║
║  │       (4)   (17)   (23)   │   ║
║  │  (12)           (7)       │   ║
║  └──────────────────────────────┘   ║
╚══════════════════════════════════════╝
```

- Circles are drawn on a canvas element.
- The "next" target circle has a subtle accent-colored ring/glow to guide the user (optional — can be toggled for harder mode).
- Correctly tapped circles turn accent-colored and a line is drawn from the previous circle to the tapped one.
- Incorrectly tapped circles flash red for 300 ms. The error is counted but the test continues — the user must find the correct circle.
- Timer runs in the header. Shows elapsed time with 100 ms precision.
- "Next: N" label shows which circle to find next.
- Already-connected circles and their connecting lines remain visible throughout.

**Part B differences:**
- Circles contain both numbers (1–13) and letters (A–L).
- "Next" indicator alternates: "Next: 1", "Next: A", "Next: 2", "Next: B", etc.
- Different colored rings for numbers vs letters (e.g., accent for numbers, a secondary color for letters) to subtly aid discrimination without making it too easy.

### Session Flow

1. User selects TMT from the cognitive tests menu.
2. Instructions for Part A displayed.
3. Practice trial: 8-circle mini version (1→2→…→8). Results not recorded. Ensures the user understands the task.
4. "Ready?" confirmation → canvas renders with 25 circles.
5. Timer starts on first circle tap (not when canvas renders — gives user time to scan).
6. User taps circles in order. Lines drawn between correct taps.
7. On completion (circle 25 tapped) or timeout (300 s), Part A results recorded.
8. Brief rest screen (5 seconds), then Part B instructions.
9. Practice trial for Part B: 8 circles (1→A→2→B→3→C→4→D).
10. Part B runs identically to Part A but with alternating sequence.
11. Results screen shows both parts' times, errors, and B/A ratio.
12. Auto-save to database.

### Technical Implementation Notes

- **Canvas rendering**: Use a 2D canvas context. Draw circles with `arc()`, labels with `fillText()`. Maintain a list of circles with their positions for hit-testing.
- **Hit detection**: On `pointerdown`, compute distance from tap point to each circle center. If distance < radius, it's a tap on that circle. If multiple circles are within range (shouldn't happen with minimum spacing), choose the closest.
- **Responsive canvas**: Set canvas `width`/`height` attributes to match CSS pixel dimensions × `devicePixelRatio` for crisp rendering on high-DPI screens. Scale the drawing context accordingly.
- **Line drawing**: Store the sequence of correctly tapped circle centers. On each correct tap, draw a line from the previous center to the current one.
- **Touch precision**: On mobile, finger taps are imprecise. Increase the effective hit radius to `circleRadius + 8px` for touch events (detected via `pointerType === 'touch'`).
- **Per-segment timing**: Record `performance.now()` at each correct tap. The array of timestamps enables analysis of where the user slowed down (valuable for tracking cognitive fatigue within a session).

### Validity Considerations

- **Timeout**: If the user doesn't complete within 300 seconds, record the time as 300 and note `timedOut: true`. Still save how many circles were completed.
- **Excessive errors**: If error count exceeds 10 on a single part, flag the session. The user may not understand the task.
- **Practice trial failure**: If the user cannot complete the 8-circle practice, prompt them to re-read instructions. Do not proceed to the full test until the practice is completed.
- **Very fast completion**: Part A < 10 seconds or Part B < 20 seconds on a phone is suspicious (possible random tapping). Flag but don't invalidate.
- **Canvas too small**: On very small screens (< 320px wide), warn the user that accuracy may be reduced.

### Key References

- Reitan, R.M. (1958). Validity of the Trail Making Test as an indicator of organic brain damage. *Perceptual and Motor Skills*, 8, 271–276.
- Bowie, C.R. & Harvey, P.D. (2006). Administration and interpretation of the Trail Making Test. *Nature Protocols*, 1(5), 2277–2281.
- Fellows, R.P., et al. (2017). Multicomponent analysis of a digital Trail Making Test. *Clinical Neuropsychologist*, 31(1), 154–167.
- Dahmen, J., et al. (2017). An Analysis of a Digital Variant of the Trail Making Test Using Machine Learning Techniques. *Technology and Health Care*, 25(2), 251–264.

---

## Test 3: Digit Span

### Overview

The Digit Span test measures short-term and working memory capacity. Forward span tests phonological loop / short-term storage. Backward span adds a manipulation component, engaging the central executive. Both are components of the WAIS-IV and are sensitive to ADHD-related working memory deficits.

### Protocol Specification

| Parameter | Value | Rationale |
|---|---|---|
| **Modes** | Forward and Backward (run sequentially) | Standard WAIS-IV protocol |
| **Starting span (Forward)** | 3 digits | Standard; span 2 is trivially easy for adults |
| **Starting span (Backward)** | 2 digits | Standard; backward is harder, so start lower |
| **Maximum span** | 9 digits (forward), 8 digits (backward) | Ceiling for normal adults; higher values are exceptionally rare |
| **Trials per span length** | 2 | Standard; two chances at each length |
| **Stopping rule** | Fail both trials at a span length → stop | Standard WAIS-IV discontinuation rule |
| **Digit set** | 1–9 (no zero) | Standard; zero is visually/phonologically distinct |
| **Presentation rate** | 1 digit per second (800 ms visible, 200 ms blank) | Standard clinical rate; slightly faster than WAIS norm (1/sec spoken) |
| **Presentation method** | Visual: one digit at a time, centered on screen | More reliable cross-browser than Web Speech API; consistent timing |
| **Input method** | On-screen number pad (1–9) + submit button | More accessible than keyboard on mobile; prevents autocorrect issues |
| **Inter-trial interval** | 1500 ms (blank screen between response and next sequence) | Gives user time to reset attention |
| **Sequence constraints** | No repeated digits within a sequence; no more than 2 consecutive ascending/descending digits | Prevents trivially easy patterns |

### Sequence Generation

```typescript
function generateDigitSequence(length: number): number[] {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const sequence: number[] = [];

  for (let i = 0; i < length; i++) {
    let digit: number;
    let attempts = 0;
    do {
      digit = digits[Math.floor(Math.random() * digits.length)];
      attempts++;
    } while (
      attempts < 50 && (
        sequence.includes(digit) || // no repeats (when length ≤ 9)
        hasConsecutiveRun(sequence, digit) // no 3+ ascending/descending
      )
    );
    sequence.push(digit);
  }
  return sequence;
}

function hasConsecutiveRun(seq: number[], next: number): boolean {
  if (seq.length < 2) return false;
  const last = seq[seq.length - 1];
  const prev = seq[seq.length - 2];
  // Check for 3 consecutive ascending or descending
  return (last - prev === next - last) && (Math.abs(next - last) === 1);
}
```

### Scoring Formulas

| Metric | Formula | Description |
|---|---|---|
| **Forward Span** | Longest span length with at least 1 correct trial | Primary forward score |
| **Backward Span** | Longest span length with at least 1 correct trial | Primary backward score |
| **Forward Total** | Sum of correct trials across all span lengths | Raw score (0–14 max for spans 3–9) |
| **Backward Total** | Sum of correct trials across all span lengths | Raw score (0–14 max for spans 2–8) |
| **Combined Total** | Forward Total + Backward Total | Overall working memory score |
| **Longest Sequence (Forward)** | Maximum span length where at least 1 trial was correct | Same as Forward Span |
| **Longest Sequence (Backward)** | Maximum span length where at least 1 trial was correct | Same as Backward Span |

**Normative reference points (adults 25–54):**

| Measure | Below Average | Average | Above Average |
|---|---|---|---|
| Forward Span | ≤ 4 | 5–7 | ≥ 8 |
| Backward Span | ≤ 3 | 4–6 | ≥ 7 |

### UI/UX Design

**Instructions screen:**
```
╔══════════════════════════════════════╗
║                                      ║
║  Digit Span — Forward                ║
║                                      ║
║  You'll see a sequence of numbers,   ║
║  one at a time.                      ║
║                                      ║
║  After the sequence ends, enter      ║
║  the numbers in the SAME order.      ║
║                                      ║
║  The sequences get longer each       ║
║  round. You get 2 tries at each      ║
║  length.                             ║
║                                      ║
║        [ Start ]                     ║
║                                      ║
╚══════════════════════════════════════╝
```

**Digit presentation phase:**
```
╔══════════════════════════════════════╗
║  Forward · Span 5 · Trial 1         ║
║                                      ║
║                                      ║
║                                      ║
║               ┌───┐                  ║
║               │ 7 │                  ║
║               └───┘                  ║
║                                      ║
║           Digit 3 of 5              ║
║                                      ║
║                                      ║
║                                      ║
╚══════════════════════════════════════╝
```

- Each digit displayed in large font (80px+), centered, for 800 ms.
- 200 ms blank between digits.
- A small "Digit X of Y" counter at the bottom.
- No interaction allowed during presentation.

**Input phase:**
```
╔══════════════════════════════════════╗
║  Forward · Span 5 · Trial 1         ║
║                                      ║
║  Enter the digits:                   ║
║                                      ║
║  ┌──────────────────────────────┐   ║
║  │  7  3  _  _  _               │   ║
║  └──────────────────────────────┘   ║
║                                      ║
║  ┌─────┬─────┬─────┐              ║
║  │  1  │  2  │  3  │              ║
║  ├─────┼─────┼─────┤              ║
║  │  4  │  5  │  6  │              ║
║  ├─────┼─────┼─────┤              ║
║  │  7  │  8  │  9  │              ║
║  ├─────┼─────┼─────┤              ║
║  │  ⌫  │     │  ✓  │              ║
║  └─────┴─────┴─────┘              ║
║                                      ║
╚══════════════════════════════════════╝
```

- Number pad with large touch targets (56px × 56px minimum).
- Backspace button (⌫) to correct mistakes.
- Submit button (✓) enabled only when enough digits are entered.
- Input slots show entered digits and underscores for remaining.
- For backward mode, the instruction says "enter the digits in REVERSE order" and input slots are highlighted right-to-left.

**Feedback between trials:**
```
╔══════════════════════════════════════╗
║                                      ║
║           ✓ Correct!                 ║
║                                      ║
║     Moving to next sequence...       ║
║                                      ║
╚══════════════════════════════════════╝
```
or
```
╔══════════════════════════════════════╗
║                                      ║
║           ✗ Incorrect               ║
║                                      ║
║   Correct answer was: 7 3 1 9 2     ║
║   Your answer:        7 3 2 9 1     ║
║                                      ║
║     Trial 2 coming up...            ║
║                                      ║
╚══════════════════════════════════════╝
```

- Feedback shown for 2000 ms.
- On incorrect: show the correct sequence alongside the user's response so they understand the error.

### Session Flow

1. User selects Digit Span from the cognitive tests menu.
2. Instructions for Forward Span displayed.
3. User taps "Start". 2-second countdown.
4. **Forward phase:**
   a. Begin at span length 3.
   b. Generate random sequence. Present digits one at a time.
   c. After last digit, show input phase (number pad + slots).
   d. User enters their response and submits.
   e. Compare response to stimulus sequence. Record correct/incorrect.
   f. Show brief feedback (2 s).
   g. If trial 1 of this span: proceed to trial 2 (new sequence, same length).
   h. If trial 2: check stopping rule.
      - At least 1 correct → increment span length, proceed.
      - Both incorrect → forward phase ends.
   i. Repeat until stopped or max span (9) reached.
5. Transition screen: "Forward complete. Now for Backward." (3 s pause).
6. Instructions for Backward Span displayed (user must enter digits in reverse order).
7. **Backward phase** follows the same logic, starting at span 2.
8. Results screen shows all scores.
9. Auto-save to database.

### Technical Implementation Notes

- **Timing accuracy**: Digit presentation uses `requestAnimationFrame` with `performance.now()` timestamps to ensure consistent 800 ms display / 200 ms blank regardless of frame rate.
- **Input validation**: Only accept the exact number of digits matching the span length. Disable submit until all slots are filled. Allow backspace to correct.
- **Keyboard support**: Number keys 1–9 map to digit entry. Backspace key maps to ⌫. Enter key maps to submit.
- **State shape**: `{ mode: 'forward' | 'backward', spanLength: number, trialNumber: 1 | 2, phase: 'presenting' | 'input' | 'feedback', sequence: number[], userInput: number[], results: TrialResult[] }`.
- **No time pressure on input**: Unlike the other tests, there is no time limit on how long the user takes to enter their response. The test measures memory capacity, not speed. However, record input time for potential future analysis.

### Validity Considerations

- **Suspiciously fast input**: If the user submits within 500 ms of the input phase appearing, they likely aren't recalling (they're randomly guessing). Flag but don't invalidate.
- **Pattern responses**: If the user enters "1 2 3 4 5" regardless of the presented sequence, flag as invalid.
- **Backward mode confusion**: If the user consistently enters forward-order responses in backward mode, the instructions may not have been understood. After 2 consecutive forward-order responses in backward mode, show a reminder that the order should be reversed.
- **Minimum engagement**: If the user fails both trials at the starting span (span 3 forward, span 2 backward), the test ends immediately. Record the result but flag as potentially invalid (the user may not have been paying attention or may not understand the task).

### Key References

- Wechsler, D. (2008). *WAIS-IV Administration and Scoring Manual*. San Antonio, TX: Pearson.
- Woods, D.L., et al. (2011). Improving digit span assessment of short-term verbal memory. *Journal of Clinical and Experimental Neuropsychology*, 33(1), 101–111.
- Reynolds, C.R. (1997). Forward and backward memory span should not be combined for clinical analysis. *Archives of Clinical Neuropsychology*, 12(1), 29–40.
- Kessels, R.P., et al. (2008). The backward span of the Corsi Block-Tapping Task and its association with the WAIS-III Digit Span. *Assessment*, 15(4), 426–434.

---

## Test 4: Reaction Time (Simple & Choice)

### Overview

Reaction time tests measure processing speed and sustained attention — both impaired in ADHD. Simple RT measures basic psychomotor speed. Choice RT adds a discrimination/decision component. The difference between choice and simple RT isolates decision time from motor speed, analogous to the TMT B/A ratio.

### Protocol Specification

#### Simple Reaction Time

| Parameter | Value | Rationale |
|---|---|---|
| **Stimulus** | Green circle (80px diameter) appearing at screen center | High contrast, unambiguous |
| **Background** | Dark, with a fixation cross (+) visible during ISI | Fixation point helps sustain attention |
| **Trials** | 25 (+ 2 practice trials not scored) | Enough for stable mean/median; short enough to prevent fatigue |
| **Inter-stimulus interval** | Random 1000–4000 ms (uniform distribution) | Prevents anticipatory timing; variable ISI is standard |
| **Catch trials** | 3–5 trials (12–20%) where no stimulus appears | Detects anticipatory responding. ISI runs for 5000 ms, then the next trial begins. |
| **Response** | Press spacebar or tap anywhere on screen | Single motor response |
| **Response window** | 100–1500 ms after stimulus onset | RT < 100 ms = anticipatory; RT > 1500 ms = lapse |
| **Feedback** | Show RT in milliseconds after each trial (briefly, 500 ms) | Keeps user engaged; standard in computerized versions |

#### Choice Reaction Time

| Parameter | Value | Rationale |
|---|---|---|
| **Stimuli** | Circle appears on LEFT or RIGHT side of screen | Two-choice paradigm; simplest valid choice RT |
| **Stimulus appearance** | Green circle (80px) on left or right half of screen | Position-based discrimination; no color confusion |
| **Trials** | 40 (+ 4 practice trials not scored) | More trials needed for choice RT reliability; ~2–3 min |
| **Inter-stimulus interval** | Random 1000–3500 ms (uniform distribution) | Same rationale as simple RT |
| **Catch trials** | 4–6 trials (10–15%) where no stimulus appears | Same as simple RT |
| **Response** | Left arrow key / tap left half = left stimulus; Right arrow key / tap right half = right stimulus | Spatially compatible mapping reduces learning |
| **Response window** | 150–2000 ms after stimulus onset | Choice RT is naturally slower; wider window |
| **Stimulus ratio** | 50/50 left/right (balanced, randomized order) | No response bias |

### Scoring Formulas

| Metric | Formula | Description |
|---|---|---|
| **Mean RT** | mean(valid RTs) | Average reaction time (ms) |
| **Median RT** | median(valid RTs) | More robust to outliers than mean |
| **SD RT** | stdev(valid RTs) | Intra-individual variability; elevated in ADHD |
| **Coefficient of Variation** | (SD / Mean) × 100 | Normalized variability; key ADHD marker |
| **Fastest RT** | min(valid RTs) | Best performance |
| **Slowest RT** | max(valid RTs) | Worst lapse |
| **Anticipatory Responses** | count(RT < 100ms) for simple; count(RT < 150ms) for choice | Premature responses |
| **Lapses** | count(RT > 1500ms) for simple; count(RT > 2000ms) for choice | Attention lapses |
| **Accuracy (choice only)** | correct responses / total non-catch trials | Percentage of correct-side responses |
| **Catch Trial False Alarms** | responses during catch trials | Impulsivity indicator |

**Outlier handling:**

```typescript
function classifyTrial(rt: number, isSimple: boolean): 'valid' | 'anticipatory' | 'lapse' {
  const minRT = isSimple ? 100 : 150;
  const maxRT = isSimple ? 1500 : 2000;
  if (rt < minRT) return 'anticipatory';
  if (rt > maxRT) return 'lapse';
  return 'valid';
}
```

Anticipatory and lapse trials are excluded from mean/median/SD calculations but counted and reported separately.

### UI/UX Design

**Simple RT — Instructions:**
```
╔══════════════════════════════════════╗
║                                      ║
║  Simple Reaction Time                ║
║                                      ║
║  A green circle will appear in the   ║
║  center of the screen.               ║
║                                      ║
║  Tap the screen (or press SPACE)     ║
║  as FAST as you can when you see     ║
║  the circle.                         ║
║                                      ║
║  Sometimes no circle will appear.    ║
║  Wait — don't tap if nothing shows.  ║
║                                      ║
║        [ Start ]                     ║
║                                      ║
╚══════════════════════════════════════╝
```

**Simple RT — Running (waiting for stimulus):**
```
╔══════════════════════════════════════╗
║  Simple RT        Trial 8 of 25     ║
║                                      ║
║                                      ║
║                                      ║
║               +                      ║
║          (fixation cross)            ║
║                                      ║
║                                      ║
║                                      ║
║                                      ║
║                                      ║
╚══════════════════════════════════════╝
```

**Simple RT — Stimulus visible:**
```
╔══════════════════════════════════════╗
║  Simple RT        Trial 8 of 25     ║
║                                      ║
║                                      ║
║                                      ║
║              ████                    ║
║             ██████                   ║
║              ████                    ║
║         (green circle)               ║
║                                      ║
║                                      ║
║                                      ║
╚══════════════════════════════════════╝
```

**Simple RT — After response:**
```
╔══════════════════════════════════════╗
║  Simple RT        Trial 8 of 25     ║
║                                      ║
║                                      ║
║                                      ║
║             247 ms                   ║
║                                      ║
║                                      ║
║                                      ║
╚══════════════════════════════════════╝
```

The RT value is shown briefly (500 ms) after each response, then the fixation cross reappears for the next ISI.

**Choice RT — Running:**
```
╔══════════════════════════════════════╗
║  Choice RT        Trial 12 of 40    ║
║                                      ║
║                                      ║
║                                      ║
║    ████                              ║
║   ██████            +                ║
║    ████                              ║
║   (left)                             ║
║                                      ║
║  ┌─────────────┬─────────────┐      ║
║  │    LEFT     │    RIGHT    │      ║
║  │   (← key)  │   (→ key)   │      ║
║  └─────────────┴─────────────┘      ║
╚══════════════════════════════════════╝
```

- For choice RT, the screen is visually divided into left and right halves.
- The stimulus (green circle) appears on one side.
- Two large tap targets at the bottom: LEFT and RIGHT.
- On desktop: left/right arrow keys.
- The fixation cross remains in the center during ISI so the user knows where to look.

**Results screen:**
```
╔══════════════════════════════════════╗
║                                      ║
║  Results: Simple Reaction Time       ║
║                                      ║
║  ┌────────────────────────────────┐  ║
║  │  Median RT      243 ms         │  ║
║  │  Mean RT        261 ms         │  ║
║  │  Variability    38 ms (SD)     │  ║
║  │  CV             14.6%          │  ║
║  │  Fastest        198 ms         │  ║
║  │  Slowest        412 ms         │  ║
║  │  Anticipatory   0              │  ║
║  │  Lapses         1              │  ║
║  └────────────────────────────────┘  ║
║                                      ║
║  vs. Previous: ▼ +12 ms median      ║
║                                      ║
║  [ Choice RT Next ]  [ Done ]       ║
║                                      ║
╚══════════════════════════════════════╝
```

### Session Flow

1. User selects Reaction Time from the cognitive tests menu.
2. Option to run Simple RT only, Choice RT only, or both sequentially.
3. **Simple RT:**
   a. Instructions screen.
   b. 3-second countdown (3… 2… 1…).
   c. 2 practice trials (feedback shown, not scored).
   d. 25 test trials + 3–5 catch trials (interleaved randomly):
      - Show fixation cross.
      - Wait random ISI (1000–4000 ms).
      - For regular trials: show green circle. Record onset time.
      - Listen for spacebar/tap. Record response time.
      - Show RT feedback (500 ms).
      - For catch trials: no stimulus appears. Wait 5000 ms. If user responds, record as false alarm.
   e. Results screen.
4. **Choice RT** (if selected):
   a. Instructions screen (explains left/right).
   b. 3-second countdown.
   c. 4 practice trials (2 left, 2 right, randomized).
   d. 40 test trials + 4–6 catch trials:
      - Show fixation cross.
      - Wait random ISI (1000–3500 ms).
      - For regular trials: show circle on left or right. Record onset time.
      - Listen for left/right response. Record response time and correctness.
      - For catch trials: no stimulus. Wait 5000 ms. Record false alarms.
   e. Results screen.
5. If both were run, show combined summary comparing simple vs choice RT.
6. Auto-save to database.

### Technical Implementation Notes

- **Critical timing path**: The stimulus onset → response detection path must be as short as possible. Capture the `pointerdown`/`keydown` event timestamp (from the event object's `timeStamp` property, which uses the same high-resolution clock as `performance.now()`). Do NOT use the timestamp from within the event handler — by the time the handler runs, several milliseconds may have passed. Use `event.timeStamp` for maximum accuracy.

```typescript
element.addEventListener('pointerdown', (event) => {
  const responseTime = event.timeStamp; // high-res, same clock as performance.now()
  const rt = responseTime - stimulusOnsetTime;
  // ...
});
```

- **Stimulus rendering**: Use `requestAnimationFrame` to ensure the stimulus appears on the next paint. Record the onset time from the rAF callback's timestamp parameter (it represents the time of the frame being painted).

```typescript
stimulusOnsetTime = 0;
requestAnimationFrame((frameTime) => {
  stimulusOnsetTime = frameTime;
  showStimulus();
});
```

- **ISI randomization**: Generate the full sequence of ISIs before the test starts (for reproducibility). Use `Math.random() * (max - min) + min`. Store the sequence in test state for logging.
- **Catch trial placement**: Pre-determine which trial indices are catch trials. Avoid placing catch trials in the first 3 or last 2 positions. Avoid consecutive catch trials.
- **Touch latency**: Touch events on mobile can have 1–3 ms additional latency compared to mouse events. This is acceptable for reaction time measurement (consistent within-subject) but should be noted in documentation.

### Validity Considerations

- **Too many anticipatory responses**: If > 20% of trials are anticipatory (RT < 100/150 ms), the session is invalid. The user may be tapping rhythmically.
- **Too many lapses**: If > 20% of trials are lapses (RT > 1500/2000 ms), the session may reflect disengagement rather than true processing speed.
- **Catch trial false alarm rate**: If > 50% of catch trials have false alarms, the user is responding without waiting for the stimulus.
- **Very low variability**: SD < 10 ms across all trials is suspiciously consistent and may indicate a non-human response pattern or auto-clicking.
- **Device consistency**: RT is affected by device hardware (screen refresh, input latency). Results should only be compared to the user's own baseline on the same device.

### Key References

- Luce, R.D. (1986). *Response Times: Their Role in Inferring Elementary Mental Organization*. Oxford University Press.
- Kofler, M.J., et al. (2013). Reaction time variability in ADHD: A meta-analytic review. *Clinical Psychology Review*, 33(6), 795–811.
- Jensen, A.R. (2006). *Clocking the Mind: Mental Chronometry and Individual Differences*. Elsevier.
- Plant, R.R. & Turner, G. (2009). Millisecond precision psychological research in a world of commodity computers. *Behavior Research Methods*, 41(3), 598–614.

---

## Testing Session Management

### Recommended Testing Frequency

| Frequency | Use Case | Notes |
|---|---|---|
| **Daily** | Reaction Time only | Quick (2–3 min), minimal practice effects, good for tracking medication response curves |
| **2–3× per week** | N-Back + Reaction Time | Enough data for trend detection without excessive practice effects |
| **Weekly** | Full battery (all 4 tests) | ~15–20 minutes total; sustainable long-term |
| **On-demand** | Any individual test | User tracks when they feel "off" vs. baseline days |

The app should suggest a default schedule (weekly full battery + daily RT) but not enforce it.

### Test Order

When running multiple tests in a session, use this fixed order to control for fatigue effects and ensure comparability across sessions:

1. **Reaction Time** (Simple, then Choice) — first, when alertness is highest; establishes motor baseline
2. **N-Back** — second, while attention is fresh; most demanding of sustained focus
3. **Digit Span** — third, moderate demand; brief rest between N-Back and TMT
4. **Trail Making Test** — last, motor-heavy; least affected by mental fatigue

Rationale: Research shows that placing attention-demanding tests later in a battery increases impairment scores in ADHD participants. By standardizing order, within-subject comparisons remain valid across sessions.

### Practice Effects

Practice effects are real and significant, especially for:
- **TMT**: Memorizing efficient search strategies. Mitigated by randomized circle layouts each session.
- **N-Back**: Learning the optimal attention strategy. Effects plateau after ~5 sessions.
- **Digit Span**: Developing chunking strategies. Modest effects; stabilize after ~3 sessions.
- **Reaction Time**: Minimal practice effects after 2–3 sessions.

**Handling in the app:**
1. **Baseline period**: The first 3 sessions are labeled as "Baseline" in the database. Trend analysis excludes or deweights baseline sessions.
2. **Practice flag**: Each session stores `sessionNumber` (incrementing counter per test type). Analysis can apply corrections for early sessions.
3. **Reliable Change Index**: When comparing to baseline, use the Reliable Change Index (RCI) formula to determine if a change is statistically meaningful vs. practice/noise:

```
RCI = (X₂ - X₁) / SEdiff
SEdiff = SD₁ × √(2) × √(1 - r_test-retest)
```

Where `r_test-retest` is the test-retest reliability coefficient (from published norms or computed from the user's own data after sufficient sessions).

---

## Data Model

### Dexie Schema Addition

```typescript
db.version(2).stores({
  // ... existing tables ...
  cognitiveTests: "id, testType, completedAt, [testType+completedAt]",
});
```

### TypeScript Types

```typescript
type CognitiveTestType = 'n-back' | 'tmt' | 'digit-span' | 'reaction-time-simple' | 'reaction-time-choice';

interface CognitiveTestSession {
  id: string;                    // UUID
  testType: CognitiveTestType;
  completedAt: number;           // Unix ms
  createdAt: number;             // Unix ms
  sessionNumber: number;         // Nth time this test type has been taken
  duration: number;              // Total session duration in ms
  isValid: boolean;              // Whether session passes validity checks
  invalidReasons: string[];      // Why session was flagged invalid
  tabHiddenCount: number;        // Number of times tab lost focus
  deviceInfo: DeviceInfo;        // Screen size, touch/mouse, user agent
  results: CognitiveTestResult;  // Discriminated union by testType
}

interface DeviceInfo {
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  inputType: 'touch' | 'mouse' | 'keyboard';
  userAgent: string;
}

// ---- N-Back ----

interface NBackResult {
  type: 'n-back';
  nLevel: number;                // 1, 2, or 3
  trials: NBackTrial[];
  totalScorable: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  hitRate: number;
  falseAlarmRate: number;
  accuracy: number;
  dPrime: number;
  responseBias: number;          // criterion c
  meanHitRT: number;             // ms, hits only
  medianHitRT: number;
}

interface NBackTrial {
  index: number;
  stimulus: string;
  isTarget: boolean;
  isScorable: boolean;           // false for first N trials
  responded: boolean;
  responseTime: number | null;   // ms from stimulus onset
  outcome: 'hit' | 'miss' | 'false-alarm' | 'correct-rejection' | 'non-scorable';
}

// ---- Trail Making Test ----

interface TMTResult {
  type: 'tmt';
  partA: TMTPartResult;
  partB: TMTPartResult;
  baRatio: number;               // partB.time / partA.time
  baDifference: number;          // partB.time - partA.time (seconds)
}

interface TMTPartResult {
  part: 'A' | 'B';
  completionTime: number;        // seconds, 2 decimal places
  errors: number;
  timedOut: boolean;
  circlesCompleted: number;      // out of 25
  segmentTimes: number[];        // time between each consecutive correct tap (ms)
  circlePositions: { x: number; y: number; label: string }[];  // layout used
}

// ---- Digit Span ----

interface DigitSpanResult {
  type: 'digit-span';
  forward: DigitSpanModeResult;
  backward: DigitSpanModeResult;
  combinedTotal: number;
}

interface DigitSpanModeResult {
  mode: 'forward' | 'backward';
  longestSpan: number;           // max span with at least 1 correct
  totalCorrect: number;          // total correct trials
  trials: DigitSpanTrial[];
}

interface DigitSpanTrial {
  spanLength: number;
  trialNumber: 1 | 2;
  sequence: number[];            // presented sequence
  userInput: number[];           // what the user entered
  correct: boolean;
  inputTime: number;             // ms from end of presentation to submit
}

// ---- Reaction Time ----

interface ReactionTimeSimpleResult {
  type: 'reaction-time-simple';
  trials: RTTrial[];
  validTrials: number;
  meanRT: number;                // ms
  medianRT: number;              // ms
  sdRT: number;                  // ms
  coefficientOfVariation: number; // percentage
  fastestRT: number;             // ms
  slowestRT: number;             // ms
  anticipatoryCount: number;
  lapseCount: number;
  catchTrialFalseAlarms: number;
  catchTrialTotal: number;
}

interface ReactionTimeChoiceResult {
  type: 'reaction-time-choice';
  trials: RTChoiceTrial[];
  validTrials: number;
  accuracy: number;              // percentage correct on non-catch trials
  meanRT: number;
  medianRT: number;
  sdRT: number;
  coefficientOfVariation: number;
  fastestRT: number;
  slowestRT: number;
  anticipatoryCount: number;
  lapseCount: number;
  catchTrialFalseAlarms: number;
  catchTrialTotal: number;
  meanCorrectRT: number;         // RT for correct responses only
  meanErrorRT: number;           // RT for incorrect responses
}

interface RTTrial {
  index: number;
  isCatchTrial: boolean;
  isiDuration: number;           // ms, actual ISI for this trial
  stimulusOnset: number;         // performance.now() timestamp
  responseTime: number | null;   // ms from stimulus onset (null if no response)
  classification: 'valid' | 'anticipatory' | 'lapse' | 'catch-correct' | 'catch-false-alarm';
}

interface RTChoiceTrial extends RTTrial {
  stimulusSide: 'left' | 'right';
  responseSide: 'left' | 'right' | null;
  correct: boolean | null;       // null if no response or catch trial
}

type CognitiveTestResult =
  | NBackResult
  | TMTResult
  | DigitSpanResult
  | ReactionTimeSimpleResult
  | ReactionTimeChoiceResult;
```

---

## Engagement Without Compromising Validity

Research shows that gamification can improve engagement without degrading psychometric validity, but the approach must be careful. The following techniques are safe to use:

### Safe Engagement Techniques

| Technique | Implementation | Why It's Safe |
|---|---|---|
| **Per-trial RT feedback** (RT test only) | Show milliseconds after each response | Doesn't change the task; standard in research |
| **Session streak counter** | "Day 5 of your streak" on test menu | Motivates consistency; no task modification |
| **Personal best highlights** | "New fastest RT!" or "Best d' ever!" | Post-session; doesn't affect task behavior |
| **Progress visualization** | Sparkline chart of last 10 sessions | Post-session review; motivates tracking |
| **Subtle animations** | Smooth transitions between trials/phases | Feels polished without distraction |
| **Completion percentage** | Progress bar during test | Reduces anxiety about "how much is left" |
| **Session summary comparison** | "Your median RT improved 15 ms from last week" | Post-session; encourages continued testing |

### Techniques to AVOID

| Technique | Why It Harms Validity |
|---|---|
| **Points/scores during the test** | Creates speed-accuracy tradeoff pressure; changes strategy |
| **Sound effects on correct/incorrect** | Auditory distraction; changes arousal level |
| **Leaderboards** | Social comparison pressure changes motivation/strategy |
| **Time bonus multipliers** | Encourages speed over accuracy; distorts RT distribution |
| **Animated distractors** | Changes the perceptual environment; confounds results |
| **Leveling up mid-session** | Alters difficulty in non-standardized ways |

### Visual Design Principles for Tests

- Tests use a **stripped-down UI** during execution: minimal chrome, no navigation, no notifications. The test screen is a focused, distraction-free environment.
- **Dark background** with high-contrast stimuli. Consistent with the app's dark theme and reduces eye strain.
- **Large, clear stimuli**. Letters in N-Back: 72px+. Circles in TMT: 48px. Digits in Digit Span: 80px+. RT circle: 80px.
- **Accent color** used for positive feedback and interactive elements. Danger color for errors. No other decorative colors during testing.

---

## Feedback and Longitudinal Tracking

### Post-Session Feedback

After each test session, display:

1. **Key metrics** for this session (specific to the test type).
2. **Comparison to last session** (arrow up/down with delta).
3. **Comparison to personal average** (over last 10 sessions).
4. **Trend direction**: "Improving", "Stable", or "Declining" based on linear regression over last 10+ sessions.

### Trends Page Integration

The existing Trends page (from TASKS.md Task 14) should be extended to include cognitive test data:

- **Metric type selector** gains new options: "N-Back", "Digit Span", "TMT", "Reaction Time".
- **N-Back trend chart**: d-prime over time (primary), accuracy over time (secondary).
- **TMT trend chart**: Part A time, Part B time, and B/A ratio over time.
- **Digit Span trend chart**: Forward span and backward span over time.
- **Reaction Time trend chart**: Median RT over time (primary), CV over time (secondary).

### Medication Correlation (Future)

Because cognitive test results share the same timestamp-indexed database as medication entries, future analysis can correlate:
- RT variability (CV) vs. medication timing
- d-prime changes across the day relative to medication doses
- TMT B/A ratio on medication days vs. off days

This is enabled by the shared `occurredAt`/`completedAt` timestamp model — no additional schema work needed.

---

## References

### General

- Kofler, M.J., et al. (2019). Working memory and organizational skills problems in ADHD. *Journal of Child Psychology and Psychiatry*, 60(10), 1090–1098.
- Pievsky, M.A. & McGrath, R.E. (2018). The neurocognitive profile of attention-deficit/hyperactivity disorder: A review of meta-analyses. *Archives of Clinical Neuropsychology*, 33(2), 143–157.
- Lumsden, J., et al. (2016). Gamification of cognitive assessment and cognitive training: A systematic review of applications and efficacy. *JMIR Serious Games*, 4(2), e11.
- Plant, R.R. & Turner, G. (2009). Millisecond precision psychological research in a world of commodity computers. *Behavior Research Methods*, 41(3), 598–614.

### N-Back

- Kirchner, W.K. (1958). Age differences in short-term retention of rapidly changing information. *Journal of Experimental Psychology*, 55(4), 352–358.
- Jaeggi, S.M., et al. (2010). The relationship between n-back performance and matrix reasoning. *Intelligence*, 38(6), 625–635.
- Kane, M.J., et al. (2007). Working memory, attention control, and the N-back task. *Journal of Experimental Psychology: Learning, Memory, and Cognition*, 33(3), 615–622.
- Haatveit, B.C., et al. (2010). The validity of d-prime as a working memory index. *Neuropsychology*, 24(1), 101–107.

### Trail Making Test

- Reitan, R.M. (1958). Validity of the Trail Making Test as an indicator of organic brain damage. *Perceptual and Motor Skills*, 8, 271–276.
- Bowie, C.R. & Harvey, P.D. (2006). Administration and interpretation of the Trail Making Test. *Nature Protocols*, 1(5), 2277–2281.
- Fellows, R.P., et al. (2017). Multicomponent analysis of a digital Trail Making Test. *Clinical Neuropsychologist*, 31(1), 154–167.

### Digit Span

- Wechsler, D. (2008). *WAIS-IV Administration and Scoring Manual*. Pearson.
- Woods, D.L., et al. (2011). Improving digit span assessment of short-term verbal memory. *Journal of Clinical and Experimental Neuropsychology*, 33(1), 101–111.
- Reynolds, C.R. (1997). Forward and backward memory span should not be combined for clinical analysis. *Archives of Clinical Neuropsychology*, 12(1), 29–40.

### Reaction Time

- Luce, R.D. (1986). *Response Times*. Oxford University Press.
- Kofler, M.J., et al. (2013). Reaction time variability in ADHD: A meta-analytic review. *Clinical Psychology Review*, 33(6), 795–811.
- Jensen, A.R. (2006). *Clocking the Mind*. Elsevier.
