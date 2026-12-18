# Which cognitive tests are worth running

A review of the tests Titrate ships, and what to add, against what the app is
actually for: detecting whether *this* person's dose is working, day to day.

This supersedes the test parameters in `COGNITIVE_TESTS.md` where the two
disagree. That document remains the implementation reference for test mechanics.

---

## The mistake the original four tests make

Three different questions get conflated in the ADHD literature, and the app's
original test battery answered the wrong one.

| Question | What it needs | Who asks it |
|---|---|---|
| Does this person have ADHD? | Separates groups on a single occasion | Clinicians, diagnosis |
| Does stimulant medication change performance? | Moves within a person after a dose | Trialists |
| Is *my* dose working *today*? | Moves within **one** person, reliably, against their own baseline | **This app** |

A test can be excellent at the first and useless at the third. Digit span is the
clearest case: it separates ADHD and control groups well, and barely moves when
the same person takes a stimulant. It earns its place in a diagnostic battery
and does nothing for titration.

**Design nothing in this app around diagnosis.** It is not a diagnostic tool,
and the tests that work for diagnosis are mostly the wrong ones here.

---

## Verdict on the current tests

| Test | Verdict | Why |
|---|---|---|
| **Simple reaction time** | **Keep — promote to daily** | The most dose-sensitive measure available in a browser, and the cheapest to run. Needed re-speccing (below). |
| **Choice reaction time** | Keep — weekly | Adds a decision stage. Useful, but mostly duplicates simple RT. |
| **N-back** | **Fix, then weekly** | Genuinely dose-sensitive, but the implementation was broken and the trial count made the score meaningless. |
| **Digit span** | Demote — occasional at most | Large practice effect, close to zero drug sensitivity. Keep it for span-capacity curiosity, not titration. |
| **Trail making** | Demote — monthly | On a phone, Part B largely measures thumb dexterity. Part A is a reasonable slow-moving check. |

---

## What was wrong, and what changed

### 1. Reaction time was not measuring what it claimed

This was the single highest-leverage fix in the whole review — not a new test,
but correcting the one already there.

The task was already structurally a **PVT-B** (the 3-minute Psychomotor
Vigilance Task): the 1–4 second random interval matched the published
parameters exactly. Three things were wrong:

| Was | Now | Why it matters |
|---|---|---|
| "Lapse" threshold 1500 ms | **355 ms**, with 1500 ms kept as the trial timeout | 1500 ms is a timeout, not a lapse. At that threshold almost nothing counts as a lapse, so the most dose-sensitive number in the task read zero every session. |
| Fixed 25 trials | **Fixed 180-second clock** | Time on task is what produces the vigilance decrement. A fixed trial count ends sooner on a good day, which flatters the result. |
| Median RT as headline | **Mean of 1/RT**, plus lapses | Median ignores the tail, and the tail is where the drug effect lives. Averaging speed rather than time stops a few very slow trials from dominating. |

Also now recorded: slowest-10% speed, false starts, and a performance score of
`100 × (1 − (lapses + false starts) ÷ stimuli)`.

Implementation details that affect timing accuracy: responses are taken from
`pointerdown` (not `click`), stimulus onset is read from the animation frame the
stimulus is actually painted on, and responses under 100 ms are recorded as
anticipations rather than fast reactions.

### 2. The n-back was effectively unscoreable

Two independent defects:

- **The response window was 500 ms** — only while the letter was on screen. A
  2-back match takes most people 600–900 ms to recognise, so nearly every
  genuine match was recorded as a miss. The window now covers the whole trial,
  letter plus the blank that follows.
- **20 scorable trials with 6 targets.** d′ is a ratio of hit rate to
  false-alarm rate; with six targets, one missed match swings it wildly. Now
  **60 scorable trials with 20 targets**, and d′ uses the log-linear correction
  so a perfect or empty session still produces a finite number.

Sequence generation also avoids repeats at n−1 and n+1 positions, so a
near-miss cannot be mistaken for a match.

### 3. Trail making showed debug output

The results screen displayed "Layout crossings" — an internal quality metric of
the layout sampler, not a result — and dumped all 24 inter-target segment times
in milliseconds. Both removed. The segment times are still saved on the entry.

---

## What to add, in priority order

### 1. Stop-Signal Task (SSRT) — the main gap

Response inhibition is the function stimulants act on most directly, and no
current test measures it. Roughly 25% stop trials, stop-signal delay tracked by
a staircase from 250 ms in 50 ms steps, SSRT estimated by the integration
method.

### 2. A vocabulary control test

A test that medication should **not** change, to tell "the dose is wrong" apart
from "I am having a bad day". Multiple-choice vocabulary: ~20 items drawn from a
large bank, accuracy only, untimed.

It must be untimed and knowledge-based. **Finger tapping is not a valid control**
— it is drug-affected, which defeats the purpose.

### 3. Nothing for hunger

Fasting's measured effect on working memory is negligible (SMD ≈ 0.02). A
cognitive test will not detect appetite suppression. Log it directly instead:
time of first meal, calories, a 0–100 hunger rating, and weekly weight — all of
which the app already stores except the rating.

---

## Side effects: what is measurable

| Effect | Measurable how |
|---|---|
| Cardiovascular | Resting heart rate and blood pressure — **already in the app** |
| Appetite | Self-report rating, first-meal time, calories, weight |
| Sleep | Self-report; onset latency and duration |
| Jitteriness, irritability, mood | Self-report only |

Only the cardiovascular one has an objective measure. Everything else needs a
short daily check-in, which is the honest answer rather than inventing a test
for it.

---

## What matters more than which test you pick

**Anchor every session to a fixed time since dose.** A reaction-time result 90
minutes after a dose and one 6 hours after are measuring different things. This
single discipline affects the data more than the choice of test, which is why
every saved session now records `minutesSinceDose`.

**Do not compare across devices.** Browser timing accuracy varies enough between
platforms to manufacture a dose effect that is really a change of hardware —
measured accuracy on macOS Chrome is around 59%, and it overestimates reaction
time. Every session now records the device and browser so same-device
comparisons can be enforced later.

**Expect practice effects.** Scores improve for the first several sessions on
any of these tasks regardless of medication. Digit span is the worst offender
(d ≈ 0.55). Treat the first five sessions of any test as baseline, not signal.

---

## Licensing — before adding any instrument

| Instrument | Status |
|---|---|
| ASRS v1.1 six-item screener | Free with attribution. Baseline use only. |
| PROMIS short forms | Free, but may not be modified. |
| Karolinska Sleepiness Scale | **Do not ship verbatim.** |
| Oxford Depression Questionnaire | **Do not ship.** |
| Conners CPT-3, CANTAB, QbTest | Commercial. **Do not ship.** |

---

## Recommended cadence

| Cadence | Test | Time |
|---|---|---|
| Daily | Reaction time (PVT-B) | 3 min |
| Weekly | N-back, choice RT | ~5 min |
| Monthly | Trail making, digit span | ~5 min |

The daily check is deliberately one test. A battery that takes fifteen minutes
gets skipped, and a skipped test measures nothing.
