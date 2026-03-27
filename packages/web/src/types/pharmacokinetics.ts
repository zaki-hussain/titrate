export type ReleaseType = "ir" | "xr_custom" | "xr_biphasic" | "xr_oros";

export type Molecule =
  | "atomoxetine"
  | "guanfacine"
  | "viloxazine"
  | "methylphenidate";

export interface AbsorptionPhase {
  /** Fraction of total dose absorbed in this phase (0–1). Phases should sum to 1. */
  fraction: number;
  /** Lag time before absorption begins (hours). */
  t_lag_hr: number;
  /** First-order absorption rate constant (1/hr). Omit if using t_peak_hr instead. */
  k_a?: number;
  /** Time to peak concentration for this phase (hours). Used when k_a is impractical to estimate directly. */
  t_peak_hr?: number;
}

export interface FoodEffect {
  /** Additional lag time when taken with food (hours). */
  t_lag_shift_hr: number;
  /** Multiplier applied to k_a (or effective absorption rate) when taken with food. Values <1 slow absorption. */
  k_a_multiplier: number;
  /** Change in total bioavailability with food (e.g. 1.0 = no change, 1.4 = 40% increase). */
  bioavailability_multiplier?: number;
}

export interface DrugProfile {
  /** Display name (e.g. "Strattera"). */
  brand_name: string;
  /** Snake-case identifier for programmatic use. */
  id: string;
  /** Active molecule. */
  molecule: Molecule;
  /** Formulation release mechanism. */
  release_type: ReleaseType;
  /** Elimination half-life in hours (default population). */
  t_half_hr: number;
  /** Ordered absorption phases describing the plasma concentration build-up. */
  phases: AbsorptionPhase[];
  /** Effect of food on PK parameters. */
  food_effect: FoodEffect;
  /** All commercially available dose strengths in mg. */
  available_doses_mg: number[];
  /** Citations, caveats, and metabolizer-variant notes. */
  notes: string;
}
