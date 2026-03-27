import type { DrugProfile } from "@/types/pharmacokinetics";

/**
 * Pharmacokinetic profiles for non-stimulant ADHD medications.
 *
 * All values are derived from FDA-approved prescribing information and
 * peer-reviewed PK studies. Where a first-order absorption rate constant (k_a)
 * is not reported in the literature, t_peak_hr is provided and k_a can be
 * estimated as k_a ≈ ln(2) / (t_peak_hr − t_lag_hr) for single-compartment
 * approximations.
 */

export const atomoxetineIR: DrugProfile = {
  brand_name: "Strattera",
  id: "atomoxetine_ir",
  molecule: "atomoxetine",
  release_type: "ir",
  t_half_hr: 5.2,
  phases: [
    {
      fraction: 1.0,
      t_lag_hr: 0,
      t_peak_hr: 1.5,
      k_a: 1.5,
    },
  ],
  food_effect: {
    t_lag_shift_hr: 3.0,
    k_a_multiplier: 0.63,
  },
  available_doses_mg: [10, 18, 25, 40, 60, 80, 100],
  notes: [
    "Selective norepinephrine reuptake inhibitor (NOT a stimulant).",
    "t_half for CYP2D6 extensive metabolizers (EMs): ~5.2 hr (range 3.6–8.6 hr). ",
    "t_half for CYP2D6 poor metabolizers (PMs): ~21–24 hr. PMs represent ~7% of Caucasians and ~2% of African Americans.",
    "PMs show ~10-fold higher AUC and ~5-fold higher Cmax versus EMs.",
    "Absolute bioavailability: ~63% in EMs, ~94% in PMs (difference due to first-pass CYP2D6 metabolism).",
    "Tmax (median): ~1.0 hr in EMs, ~2.5 hr in PMs.",
    "Food effect (adults): high-fat meal reduces Cmax by ~37% and delays Tmax by ~3 hr, but AUC is unchanged. In children, Cmax decreases by only ~9%. FDA label allows administration with or without food.",
    "k_a estimated from single-dose EM data (Tmax ~1–1.5 hr). Not formally reported in prescribing information.",
    "Sources: Strattera FDA prescribing information (Eli Lilly, revised 1/2022); Yu et al., 'Atomoxetine: A Review of Its Pharmacokinetics and Pharmacogenomics Relative to Drug Disposition,' J Child Adolesc Psychopharmacol 2016;26(4):314–326 (PMC4876529); FDA NDA 21-411 clinical pharmacology review.",
  ].join(" "),
};

export const guanfacineXR: DrugProfile = {
  brand_name: "Intuniv",
  id: "guanfacine_xr",
  molecule: "guanfacine",
  release_type: "xr_custom",
  t_half_hr: 18,
  phases: [
    {
      fraction: 1.0,
      t_lag_hr: 0,
      t_peak_hr: 5.0,
    },
  ],
  food_effect: {
    t_lag_shift_hr: 0,
    k_a_multiplier: 1.0,
    bioavailability_multiplier: 1.40,
  },
  available_doses_mg: [1, 2, 3, 4],
  notes: [
    "Alpha-2A adrenergic receptor agonist (NOT a stimulant). Extended-release matrix tablet.",
    "t_half: 18 ± 4 hr (XR in adults, per Intuniv prescribing information Table 15).",
    "Tmax: ~5 hr in children/adolescents with ADHD; median 6 hr (range 4–8 hr) in adults.",
    "Compared to IR guanfacine at equivalent dose: XR has 60% lower Cmax, 43% lower AUC (relative bioavailability ~58%), and Tmax delayed by ~3 hr. Do NOT substitute mg-for-mg.",
    "FOOD EFFECT (CLINICALLY SIGNIFICANT): High-fat breakfast increases Cmax by ~75% and AUC by ~40%. FDA label: 'Do not administer with high fat meals, due to increased exposure.' The bioavailability_multiplier of 1.40 reflects the AUC increase; Cmax increase is even larger (~1.75×). k_a_multiplier is set to 1.0 because the rate change is primarily a bioavailability effect, not a rate effect.",
    "Metabolism: primarily CYP3A4. Strong CYP3A4 inhibitors (e.g. ketoconazole) increase AUC ~3-fold; dose should be halved. CYP3A4 inducers (e.g. carbamazepine) reduce exposure; dose may need doubling.",
    "Exposure is higher in children (ages 6–12) than adolescents/adults at the same dose, attributable to lower body weight.",
    "Sources: Intuniv FDA prescribing information (Takeda/Shire, revised 6/2025, DailyMed setid b972af81); Tenex FDA label (NDA 019032, revised July 2013); Boellner et al., 'Pharmacokinetics of a guanfacine extended-release formulation in children and adolescents with ADHD,' presented at AACAP 2006.",
  ].join(" "),
};

export const guanfacineIR: DrugProfile = {
  brand_name: "Tenex",
  id: "guanfacine_ir",
  molecule: "guanfacine",
  release_type: "ir",
  t_half_hr: 17,
  phases: [
    {
      fraction: 1.0,
      t_lag_hr: 0,
      t_peak_hr: 2.6,
    },
  ],
  food_effect: {
    t_lag_shift_hr: 0,
    k_a_multiplier: 1.0,
  },
  available_doses_mg: [1, 2],
  notes: [
    "Alpha-2A adrenergic receptor agonist (NOT a stimulant). Immediate-release tablet.",
    "t_half: ~17 hr (range 10–30 hr). Younger patients tend toward ~13–14 hr; older patients toward upper end.",
    "Tmax: 2.6 hr (range 1–4 hr) after single oral dose or at steady state.",
    "Absolute bioavailability: ~80%. Approximately 70% plasma protein bound.",
    "The IR formulation (Tenex) is FDA-approved for hypertension but is used off-label for ADHD. It is NOT interchangeable with Intuniv (XR) on a mg-for-mg basis.",
    "Steady state reached within ~4 days with daily dosing.",
    "Metabolism: hepatic, ~50% of clearance. Excreted primarily in urine (~50% as unchanged drug).",
    "No significant food effect data reported in the Tenex prescribing information. FDA label does not restrict administration with or without food.",
    "Sources: Tenex FDA prescribing information (Promius Pharma, NDA 019032, revised July 2013); Medicine.com guanfacine monograph; Sorkin & Heel, 'Guanfacine: A review of its pharmacodynamic and pharmacokinetic properties,' Drugs 1986;31(4):301–336.",
  ].join(" "),
};

export const viloxazineXR: DrugProfile = {
  brand_name: "Qelbree",
  id: "viloxazine_xr",
  molecule: "viloxazine",
  release_type: "xr_custom",
  t_half_hr: 7.0,
  phases: [
    {
      fraction: 1.0,
      t_lag_hr: 0,
      t_peak_hr: 5.0,
    },
  ],
  food_effect: {
    t_lag_shift_hr: 2.0,
    k_a_multiplier: 0.91,
  },
  available_doses_mg: [100, 150, 200],
  notes: [
    "Selective norepinephrine reuptake inhibitor with partial 5-HT2C agonist activity (NOT a stimulant). Extended-release capsule.",
    "FDA-approved for ADHD in children ≥6 years (2021) and adults (2022).",
    "t_half: 7.02 ± 4.74 hr (mean ± SD, per FDA prescribing information). Steady state reached within ~2 days; no accumulation.",
    "Tmax: ~5 hr (median; range 3–9 hr) after a single 200 mg dose.",
    "Relative bioavailability versus IR formulation: ~88%.",
    "FOOD EFFECT (MINIMAL): High-fat meal decreases Cmax by ~9% and AUC by ~8%, and delays Tmax by ~2 hr. Sprinkled on applesauce decreases Cmax by ~10% and AUC by ~5%. All within 80–125% bioequivalence limits. FDA label: 'Administer with or without food.' The k_a_multiplier of 0.91 reflects the modest Cmax reduction; bioavailability is essentially unchanged.",
    "CYP2D6 PMs show ~21% higher Cmax and ~26% higher AUC than EMs — a modest difference that does not require dose adjustment.",
    "Viloxazine is a CYP1A2 inhibitor; contraindicated with sensitive CYP1A2 substrates (e.g. duloxetine, theophylline).",
    "Primarily metabolized by CYP2D6, UGT1A9, and UGT2B15. Major plasma metabolite: 5-hydroxyviloxazine glucuronide. ~90% excreted renally within 24 hr.",
    "Pediatric exposure (200–400 mg) is ~130–250% higher (ages 6–11) and ~60–140% higher (ages 12–17) compared to adults.",
    "Sources: Qelbree FDA prescribing information (Supernus Pharmaceuticals, revised January 2025, DailyMed setid aedf408d); Wang et al., 'Impact of a High-Fat Meal and Sprinkled Administration on the Bioavailability and Pharmacokinetics of Viloxazine Extended-Release Capsules,' Eur J Drug Metab Pharmacokinet 2022;47(1):69–79 (PMC8752548); FDA NDA 211964 integrated review.",
  ].join(" "),
};

export const nonStimulantDrugLibrary: DrugProfile[] = [
  atomoxetineIR,
  guanfacineXR,
  guanfacineIR,
  viloxazineXR,
];
