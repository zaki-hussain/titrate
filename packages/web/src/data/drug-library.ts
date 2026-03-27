/**
 * Pharmacokinetic drug library for amphetamine-based ADHD medications.
 *
 * All parameters sourced from FDA prescribing information, EMA/MHRA SmPCs,
 * and peer-reviewed pharmacokinetic studies. See per-drug `notes` for citations.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Molecule =
  | "d_amphetamine"
  | "mixed_amphetamine_salts"
  | "lisdexamfetamine";

export type ReleaseType = "ir" | "xr_biphasic" | "xr_prodrug";

export interface AbsorptionPhase {
  /** Label for this phase (e.g. "IR beads", "DR beads", "prodrug conversion"). */
  label: string;
  /** Fraction of total dose absorbed in this phase (all phases must sum to 1). */
  fraction: number;
  /** Lag time before absorption begins (hours). */
  t_lag_hr: number;
  /** First-order absorption rate constant (1/h). Null when only t_peak_hr is used. */
  k_a: number | null;
  /** Observed time-to-peak plasma concentration for this phase (hours, fasted). */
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
  brand_names: { us?: string; uk?: string };
  /** Active molecule / salt form. */
  molecule: Molecule;
  /** Formulation release mechanism. */
  release_type: ReleaseType;
  /** Terminal elimination half-life of the primary active moiety (hours). */
  t_half_hr: number;
  /** Optional: half-life of secondary active moiety if relevant (hours). */
  t_half_secondary_hr?: number;
  /** Absorption phase descriptors (one for IR, two for biphasic XR, etc.). */
  phases: AbsorptionPhase[];
  /** Effect of food on PK parameters. */
  food_effect: FoodEffect;
  /** Commercially available strengths (mg of the salt/prodrug form as labelled). */
  available_doses_mg: number[];
  /** Free-text citations and notes. */
  notes: string;
}

// ---------------------------------------------------------------------------
// Drug library
// ---------------------------------------------------------------------------

export const drugLibrary: DrugEntry[] = [
  // =========================================================================
  // 1. Vyvanse / Elvanse (lisdexamfetamine dimesylate)
  // =========================================================================
  {
    id: "vyvanse_lisdexamfetamine",
    brand_names: { us: "Vyvanse", uk: "Elvanse" },
    molecule: "lisdexamfetamine",
    release_type: "xr_prodrug",
    t_half_hr: 10.4,
    phases: [
      {
        label: "prodrug conversion",
        fraction: 1.0,
        t_lag_hr: 0.5,
        k_a: 0.78,
        t_peak_hr: 3.8,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 1.0,
      k_a_multiplier: 1.0,
      description:
        "High-fat meal delays Tmax from ~3.8 h to ~4.7 h but does not affect Cmax or AUC. " +
        "The prodrug conversion (RBC hydrolysis) is the rate-limiting step, so k_a is unchanged.",
    },
    available_doses_mg: [20, 30, 40, 50, 60, 70],
    notes:
      "Lisdexamfetamine is a prodrug: the intact molecule is rapidly absorbed (Tmax ~1 h) " +
      "then enzymatically cleaved by red blood cell aminopeptidases to yield d-amphetamine. " +
      "The conversion is the rate-limiting step, producing a smoother PK profile than IR d-amph.\n\n" +
      "k_a = 0.78 /h represents the apparent first-order rate constant for the combined " +
      "absorption + conversion process (geometric mean; Dolder et al. 2017, PMC5594082, Table 1). " +
      "t½ of d-amphetamine after LDX = 10.39 h (Ermer et al. 2008, Clin Drug Investig 28(12):745-755). " +
      "Tmax fasted = 3.8 h in adults; fed = 4.7 h (Vyvanse FDA label, NDA 021977). " +
      "LDX itself has t½ < 1 h and negligible pharmacological activity.\n\n" +
      "Elvanse 20-70 mg capsules: UK/EU MHRA/EMA approved (same strengths as US Vyvanse). " +
      "d-Amphetamine base equivalents range from 5.9 mg (20 mg cap) to 20.8 mg (70 mg cap).\n\n" +
      "Sources: Vyvanse FDA label (2023 revision); Ermer et al. 2008; Dolder et al. 2017 " +
      "(Pharmacokinetics and Pharmacodynamics of Lisdexamfetamine Compared with D-Amphetamine " +
      "in Healthy Subjects, PMC5594082); Krishnan & Stark 2008 (Neuropsychiatr Dis Treat 4(6):1085-1095); " +
      "Elvanse SmPC (MHRA, emc.medicines.org.uk).",
  },

  // =========================================================================
  // 2. Adderall IR (mixed amphetamine salts, immediate release)
  // =========================================================================
  {
    id: "adderall_ir",
    brand_names: { us: "Adderall" },
    molecule: "mixed_amphetamine_salts",
    release_type: "ir",
    t_half_hr: 10.0,
    t_half_secondary_hr: 13.0,
    phases: [
      {
        label: "immediate release",
        fraction: 1.0,
        t_lag_hr: 0.25,
        k_a: 1.3,
        t_peak_hr: 3.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 1.0,
      k_a_multiplier: 0.85,
      description:
        "Food delays Tmax by ~1 h due to slowed gastric emptying. " +
        "AUC is not significantly reduced; Cmax may be slightly lower but duration extended.",
    },
    available_doses_mg: [5, 7.5, 10, 12.5, 15, 20, 25, 30],
    notes:
      "Mixed salts of a single-entity amphetamine product: 75% d-amphetamine salts, " +
      "25% l-amphetamine salts (by amphetamine base). Contains four salt forms: " +
      "amphetamine aspartate monohydrate, amphetamine sulfate, dextroamphetamine saccharate, " +
      "dextroamphetamine sulfate.\n\n" +
      "t_half_hr = 10.0 h is for d-amphetamine (dominant active isomer); " +
      "t_half_secondary_hr = 13.0 h is for l-amphetamine. Both from FDA label (NDA 011522). " +
      "Range across studies: d-amph 9.77-11 h, l-amph 11.5-13.8 h.\n\n" +
      "k_a = 1.3 /h (geometric mean) from Dolder et al. 2017 (PMC5594082) for d-amphetamine IR. " +
      "Tmax = ~3 h fasted (Adderall FDA label). " +
      "Karas et al. 2015 (Clin Drug Investig 35(10):633-643) reported k_a = 0.527 /h in a " +
      "population PK model with a different structural model; the Dolder value is used here " +
      "as it better reproduces the observed 3 h Tmax in a one-compartment model with lag.\n\n" +
      "Food effect: FDA label notes absorption occurs over 4-6 h; food delays onset. " +
      "No formal food-effect bioequivalence study in the Adderall IR label.\n\n" +
      "Sources: Adderall FDA label (NDA 011522, DailyMed); Adderall XR FDA label (NDA 021303, " +
      "Section 12.3 for half-life data); Dolder et al. 2017 (PMC5594082); " +
      "Karas et al. 2015 (Clin Drug Investig).",
  },

  // =========================================================================
  // 3. Adderall XR (mixed amphetamine salts, extended release)
  // =========================================================================
  {
    id: "adderall_xr",
    brand_names: { us: "Adderall XR" },
    molecule: "mixed_amphetamine_salts",
    release_type: "xr_biphasic",
    t_half_hr: 10.0,
    t_half_secondary_hr: 13.0,
    phases: [
      {
        label: "IR beads (immediate-release pellets)",
        fraction: 0.5,
        t_lag_hr: 0.25,
        k_a: 1.3,
        t_peak_hr: 3.0,
      },
      {
        label: "DR beads (delayed-release enteric-coated pellets)",
        fraction: 0.5,
        t_lag_hr: 4.0,
        k_a: 1.3,
        t_peak_hr: 7.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 1.5,
      k_a_multiplier: 0.9,
      description:
        "Food does not affect the extent of absorption (AUC) per FDA label. " +
        "The CAFE study (Clausen et al. 2005) showed significantly lower early exposure (1-2 h) " +
        "with food. Tmax is prolonged; the lag shift primarily affects the IR bead phase. " +
        "The DR beads are enteric-coated and less affected by gastric contents.",
    },
    available_doses_mg: [5, 10, 15, 20, 25, 30],
    notes:
      "Dual-bead capsule: 50% immediate-release pellets + 50% delayed-release (enteric-coated) pellets. " +
      "Designed to produce a double-peak plasma profile equivalent to two doses of Adderall IR " +
      "taken 4 hours apart. A single 20 mg Adderall XR is bioequivalent to 10 mg IR given " +
      "at t=0 and t=4 h.\n\n" +
      "Same active salts as Adderall IR (75:25 d-amph:l-amph by base).\n\n" +
      "t_half_hr = 10.0 h (d-amphetamine, adults); 13.0 h (l-amphetamine, adults). " +
      "Children 6-12 y: d-amph ~9 h, l-amph ~11 h.\n\n" +
      "Phase 1 (IR): fraction=0.5, t_lag=0.25 h (capsule dissolution), k_a=1.3 /h, Tmax ~3 h. " +
      "Phase 2 (DR): fraction=0.5, t_lag=4.0 h (enteric coat dissolves at intestinal pH), " +
      "k_a=1.3 /h (same absorption rate once released), Tmax ~7 h.\n\n" +
      "Overall Tmax from FDA label = ~7 h (reflects the higher of the two peaks in most subjects). " +
      "Linear PK over 10-30 mg dose range.\n\n" +
      "Sources: Adderall XR FDA label (NDA 021303, 2025 revision, Section 12.3); " +
      "Tulloch et al. 2002 (Pharmacotherapy 22(11):1405-1415) — bioavailability of SLI381 " +
      "fasted/fed/sprinkled; Clausen et al. 2005 (CAFE study, Curr Med Res Opin 21(2):233-244); " +
      "Wigal et al. 2003 (J Am Acad Child Adolesc Psychiatry).",
  },

  // =========================================================================
  // 4. Dexamfetamine IR (Amfexa / Dexedrine)
  // =========================================================================
  {
    id: "dexamfetamine_ir",
    brand_names: { us: "Dexedrine", uk: "Amfexa" },
    molecule: "d_amphetamine",
    release_type: "ir",
    t_half_hr: 12.0,
    phases: [
      {
        label: "immediate release",
        fraction: 1.0,
        t_lag_hr: 0.25,
        k_a: 1.3,
        t_peak_hr: 3.0,
      },
    ],
    food_effect: {
      t_lag_shift_hr: 1.0,
      k_a_multiplier: 0.85,
      description:
        "Food delays Tmax by ~1 h via slowed gastric emptying. " +
        "AUC is generally unaffected. Similar food effect profile to other oral amphetamine IR tablets.",
    },
    available_doses_mg: [5, 10, 20],
    notes:
      "Pure dextroamphetamine sulfate (d-amphetamine) immediate-release tablets.\n\n" +
      "UK brand: Amfexa (Medice) — available as 5 mg, 10 mg, 20 mg tablets. " +
      "US brand: Dexedrine (discontinued brand; generic dextroamphetamine sulfate tablets " +
      "available in 5 mg, 10 mg). Dexedrine Spansule (sustained-release capsules: 5, 10, 15 mg) " +
      "is a separate formulation and NOT included in this IR entry.\n\n" +
      "t_half_hr = 12.0 h (Dexedrine FDA label, NDA 017078, Section 12.3). " +
      "Some studies report 10-13 h depending on urine pH and population.\n\n" +
      "Tmax = ~3 h fasted (Dexedrine FDA label). " +
      "Cmax = 36.6 ng/mL after 15 mg (three 5-mg tablets) in healthy adults.\n\n" +
      "k_a = 1.3 /h (geometric mean for d-amphetamine IR from Dolder et al. 2017, PMC5594082). " +
      "An alternative PopPK estimate is 0.527 /h (Karas et al. 2015, Clin Drug Investig 35(10):633-643, " +
      "one-compartment model in healthy adults); the higher value is preferred here as it " +
      "reproduces the observed 3 h Tmax more accurately with a lag time of ~0.25 h.\n\n" +
      "Sources: Dexedrine FDA label (NDA 017078, 2017 revision); " +
      "Amfexa 5 mg / 10 mg / 20 mg SmPC (emc.medicines.org.uk, product 5004 / 7404); " +
      "Dolder et al. 2017 (PMC5594082); Karas et al. 2015 (Clin Drug Investig).",
  },
];

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

export function getDrugById(id: string): DrugEntry | undefined {
  return drugLibrary.find((d) => d.id === id);
}

export function getDrugsByMolecule(molecule: Molecule): DrugEntry[] {
  return drugLibrary.filter((d) => d.molecule === molecule);
}

export function getDrugsByReleaseType(releaseType: ReleaseType): DrugEntry[] {
  return drugLibrary.filter((d) => d.release_type === releaseType);
}
