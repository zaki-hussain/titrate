/**
 * Pharmacokinetic drug library for methylphenidate-based ADHD medications.
 *
 * All parameters sourced from FDA prescribing information, EMA/MHRA SmPCs,
 * and peer-reviewed pharmacokinetic studies. See per-drug `notes` for citations.
 *
 * Elimination half-life: The t_half_hr of 3.5 h used throughout this file is the
 * mean terminal elimination half-life for racemic dl-threo-methylphenidate as
 * consistently reported in FDA-approved labelling for Ritalin LA, Concerta, and
 * Delmosart. Older IR-only studies sometimes report 2.0–2.5 h; the discrepancy
 * likely reflects assay sensitivity and flip-flop kinetics in ER formulations.
 * The 3.5 h value is preferred here because (a) it comes from the most recent
 * and best-powered studies, and (b) it yields Tmax predictions consistent with
 * observed clinical data when paired with the k_a values below.
 *
 * k_a derivation: Where k_a is not directly reported, it is computed from
 * observed Tmax using the one-compartment first-order absorption relationship:
 *   Tmax = ln(k_a / k_e) / (k_a − k_e),  where k_e = ln(2) / t_half_hr.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Molecule = "methylphenidate";

export type ReleaseType = "ir" | "xr_biphasic" | "xr_oros";

export interface AbsorptionPhase {
  /** Label for this phase (e.g. "IR beads", "OROS overcoat"). */
  label: string;
  /** Fraction of total dose absorbed in this phase (all phases must sum to 1). */
  fraction: number;
  /** Lag time before absorption begins (hours). */
  t_lag_hr: number;
  /** First-order absorption rate constant (1/h). Null when only t_peak_hr is available. */
  k_a: number | null;
  /** Observed or estimated time-to-peak plasma concentration for this phase (hours post-dose). */
  t_peak_hr: number;
}

export interface FoodEffect {
  /** Additional lag (hours) added when taken with food. */
  t_lag_shift_hr: number;
  /** Multiplier applied to k_a when taken with food (1.0 = no change). */
  k_a_multiplier: number;
  /** Brief description of the food effect. */
  description: string;
}

export interface DrugEntry {
  /** Unique snake_case identifier. */
  id: string;
  /** Brand name(s) by region. */
  brand_names: { us?: string; uk?: string; eu?: string };
  /** Active molecule / salt form. */
  molecule: Molecule;
  /** Formulation release mechanism. */
  release_type: ReleaseType;
  /** Terminal elimination half-life of the active moiety (hours). */
  t_half_hr: number;
  /** Absorption phase descriptors (one for IR, two+ for biphasic/OROS). */
  phases: AbsorptionPhase[];
  /** Effect of food on PK parameters. */
  food_effect: FoodEffect;
  /** Commercially available strengths (mg of methylphenidate HCl as labelled). */
  available_doses_mg: number[];
  /** Free-text citations and notes. */
  notes: string;
}

// ---------------------------------------------------------------------------
// Drug library
// ---------------------------------------------------------------------------

export const methylphenidateDrugLibrary: DrugEntry[] = [
  // =========================================================================
  // 1. Ritalin IR (methylphenidate immediate-release tablets)
  // =========================================================================
  {
    id: "ritalin_ir",
    brand_names: { us: "Ritalin", uk: "Ritalin" },
    molecule: "methylphenidate",
    release_type: "ir",
    t_half_hr: 3.5,
    phases: [
      {
        label: "immediate release",
        fraction: 1.0,
        t_lag_hr: 0.25,
        k_a: 1.1,
        t_peak_hr: 1.9,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 1.0,
      k_a_multiplier: 0.85,
      description:
        "Food delays Tmax by ~1 h due to slowed gastric emptying. Cmax may decrease modestly " +
        "but AUC is not significantly affected. FDA label recommends dosing 30–45 min before meals.",
    },
    available_doses_mg: [5, 10, 20],
    notes:
      "Standard immediate-release racemic dl-threo-methylphenidate HCl tablets. " +
      "Duration of clinical action ~3–4 h; typically dosed 2–3 times daily.\n\n" +
      "t_half_hr = 3.5 h (Ritalin LA FDA label, NDA 021284, Section 12.3; confirmed in Delmosart " +
      "SmPC: 3.5 ± 0.4 h). This value represents the terminal half-life of dl-MPH.\n\n" +
      "Tmax (fasted) = 1–3 h in adults (FDA label), mean ~1.9 h across published studies. " +
      "Cmax = ~7.8 ng/mL after 0.30 mg/kg in adults.\n\n" +
      "k_a = 1.1 /h derived from Tmax = 1.9 h and k_e = 0.198 /h using the relationship " +
      "Tmax = ln(k_a/k_e)/(k_a − k_e). This is consistent with the range 0.7–1.5 /h reported " +
      "in population PK modelling literature.\n\n" +
      "Bioavailability: ~30% (range 11–52%) due to extensive presystemic de-esterification " +
      "by carboxylesterase 1 (CES1). The l-enantiomer undergoes preferential first-pass " +
      "hydrolysis; plasma concentrations are predominantly d-methylphenidate.\n\n" +
      "Sources: Ritalin FDA prescribing information (NDA 010187, revised 2/2025); " +
      "Ritalin LA FDA label (NDA 021284, Section 12.3); " +
      "Yang et al. 2016 (PLOS ONE 11(10):e0164641, PMC5056674) — PBPK model of ER MPH; " +
      "Patrick et al. 2007 (Clin Pharmacol Ther 81(3):346–353); " +
      "Kimko et al. 1999 (Clin Pharmacol Ther 66(2):136–145).",
  },

  // =========================================================================
  // 2. Ritalin LA (SODAS biphasic extended-release capsules)
  // =========================================================================
  {
    id: "ritalin_la",
    brand_names: { us: "Ritalin LA" },
    molecule: "methylphenidate",
    release_type: "xr_biphasic",
    t_half_hr: 3.5,
    phases: [
      {
        label: "IR beads (immediate-release component)",
        fraction: 0.5,
        t_lag_hr: 0,
        k_a: 1.1,
        t_peak_hr: 1.5,
      },
      {
        label: "DR beads (enteric-coated delayed-release component)",
        fraction: 0.5,
        t_lag_hr: 3.5,
        k_a: 1.1,
        t_peak_hr: 5.5,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 0,
      k_a_multiplier: 1.0,
      description:
        "No clinically significant food effect. FDA label permits administration with or without food. " +
        "Capsules may be opened and sprinkled on applesauce without altering bioavailability.",
    },
    available_doses_mg: [10, 20, 30, 40, 60],
    notes:
      "Uses SODAS (Spheroidal Oral Drug Absorption System) technology: 50% immediate-release " +
      "beads + 50% enteric-coated delayed-release beads in a single capsule. Designed to replicate " +
      "two doses of IR MPH taken ~4 h apart.\n\n" +
      "Biphasic plasma profile with two distinct peaks ~4 h apart:\n" +
      "  • Tmax1 ≈ 1–3 h (same onset as Ritalin IR)\n" +
      "  • Tmax2 ≈ 5–6 h (second peak from DR beads)\n" +
      "  • Cmax2 is typically lower than Cmax1\n\n" +
      "t_half_hr = ~3.5 h in children, ~3.4 h in adults (Ritalin LA FDA label).\n\n" +
      "Phase 2 t_lag = 3.5 h: derived from the ~4 h inter-peak interval minus the absorption " +
      "time to reach peak within the phase. Consistent with the value of 4.0 h used in the " +
      "Yang et al. 2016 PBPK model (PMC5056674).\n\n" +
      "Dose equivalence: 20 mg Ritalin LA ≈ 10 mg IR at breakfast + 10 mg IR at lunch.\n\n" +
      "In vitro alcohol interaction: 40% ethanol caused 84% of MPH to release in the first " +
      "hour (dose-dumping risk). Patients should avoid alcohol.\n\n" +
      "Sources: Ritalin LA FDA prescribing information (NDA 021284, 2014 revision, Section 12.3); " +
      "Markowitz et al. 2003 (Clin Pharmacol Ther 73(3):178–186); " +
      "Yang et al. 2016 (PLOS ONE 11(10):e0164641, PMC5056674); " +
      "Wigal et al. 2007 (J Child Adolesc Psychopharmacol 17(5):645–656).",
  },

  // =========================================================================
  // 3. Concerta (OROS osmotic-release methylphenidate)
  // =========================================================================
  {
    id: "concerta",
    brand_names: { us: "Concerta", uk: "Concerta XL" },
    molecule: "methylphenidate",
    release_type: "xr_oros",
    t_half_hr: 3.5,
    phases: [
      {
        label: "IR overcoat (immediate-release drug layer)",
        fraction: 0.22,
        t_lag_hr: 0,
        k_a: 3.0,
        t_peak_hr: 1.0,
      },
      {
        label: "OROS early osmotic release (first drug layer)",
        fraction: 0.28,
        t_lag_hr: 1.0,
        k_a: 0.5,
        t_peak_hr: 4.0,
      },
      {
        label: "OROS late osmotic release (second drug layer)",
        fraction: 0.50,
        t_lag_hr: 3.5,
        k_a: 0.4,
        t_peak_hr: 7.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 0,
      k_a_multiplier: 1.0,
      description:
        "No clinically significant food effect. FDA label: 'may be taken with or without food.' " +
        "The OROS membrane controls release independent of GI contents. " +
        "Must be swallowed whole — tablet cannot be cut, crushed, or chewed.",
    },
    available_doses_mg: [18, 27, 36, 54],
    notes:
      "Uses the ALZA OROS (Osmotic-controlled Release Oral delivery System) push-pull technology.\n\n" +
      "SYSTEM DESIGN:\n" +
      "  • 22% of dose in an immediate-release drug overcoat that dissolves within ~1 h\n" +
      "  • 78% of dose in an osmotically active trilayer core (two drug layers + one push layer)\n" +
      "  • Core surrounded by a semipermeable membrane with a precision-laser-drilled orifice\n" +
      "  • Water permeates through the membrane → osmotic polymer expands → drug expelled " +
      "through orifice\n\n" +
      "ASCENDING PLASMA PROFILE: Unlike biphasic formulations, Concerta produces a gradually " +
      "ascending plasma concentration over 5–9 h. The drug release rate increases with time " +
      "over 6–7 h because the two drug layers have different drug concentrations, creating a " +
      "concentration gradient that accelerates release. This results in a single broad peak " +
      "at 6–10 h rather than two distinct peaks.\n\n" +
      "THREE-PHASE MODEL RATIONALE: The OROS release is modelled here as three first-order " +
      "phases to approximate the ascending profile:\n" +
      "  • Phase 1 (overcoat): 22%, rapid absorption, peaks ~1 h — confirmed by FDA label\n" +
      "  • Phase 2 (early OROS): 28%, slow absorption starting at ~1 h, peaks ~4 h\n" +
      "  • Phase 3 (late OROS): 50%, slow absorption starting at ~3.5 h, peaks ~7 h\n" +
      "The larger fraction in Phase 3 with a later onset creates the ascending profile. " +
      "Note: true OROS release is closer to zero-order (increasing) than first-order; these " +
      "k_a values are effective approximations suitable for one-compartment modelling.\n\n" +
      "PHARMACOKINETICS:\n" +
      "  • Tmax (adults): 6–10 h across doses (FDA label)\n" +
      "  • Tmax (children 7–12 y): 8–9 h (FDA label)\n" +
      "  • t½ = ~3.5 h in adults (FDA label Section 12.3)\n" +
      "  • Linear PK: Cmax and AUC proportional to dose over 18–54 mg range\n" +
      "  • Duration of clinical effect: ~12 h\n\n" +
      "CONTRAINDICATED with pre-existing severe GI narrowing (non-deformable tablet).\n\n" +
      "Sources: Concerta FDA prescribing information (NDA 021121, revised 9/2025, DailyMed); " +
      "Modi et al. 2000 (J Clin Pharmacol 40(10):1141–1149) — dose-proportional and " +
      "stereospecific PK of OROS MPH; " +
      "Swanson et al. 2003 (Clin Pharmacokinet 42(4):393–401); " +
      "Yang et al. 2016 (PLOS ONE 11(10):e0164641, PMC5056674) — PBPK modelling; " +
      "Concerta FDA NDA 21-121 medical review (2000).",
  },

  // =========================================================================
  // 4. Delmosart (OROS generic methylphenidate)
  // =========================================================================
  {
    id: "delmosart",
    brand_names: { uk: "Delmosart" },
    molecule: "methylphenidate",
    release_type: "xr_oros",
    t_half_hr: 3.5,
    phases: [
      {
        label: "IR overcoat (immediate-release drug layer)",
        fraction: 0.22,
        t_lag_hr: 0,
        k_a: 3.0,
        t_peak_hr: 1.0,
      },
      {
        label: "OROS early osmotic release (first drug layer)",
        fraction: 0.28,
        t_lag_hr: 1.0,
        k_a: 0.5,
        t_peak_hr: 4.0,
      },
      {
        label: "OROS late osmotic release (second drug layer)",
        fraction: 0.50,
        t_lag_hr: 3.5,
        k_a: 0.4,
        t_peak_hr: 7.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 0,
      k_a_multiplier: 1.0,
      description:
        "No clinically significant food effect. SmPC: 'no differences in either the " +
        "pharmacokinetics or the pharmacodynamic performance when administered after a " +
        "high fat breakfast or on an empty stomach.' May be taken with or without food.",
    },
    available_doses_mg: [18, 27, 36, 54],
    notes:
      "Generic prolonged-release methylphenidate using the OROS push-pull osmotic system. " +
      "Manufactured by Accord-UK Ltd. Bioequivalent to Concerta XL.\n\n" +
      "Same OROS mechanism and release profile as Concerta (see concerta entry for detailed " +
      "system description). The three-phase absorption model is identical.\n\n" +
      "PHARMACOKINETICS (from SmPC, 18 mg single dose in 36 adults):\n" +
      "  • Cmax = 3.7 ± 1.0 ng/mL\n" +
      "  • Tmax = 6.8 ± 1.8 h\n" +
      "  • AUCinf = 41.8 ± 13.9 ng·h/mL\n" +
      "  • t½ = 3.5 ± 0.4 h\n\n" +
      "Dose-proportional PK across 18, 36, and 54 mg. No accumulation with repeated daily dosing. " +
      "Duration of clinical effect: ~12 h.\n\n" +
      "Sources: Delmosart SmPC (Accord-UK Ltd, MHRA, revised 2020, via RxReasoner); " +
      "Concerta XL SmPC (Janssen-Cilag, emc product 6872).",
  },

  // =========================================================================
  // 5. Equasym XL (Diffucaps biphasic 30/70, modified-release capsules)
  // =========================================================================
  {
    id: "equasym_xl",
    brand_names: { uk: "Equasym XL", us: "Metadate CD" },
    molecule: "methylphenidate",
    release_type: "xr_biphasic",
    t_half_hr: 3.5,
    phases: [
      {
        label: "IR beads (immediate-release component, 30% of dose)",
        fraction: 0.3,
        t_lag_hr: 0,
        k_a: 1.1,
        t_peak_hr: 1.5,
      },
      {
        label: "DR beads (extended-release component, 70% of dose)",
        fraction: 0.7,
        t_lag_hr: 2.5,
        k_a: 1.1,
        t_peak_hr: 4.5,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 0,
      k_a_multiplier: 1.0,
      description:
        "Minimal food effect. SmPC directs administration 'in the morning before breakfast.' " +
        "The Diffucaps bead technology provides consistent release independent of food. " +
        "Capsules may be opened and sprinkled on applesauce.",
    },
    available_doses_mg: [10, 20, 30],
    notes:
      "Uses Diffucaps technology (same as US Metadate CD): 30% immediate-release beads + " +
      "70% extended-release beads. The higher DR fraction compared to Ritalin LA (50/50) " +
      "means a smaller initial peak and a larger sustained component.\n\n" +
      "BIPHASIC PLASMA PROFILE:\n" +
      "  • Tmax1 ≈ 1.5 h (first peak from IR beads)\n" +
      "  • Tmax2 ≈ 4.5 h (second peak from DR beads)\n" +
      "  • Duration of clinical effect: ~8 h (designed for the school day)\n\n" +
      "DOSE EQUIVALENCE: 20 mg Equasym XL ≈ 10 mg IR at breakfast + 10 mg IR at lunch.\n" +
      "Each capsule strength:\n" +
      "  • 10 mg = 3 mg IR + 7 mg ER\n" +
      "  • 20 mg = 6 mg IR + 14 mg ER\n" +
      "  • 30 mg = 9 mg IR + 21 mg ER\n\n" +
      "Phase 2 t_lag = 2.5 h: shorter than Ritalin LA (3.5 h) because the Diffucaps ER beads " +
      "use a different polymer coating that dissolves earlier than the SODAS enteric coat. " +
      "This produces a closer inter-peak interval (~3 h vs ~4 h for Ritalin LA) and a " +
      "shorter overall duration (8 h vs 10+ h).\n\n" +
      "In vitro alcohol interaction: 40% ethanol caused 98% of MPH to release in the first " +
      "hour from the US equivalent (Metadate CD) — significant dose-dumping risk.\n\n" +
      "Sources: Equasym XL SmPC (Takeda UK Ltd, emc product 7455/7456, revised 10/2025); " +
      "Gonzalez et al. 2002 (J Clin Pharmacol 42(8):870–875) — Metadate CD PK; " +
      "Markowitz et al. 2003 (Clin Pharmacol Ther 73(3):178–186); " +
      "Yang et al. 2016 (PLOS ONE 11(10):e0164641, PMC5056674); " +
      "Adler et al. 2006 (Pediatr Drugs 8(5):319–333) — review of Equasym XL / Metadate CD.",
  },

  // =========================================================================
  // 6. Medikinet XL (biphasic 50/50, modified-release capsules)
  // =========================================================================
  {
    id: "medikinet_xl",
    brand_names: { uk: "Medikinet XL", eu: "Medikinet retard" },
    molecule: "methylphenidate",
    release_type: "xr_biphasic",
    t_half_hr: 3.5,
    phases: [
      {
        label: "IR pellets (immediate-release white pellets, 50% of dose)",
        fraction: 0.5,
        t_lag_hr: 0.25,
        k_a: 1.0,
        t_peak_hr: 2.0,
      },
      {
        label: "DR pellets (enteric-coated blue pellets, 50% of dose)",
        fraction: 0.5,
        t_lag_hr: 3.0,
        k_a: 1.0,
        t_peak_hr: 5.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 0.5,
      k_a_multiplier: 0.7,
      description:
        "CLINICALLY SIGNIFICANT — FOOD IS MANDATORY. The SmPC states: 'Medikinet XL has " +
        "to be taken with or after a meal in order to obtain sufficiently prolonged action " +
        "and to avoid high plasma peaks.' Without food, absorption is much faster and the " +
        "biphasic profile collapses into a single high peak. " +
        "Fed vs fasted: Cmax decreases to ~69% and AUC to ~90% of fasted values (Wigal 2007). " +
        "The phase parameters above are for the RECOMMENDED FED CONDITION. " +
        "The food_effect fields describe the fed-state modification already applied; " +
        "removing food (i.e., inversing these values) would yield the fasted profile.",
    },
    available_doses_mg: [5, 10, 20, 30, 40, 50, 60],
    notes:
      "50% immediate-release white pellets + 50% enteric-coated extended-release blue pellets. " +
      "Manufactured by Medice (Germany). Similar IR/DR ratio to Ritalin LA but distinct " +
      "formulation: Medikinet XL uses enteric-coated pellets that are pH-sensitive, while " +
      "Ritalin LA uses SODAS beads with a different polymer system.\n\n" +
      "CRITICAL: MUST BE TAKEN WITH FOOD. Unlike other MPH formulations, Medikinet XL " +
      "requires co-administration with a meal. Food slows gastric emptying, which (a) moderates " +
      "the initial peak from the IR component and (b) ensures the enteric-coated DR pellets " +
      "remain in the stomach long enough to transit properly, producing a reliable biphasic " +
      "profile. On an empty stomach, both components release too quickly, creating a single " +
      "high peak with shortened duration — effectively acting like a large IR dose.\n\n" +
      "BIPHASIC PLASMA PROFILE (fed state, as directed):\n" +
      "  • Tmax1 ≈ 2 h (IR pellets, slightly delayed by food)\n" +
      "  • Tmax2 ≈ 5 h (DR pellets, enteric coat dissolves at intestinal pH)\n" +
      "  • Duration of clinical effect: ~8 h\n\n" +
      "BASE PARAMETERS NOTE: The phase parameters are given for the recommended fed condition. " +
      "The k_a values (~1.0 /h) are slightly lower than other MPH IR formulations (~1.1 /h) " +
      "because food slows gastric emptying and absorption. In fasted state, k_a would be " +
      "~1.4 /h and Phase 2 t_lag would reduce to ~2.0 h.\n\n" +
      "DOSE EQUIVALENCE: 20 mg Medikinet XL ≈ 10 mg IR at breakfast + 10 mg IR at lunch.\n\n" +
      "CAUTION: Medikinet XL is NOT interchangeable with other modified-release MPH products " +
      "on a mg-for-mg basis without clinical reassessment. MHRA Drug Safety Update (2014) " +
      "warns of formulation differences affecting plasma profiles.\n\n" +
      "Sources: Medikinet XL SmPC (Medice UK Ltd, emc product 313, revised 12/2025); " +
      "Wigal et al. 2007 (J Child Adolesc Psychopharmacol 17(5):645–656); " +
      "Gonzalez et al. 2008 (Int J Clin Pharmacol Ther 46(9):466–476) — Medikinet retard " +
      "fed/fasted bioequivalence study; " +
      "Yang et al. 2016 (PLOS ONE 11(10):e0164641, PMC5056674); " +
      "MHRA Drug Safety Update, April 2014 — 'methylphenidate long-acting preparations: " +
      "caution if switching between products.'",
  },
];

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

export function getDrugById(id: string): DrugEntry | undefined {
  return methylphenidateDrugLibrary.find((d) => d.id === id);
}

export function getDrugsByReleaseType(releaseType: ReleaseType): DrugEntry[] {
  return methylphenidateDrugLibrary.filter(
    (d) => d.release_type === releaseType,
  );
}
