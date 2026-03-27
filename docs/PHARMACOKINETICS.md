# Titrate — Pharmacokinetic Modelling

## Table of Contents

1. [Overview](#overview)
2. [Data Model](#data-model)
3. [Core Formulae](#core-formulae)
4. [Drug Library](#drug-library)
   - [Methylphenidate Formulations](#methylphenidate-formulations)
   - [Amphetamine Formulations](#amphetamine-formulations)
   - [Non-Stimulant Medications](#non-stimulant-medications)
5. [Implementation Notes](#implementation-notes)
6. [References](#references)

---

## Overview

Titrate models the predicted plasma concentration of ADHD medications over time using a multi-phase one-compartment pharmacokinetic model. Each drug in the library is defined by its absorption phase(s) and elimination half-life. The model:

- Supports immediate-release, biphasic XR, OROS, and prodrug release mechanisms
- Handles food effects on absorption lag and rate
- Stacks multiple doses (within a 5 × t_half window) for realistic multi-dose profiles
- Produces both absolute and normalised (0–1) concentration curves

The drug library ships pre-populated with common ADHD medications. Users can add custom drugs with their own phase parameters.

---

## Data Model

### Drug

```typescript
interface Drug {
  id: string;                    // unique identifier, e.g. "medikinet_xl"
  name: string;                  // display name, e.g. "Medikinet XL"
  molecule: Molecule;
  releaseType: ReleaseType;
  isCustom: boolean;             // false for library drugs, true for user-added

  tHalfHr: number;              // elimination half-life in hours
                                 // → k_el = ln(2) / tHalfHr

  phases: Phase[];               // absorption phases — fractions must sum to 1.0

  foodEffect: {
    tLagShiftHr: number;         // hours added to each phase t_lag when taken with food
    kAMultiplier: number;        // multiplied into each phase k_a when taken with food
  };

  availableDoses: number[];      // commercially available strengths in mg
  notes: string;                 // provenance notes and citations
}

type Molecule =
  | "methylphenidate"
  | "dexmethylphenidate"
  | "d_amphetamine"
  | "mixed_amphetamine_salts"
  | "lisdexamfetamine"
  | "atomoxetine"
  | "guanfacine"
  | "viloxazine"
  | "other";

type ReleaseType =
  | "ir"              // immediate release
  | "xr_biphasic"     // IR + DR bead combinations (Ritalin LA, Medikinet XL, etc.)
  | "xr_oros"         // osmotic-release oral system (Concerta)
  | "xr_prodrug"      // prodrug conversion is rate-limiting (lisdexamfetamine)
  | "xr_custom";      // other XR mechanisms (matrix tablets, etc.)
```

### Phase

```typescript
interface Phase {
  fraction: number;      // proportion of dose in this phase (0–1), all phases sum to 1.0
  tLagHr: number;        // hours post-ingestion before absorption begins
  kA: number;            // absorption rate constant (hr⁻¹)
}
```

**Deriving k_a from clinical data:**

If the user provides `onsetHr` instead of `kA`:

```
k_a ≈ 3 / onsetHr
```

If the user provides `tPeakHr` instead, solve numerically from:

```
t_peak = ln(k_a / k_el) / (k_a − k_el)
```

where `k_el = ln(2) / tHalfHr`. This requires a numerical root-finder (Newton-Raphson or bisection on the rearranged equation).

---

## Core Formulae

### Elimination rate constant

```
k_el = ln(2) / t_half_hr
```

### Concentration from a single phase at time t

For a dose taken at `dose_time` with a given phase:

```
dt = t − dose_time − t_lag_hr

if dt ≤ 0:
  C = 0
else:
  C = fraction × (e^(−k_el × dt) − e^(−k_a × dt))
```

This is the Bateman equation for a one-compartment model with first-order absorption and elimination.

### Total concentration across all active doses

```
C_total(t) = Σ over all doses in last (5 × t_half) hours:
               dose_mg × Σ over phases: C_phase(t, phase, dose)
```

The 5 × t_half window is an optimisation — doses older than this contribute < 3% of peak and can be safely ignored.

### Normalised concentration

```
C_normalised(t) = C_total(t) / reference_peak
```

The `reference_peak` is computed once when a dose is logged: sweep `C_total` over the next 24 hours at 1-minute resolution to find the maximum. This gives a stable 0–1 curve for UI display regardless of absolute dose.

### Applying food effects

When a dose is flagged as "taken with food":

```
effective_t_lag = phase.tLagHr + drug.foodEffect.tLagShiftHr
effective_k_a  = phase.kA × drug.foodEffect.kAMultiplier
```

These adjusted values are used in the Bateman equation instead of the base values.

### Multi-dose stacking

For users taking multiple doses per day (e.g. IR methylphenidate morning + afternoon), the model sums contributions from all recent doses. The lookback window is `5 × t_half_hr` hours — any dose older than this has decayed below 3% of its peak and is excluded for performance.

---

## Drug Library

All parameters below are derived from published pharmacokinetic studies, FDA prescribing information, EMA/MHRA SmPCs, and population PK modelling papers. Citations are noted per drug.

### Shared Constants

| Molecule | Typical t_half (hr) | k_el (hr⁻¹) | Notes |
|---|---|---|---|
| Methylphenidate (racemic) | 3.5 | 0.198 | FDA/MHRA labels; Yang et al. 2016 |
| d-Amphetamine | 10.0–12.0 | 0.058–0.069 | pH-dependent renal excretion |
| l-Amphetamine | 13.0 | 0.053 | Longer-acting isomer |
| Mixed amphetamine salts | 10.0 (d-) / 13.0 (l-) | 0.069 / 0.053 | 75% d- / 25% l- by base |
| Lisdexamfetamine → d-amph | 10.4 | 0.067 | Ermer et al. 2008 |
| Atomoxetine (EM) | 5.2 | 0.133 | CYP2D6 extensive metabolisers |
| Atomoxetine (PM) | 21.6 | 0.032 | CYP2D6 poor metabolisers (~7% Caucasian) |
| Guanfacine | 17.0–18.0 | 0.039–0.041 | Tenex/Intuniv FDA labels |
| Viloxazine | 7.0 | 0.099 | Qelbree FDA label |

---

### Methylphenidate Formulations

#### Ritalin IR

| Field | Value |
|---|---|
| `id` | `ritalin_ir` |
| `name` | Ritalin |
| `molecule` | `methylphenidate` |
| `releaseType` | `ir` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 5, 10, 20 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate) | 1.0 | 0.25 | 1.1 |

**Food effect:** `tLagShiftHr`: 1.0, `kAMultiplier`: 0.85

**Notes:** Standard IR methylphenidate. Tmax ~1.9 hr fasted. k_a=1.1 derived from Tmax using the equation t_peak = ln(k_a/k_el)/(k_a−k_el) with k_el=0.198. FDA label NDA 010187; Shader et al. 1999.

---

#### Ritalin LA

| Field | Value |
|---|---|
| `id` | `ritalin_la` |
| `name` | Ritalin LA |
| `molecule` | `methylphenidate` |
| `releaseType` | `xr_biphasic` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 10, 20, 30, 40, 60 mg |

**Phases (SODAS 50/50 bead technology):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (IR beads) | 0.50 | 0.0 | 1.1 |
| 2 (DR beads) | 0.50 | 3.5 | 1.1 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0 (no clinically significant food effect)

**Notes:** SODAS (Spheroidal Oral Drug Absorption System) — 50% IR beads dissolve immediately, 50% enteric-coated DR beads dissolve ~3.5 hr later. Designed as "two doses in one capsule." Produces a bimodal plasma profile with peaks at ~1.5 hr and ~5.5 hr. FDA label NDA 021284; Modi et al. 2000.

---

#### Concerta

| Field | Value |
|---|---|
| `id` | `concerta` |
| `name` | Concerta |
| `molecule` | `methylphenidate` |
| `releaseType` | `xr_oros` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 18, 27, 36, 54 mg |

**Phases (OROS push-pull osmotic system):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate overcoat) | 0.22 | 0.0 | 3.0 |
| 2 (early OROS release) | 0.28 | 1.0 | 0.5 |
| 3 (late OROS release) | 0.50 | 3.5 | 0.4 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0 (no clinically significant food effect)

**Notes:** OROS (Osmotic-controlled Release Oral delivery System). The outer overcoat provides immediate methylphenidate (~22% of dose). The remaining ~78% is delivered via osmotic pressure through a laser-drilled orifice at an ascending rate over 6–7 hours. The 3-phase model approximates the ascending zero-order release profile that is unique to OROS. The low k_a values for phases 2 and 3 (0.5, 0.4 hr⁻¹) approximate what is actually closer to zero-order release kinetics. This produces the characteristic ascending plasma concentration profile with Tmax ~6–8 hr. FDA label NDA 021121; Swanson et al. 2003; Modi et al. 2000; Yang et al. 2016 (PMC5056674).

---

#### Delmosart

| Field | Value |
|---|---|
| `id` | `delmosart` |
| `name` | Delmosart |
| `molecule` | `methylphenidate` |
| `releaseType` | `xr_oros` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 18, 27, 36, 54 mg |

**Phases (bioequivalent to Concerta):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate overcoat) | 0.22 | 0.0 | 3.0 |
| 2 (early OROS release) | 0.28 | 1.0 | 0.5 |
| 3 (late OROS release) | 0.50 | 3.5 | 0.4 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0

**Notes:** Delmosart is a branded generic of Concerta using the same OROS technology. Demonstrated bioequivalence in regulatory studies: Cmax 3.7 ± 1.0 ng/mL, Tmax 6.8 hr, t½ 3.5 ± 0.4 hr (18 mg). Same PK parameters apply. MHRA SmPC.

---

#### Equasym XL

| Field | Value |
|---|---|
| `id` | `equasym_xl` |
| `name` | Equasym XL |
| `molecule` | `methylphenidate` |
| `releaseType` | `xr_biphasic` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 10, 20, 30 mg |

**Phases (Diffucaps 30/70 bead technology):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (IR beads) | 0.30 | 0.0 | 1.1 |
| 2 (DR beads) | 0.70 | 2.5 | 1.1 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0 (minimal — recommended to take before breakfast)

**Notes:** Diffucaps technology — 30% IR beads for rapid onset, 70% delayed-release beads coated for pH-dependent dissolution. The 30/70 split (vs 50/50 in Ritalin LA) gives a more front-loaded second release with greater drug available in the delayed component. First peak ~1.5 hr, second peak ~4.5 hr. EMA assessment report; Gonzalez et al. 2002.

---

#### Medikinet XL

| Field | Value |
|---|---|
| `id` | `medikinet_xl` |
| `name` | Medikinet XL |
| `molecule` | `methylphenidate` |
| `releaseType` | `xr_biphasic` |
| `tHalfHr` | 3.5 |
| `availableDoses` | 5, 10, 20, 30, 40, 50, 60 mg |

**Phases (50/50 IR/enteric-coated pellets):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (IR pellets) | 0.50 | 0.25 | 1.0 |
| 2 (enteric DR pellets) | 0.50 | 3.0 | 1.0 |

**Food effect:** `tLagShiftHr`: 0.5, `kAMultiplier`: 0.7

**Notes:** **Medikinet XL must be taken with food.** The enteric-coated pellets require gastric acid + food-stimulated motility for proper dissolution. The above phase parameters describe the fed-state profile (which is the intended pharmacokinetic profile). Without food, the second phase release is erratic and may not produce the expected biphasic profile. First peak ~2.0 hr, second peak ~5.0 hr. The k_a is slightly lower than Ritalin (1.0 vs 1.1) reflecting the different pellet coating. MHRA SmPC; Wigal et al. 2009 (k_a estimated from Tmax=2.1 hr).

---

### Amphetamine Formulations

#### Elvanse / Vyvanse (Lisdexamfetamine)

| Field | Value |
|---|---|
| `id` | `elvanse` |
| `name` | Elvanse |
| `molecule` | `lisdexamfetamine` |
| `releaseType` | `xr_prodrug` |
| `tHalfHr` | 10.4 |
| `availableDoses` | 20, 30, 40, 50, 60, 70 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (prodrug conversion) | 1.0 | 0.5 | 0.78 |

**Food effect:** `tLagShiftHr`: 1.0, `kAMultiplier`: 1.0

**Notes:** Lisdexamfetamine is a prodrug — the lysine-conjugated d-amphetamine is absorbed rapidly from the GI tract (Tmax of prodrug ~1 hr) but enzymatic cleavage by red blood cell aminopeptidases is rate-limiting, producing a gradual release of d-amphetamine. The k_a of 0.78 hr⁻¹ represents the combined absorption + conversion rate, not simple GI absorption. Because the rate-limiting step is enzymatic (not GI dissolution), food affects only the lag (delays gastric emptying by ~1 hr) without changing the conversion rate (k_a multiplier = 1.0). Tmax of d-amphetamine ~3.5–4.5 hr. Known as Vyvanse in the US. FDA NDA 021977; Ermer et al. 2008 (t½ = 10.39 hr); Dolder et al. 2017 (PMC5594082, k_a = 0.78); Elvanse MHRA SmPC.

---

#### Vyvanse (US branding)

| Field | Value |
|---|---|
| `id` | `vyvanse` |
| `name` | Vyvanse |
| `molecule` | `lisdexamfetamine` |
| `releaseType` | `xr_prodrug` |
| `tHalfHr` | 10.4 |
| `availableDoses` | 10, 20, 30, 40, 50, 60, 70 mg |

Identical pharmacokinetics to Elvanse. Same phases, food effect, and formulation. Separate entry for US users who know it by this name. US availability includes 10 mg capsules and chewable tablets. FDA NDA 021977.

---

#### Dexamfetamine IR (Amfexa / Dexedrine)

| Field | Value |
|---|---|
| `id` | `dexamfetamine_ir` |
| `name` | Dexamfetamine |
| `molecule` | `d_amphetamine` |
| `releaseType` | `ir` |
| `tHalfHr` | 12.0 |
| `availableDoses` | 5, 10, 20 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate) | 1.0 | 0.25 | 1.3 |

**Food effect:** `tLagShiftHr`: 1.0, `kAMultiplier`: 0.85

**Notes:** Pure d-amphetamine sulfate. Amfexa (UK) is available as 5, 10, 20 mg tablets. Dexedrine (US, now generic-only) was 5 and 10 mg. Half-life is pH-dependent: acidic urine accelerates excretion (~7 hr), alkaline urine prolongs it (~20 hr); 12 hr is the typical mixed-diet value. Tmax ~2–3 hr. FDA NDA 017078 (Dexedrine); Amfexa MHRA SmPC; Dolder et al. 2017 (PMC5594082).

---

#### Adderall IR

| Field | Value |
|---|---|
| `id` | `adderall_ir` |
| `name` | Adderall |
| `molecule` | `mixed_amphetamine_salts` |
| `releaseType` | `ir` |
| `tHalfHr` | 10.0 |
| `availableDoses` | 5, 7.5, 10, 12.5, 15, 20, 30 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate) | 1.0 | 0.25 | 1.3 |

**Food effect:** `tLagShiftHr`: 1.0, `kAMultiplier`: 0.85

**Notes:** Mixed amphetamine salts: 75% d-amphetamine / 25% l-amphetamine by base weight. Contains four salt forms: amphetamine aspartate monohydrate, amphetamine sulfate, dextroamphetamine saccharate, dextroamphetamine sulfate. The model uses the d-amphetamine half-life (10 hr) as the primary elimination parameter since d-amphetamine is the dominant pharmacologically active isomer. l-Amphetamine half-life is ~13 hr. Tmax ~3 hr. FDA NDA 011522; Adderall XR FDA label NDA 021303 §12.3; Dolder et al. 2017 (k_a = 1.3).

---

#### Adderall XR

| Field | Value |
|---|---|
| `id` | `adderall_xr` |
| `name` | Adderall XR |
| `molecule` | `mixed_amphetamine_salts` |
| `releaseType` | `xr_biphasic` |
| `tHalfHr` | 10.0 |
| `availableDoses` | 5, 10, 15, 20, 25, 30 mg |

**Phases (50/50 IR/DR bead technology):**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (IR beads) | 0.50 | 0.25 | 1.3 |
| 2 (DR beads) | 0.50 | 4.0 | 1.3 |

**Food effect:** `tLagShiftHr`: 1.5, `kAMultiplier`: 0.9

**Notes:** 50/50 split of IR pellets and enteric-coated DR pellets. The DR pellets dissolve at intestinal pH, producing a second absorption pulse ~4 hr after the first. A single 20 mg XR capsule is bioequivalent to two 10 mg IR doses given 4 hours apart. The overall Tmax (~7 hr) reflects the second peak. Same salt composition as Adderall IR. FDA NDA 021303 (2025 revision); Tulloch et al. 2002 (Pharmacotherapy).

---

### Non-Stimulant Medications

#### Atomoxetine (Strattera)

| Field | Value |
|---|---|
| `id` | `atomoxetine` |
| `name` | Strattera |
| `molecule` | `atomoxetine` |
| `releaseType` | `ir` |
| `tHalfHr` | 5.2 |
| `availableDoses` | 10, 18, 25, 40, 60, 80, 100 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate) | 1.0 | 0.0 | 1.5 |

**Food effect:** `tLagShiftHr`: 3.0, `kAMultiplier`: 0.63

**Notes:** Selective norepinephrine reuptake inhibitor (NOT a stimulant). The t_half of 5.2 hr applies to CYP2D6 extensive metabolisers (~93% of Caucasians). CYP2D6 poor metabolisers (~7% of Caucasians, ~2% of African Americans) have t_half ~21–24 hr, ~10× higher AUC, and ~5× higher Cmax — the app should allow users to set a PM profile that uses t_half=21.6 hr instead. Bioavailability: ~63% (EM), ~94% (PM). Food effect: high-fat meal reduces Cmax by ~37% and delays Tmax by ~3 hr but AUC is unchanged. Tmax ~1–1.5 hr fasted. FDA NDA 21-411 (Eli Lilly); Yu et al. 2016, J Child Adolesc Psychopharmacol 26(4):314–326 (PMC4876529).

---

#### Guanfacine XR (Intuniv)

| Field | Value |
|---|---|
| `id` | `guanfacine_xr` |
| `name` | Intuniv |
| `molecule` | `guanfacine` |
| `releaseType` | `xr_custom` |
| `tHalfHr` | 18.0 |
| `availableDoses` | 1, 2, 3, 4 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (matrix release) | 1.0 | 0.0 | 0.6 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0

**Notes:** Alpha-2A adrenergic agonist (NOT a stimulant). Extended-release matrix tablet. Tmax ~5 hr (children/adolescents), ~6 hr (adults, range 4–8 hr). **Critical food interaction:** A high-fat meal increases Cmax by ~75% and AUC by ~40%. The FDA label states "do not administer with high-fat meals." However, rather than modelling this as a k_a change (which would alter the curve shape incorrectly), the food effect for guanfacine is better handled as a bioavailability modifier — the app should flag this interaction as a warning when the user logs a dose with food, rather than adjusting PK parameters. Compared to IR guanfacine: 60% lower Cmax, 43% lower AUC, Tmax delayed by ~3 hr. Metabolised by CYP3A4. Intuniv FDA PI (Takeda); Tenex FDA label NDA 019032.

---

#### Guanfacine IR (Tenex)

| Field | Value |
|---|---|
| `id` | `guanfacine_ir` |
| `name` | Tenex |
| `molecule` | `guanfacine` |
| `releaseType` | `ir` |
| `tHalfHr` | 17.0 |
| `availableDoses` | 1, 2 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (immediate) | 1.0 | 0.0 | 1.15 |

**Food effect:** `tLagShiftHr`: 0.0, `kAMultiplier`: 1.0 (no significant food effect restriction in label)

**Notes:** Alpha-2A adrenergic agonist. IR tablet. Tmax ~2.6 hr (range 1–4 hr). Bioavailability ~80%. Same high-fat meal warning applies as for XR formulation. FDA-approved for hypertension; used off-label for ADHD. NOT interchangeable with Intuniv (XR) on a mg-for-mg basis. Tenex FDA label NDA 019032.

---

#### Viloxazine XR (Qelbree)

| Field | Value |
|---|---|
| `id` | `viloxazine_xr` |
| `name` | Qelbree |
| `molecule` | `viloxazine` |
| `releaseType` | `xr_custom` |
| `tHalfHr` | 7.0 |
| `availableDoses` | 100, 150, 200 mg |

**Phases:**

| Phase | fraction | tLagHr | kA (hr⁻¹) |
|---|---|---|---|
| 1 (extended release) | 1.0 | 0.0 | 0.6 |

**Food effect:** `tLagShiftHr`: 2.0, `kAMultiplier`: 0.91

**Notes:** Selective norepinephrine reuptake inhibitor with partial 5-HT2C agonist activity (NOT a stimulant). XR capsule. FDA-approved for ADHD in 2021 (children 6–17), 2022 (adults). Tmax ~5 hr (median, range 3–9 hr). Food effect is minimal and within bioequivalence limits: high-fat meal decreases Cmax by ~9%, AUC by ~8%, and delays Tmax by ~2 hr. FDA label states "administer with or without food." CYP2D6 poor metabolisers show only modestly higher exposure (~21% Cmax, ~26% AUC). Clinically important: viloxazine is a CYP1A2 inhibitor — contraindicated with sensitive CYP1A2 substrates. Capsules are available in 100 mg, 150 mg, and 200 mg strengths; higher adult totals (e.g. 400-600 mg/day) are achieved by combining capsules, not by a single higher-strength capsule. FDA NDA 211964 (Supernus); Wang et al. 2022, Eur J Drug Metab Pharmacokinet 47(1):69–79 (PMC8752548).

---

## Implementation Notes

### Computing the PK curve

The concentration curve is computed client-side in the browser. Performance considerations:

1. **Resolution:** 1-minute intervals over a 24-hour window = 1,440 points. This is cheap — the Bateman equation is two exponentials per phase per dose.
2. **Dose lookback:** Only consider doses within `5 × tHalfHr` hours. For methylphenidate (t½=3.5 hr), that's 17.5 hr. For amphetamines (t½=10 hr), that's 50 hr — may need to look back into the previous day's doses.
3. **Reference peak:** Compute once at dose-logging time by sweeping C_total over the next 24 hours. Store it on the dose entry to avoid recomputation.
4. **Chart rendering:** Feed the 1,440-point array to Recharts as a line chart. The X-axis is time, Y-axis is normalised concentration (0–1) or absolute concentration (arbitrary units — the model produces relative values, not true ng/mL unless dose-weight pharmacokinetics are known).

### Custom drug entry

Users can add custom drugs by providing:
- Name and molecule type
- Half-life
- One or more phases (fraction, lag, and either k_a directly, onset_hr, or t_peak_hr)
- Food effect parameters (optional, defaults to no effect)

The form should validate that phase fractions sum to 1.0 and that all values are positive.

### Concerta / OROS modelling limitation

The 3-phase first-order model is an approximation. True OROS delivery is closer to zero-order release (constant rate). The model captures the overall shape (ascending profile, Tmax ~6–8 hr) but may underestimate the flatness of the concentration plateau. For clinical decision support (not the goal of this app), a more sophisticated model would be needed.

### Prodrug modelling (lisdexamfetamine)

The single-phase model with k_a = 0.78 hr⁻¹ works because the prodrug conversion is rate-limiting and approximately first-order. The actual process involves rapid GI absorption of lisdexamfetamine followed by gradual enzymatic cleavage — but the net effect on plasma d-amphetamine is well-captured by a single first-order absorption phase.

### Multi-isomer drugs (Adderall)

Adderall contains both d-amphetamine and l-amphetamine with different half-lives (10 hr and 13 hr). The current model uses the d-amphetamine half-life as the single elimination parameter because d-amphetamine is the primary pharmacologically active isomer. A more precise model could track two parallel elimination curves, but the clinical difference is marginal for this app's purpose (self-tracking, not dosing decisions).

### CYP2D6 metaboliser status (atomoxetine)

Atomoxetine's half-life varies dramatically by CYP2D6 status (5.2 hr vs 21.6 hr). The drug library entry uses the extensive metaboliser (EM) value as the default. The app should offer a user setting for "CYP2D6 poor metaboliser" that swaps the atomoxetine half-life to 21.6 hr. This is a significant clinical difference — PMs experience much higher and longer-lasting plasma levels.

---

## References

1. **Yang et al. 2016** — "Development of a physiologically based pharmacokinetic model for methylphenidate." PMC5056674. Population PK parameters for MPH formulations.
2. **Modi et al. 2000** — Ritalin LA and Concerta PK studies. Published in Paediatric Drugs.
3. **Swanson et al. 2003** — "Development of a new once-a-day formulation of methylphenidate for the treatment of ADHD." Archives of General Psychiatry.
4. **Gonzalez et al. 2002** — Equasym XL pharmacokinetic characterisation.
5. **Wigal et al. 2009** — Medikinet XL pharmacokinetic and efficacy data.
6. **Ermer et al. 2008** — Lisdexamfetamine pharmacokinetics. Clinical Drug Investigation.
7. **Dolder et al. 2017** — "Pharmacokinetic parameters of amphetamine formulations." PMC5594082. Absorption rate constants.
8. **Tulloch et al. 2002** — Adderall XR pharmacokinetics. Pharmacotherapy.
9. **Yu et al. 2016** — "Atomoxetine population pharmacokinetics." J Child Adolesc Psychopharmacol 26(4):314–326. PMC4876529.
10. **Wang et al. 2022** — "Viloxazine extended-release pharmacokinetics." Eur J Drug Metab Pharmacokinet 47(1):69–79. PMC8752548.
11. FDA prescribing information for: Ritalin (NDA 010187), Ritalin LA (NDA 021284), Concerta (NDA 021121), Adderall (NDA 011522), Adderall XR (NDA 021303), Vyvanse (NDA 021977), Dexedrine (NDA 017078), Strattera (NDA 021411), Intuniv (Takeda), Qelbree (NDA 211964).
12. MHRA SmPCs for: Delmosart, Equasym XL, Medikinet XL, Elvanse, Amfexa, Tenex.
