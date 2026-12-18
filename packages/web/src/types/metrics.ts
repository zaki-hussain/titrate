export type OccurredAtPrecision = "exact" | "approximate" | "estimated";

export type MedicationDoseUnit = string;

export type MedicationRoute =
  | "oral"
  | "sublingual"
  | "topical"
  | "inhaled"
  | "injection"
  | "other";

export type BloodPressureArm = "left" | "right";

export type BloodPressurePosition = "sitting" | "standing" | "lying";

export type WeightUnit = "kg" | "lbs";
export type HeightUnit = "cm" | "ft_in";
export type HeightSource = "manual" | "api" | "device";

export type CognitiveTestType =
  | "n_back"
  | "trail_making"
  | "digit_span"
  | "reaction_time";

export type CognitiveTestPart = "A" | "B";
export type DigitSpanMode = "forward" | "backward";
export type ReactionTimeMode = "simple" | "choice";

export interface MedicationData {
  drugName: string;
  brand: string;
  dose: number;
  doseUnit: MedicationDoseUnit;
  route?: MedicationRoute;
  drugId?: string;
  withFood?: boolean;
  referencePeak?: number;
  notes?: string;
  // Backward-compatibility for historical entries written before the rename to "drugName".
  medicationType?: string;
}

export interface BloodPressureData {
  systolic: number;
  diastolic: number;
  pulse?: number;
  pulseEntryId?: string;
  source?: string;
  arm?: BloodPressureArm;
  position?: BloodPressurePosition;
  notes?: string;
}

export interface HeartRateData {
  bpm: number;
  source?: string;
  notes?: string;
}

export interface WeightData {
  value: number;
  unit: WeightUnit;
  source?: string;
  notes?: string;
}

export interface HeightData {
  value: number;
  unit: HeightUnit;
  source: HeightSource;
  notes?: string;
}

export interface MealData {
  name: string;
  templateId?: string;
  calories?: number;
  fat?: number;
  saturates?: number;
  carbohydrates?: number;
  sugars?: number;
  fibre?: number;
  protein?: number;
  salt?: number;
  notes?: string;
}

export interface NoteData {
  text: string;
  tags?: string[];
}

/** Fields recorded for every cognitive test session. */
export interface CognitiveTestBase {
  durationMs: number;
  /** The tab was hidden at some point during the session. */
  interrupted: boolean;
  /**
   * Device and browser the session ran on. Reaction times are not comparable
   * across devices, so a comparison that spans two of them is misleading; this
   * lets the trends view say so rather than quietly mixing them.
   */
  platform?: string;
  /** Minutes since the most recent logged dose, for dose-response timing. */
  minutesSinceDose?: number;
}

export interface NBackResult extends CognitiveTestBase {
  testType: "n_back";
  nLevel: number;
  dPrime: number;
  accuracy: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  meanHitRtMs: number;
  trialCount: number;
  sequenceLength: number;
}

export interface TrailMakingResult extends CognitiveTestBase {
  testType: "trail_making";
  part: CognitiveTestPart;
  completionTimeMs: number;
  errorCount: number;
  segmentTimesMs: number[];
  circleCount: number;
}

export interface DigitSpanResult extends CognitiveTestBase {
  testType: "digit_span";
  mode: DigitSpanMode;
  maxSpan: number;
  totalCorrectTrials: number;
  totalTrials: number;
  startingSpan: number;
}

export interface ReactionTimeResult extends CognitiveTestBase {
  testType: "reaction_time";
  mode: ReactionTimeMode;
  medianRtMs: number;
  meanRtMs: number;
  sdRtMs: number;
  cv: number;
  fastestRtMs: number;
  slowestRtMs: number;
  validTrialCount: number;
  anticipationCount: number;
  lapseCount: number;
  falseAlarmCount: number;
  accuracy?: number;
  trialRts: number[];
  /**
   * Mean of 1000/RT, in responses per second. The standard primary outcome for
   * vigilance: unlike mean RT it is not dominated by a handful of slow trials,
   * so it reflects the whole distribution.
   *
   * Optional because sessions recorded before this was added do not have it.
   */
  meanInverseRt?: number;
  /** Mean 1000/RT over the slowest 10% of trials — the lapse-domain measure. */
  slowestDecileInverseRt?: number;
  /** The cutoff above which a response counted as a lapse. */
  lapseThresholdMs?: number;
  /** 0–100: share of stimuli answered without a lapse or false start. */
  performanceScore?: number;
}

export type CognitiveTestData =
  | NBackResult
  | TrailMakingResult
  | DigitSpanResult
  | ReactionTimeResult;

export interface MealTemplate {
  id: string;
  name: string;
  calories?: number;
  fat?: number;
  saturates?: number;
  carbohydrates?: number;
  sugars?: number;
  fibre?: number;
  protein?: number;
  salt?: number;
  createdAt: number;
  updatedAt: number;
}

export type Molecule =
  | "methylphenidate"
  | "dexmethylphenidate"
  | "d_amphetamine"
  | "mixed_amphetamine_salts"
  | "lisdexamfetamine"
  | "atomoxetine"
  | "guanfacine"
  | "viloxazine"
  | "other";

export type ReleaseType =
  | "ir"
  | "xr_biphasic"
  | "xr_oros"
  | "xr_prodrug"
  | "xr_custom";

export interface Phase {
  fraction: number;
  tLagHr: number;
  kA: number;
}

export interface FoodEffect {
  tLagShiftHr: number;
  kAMultiplier: number;
}

export interface Drug {
  id: string;
  name: string;
  molecule: Molecule;
  releaseType: ReleaseType;
  isCustom: boolean;
  tHalfHr: number;
  phases: Phase[];
  foodEffect: FoodEffect;
  availableDoses: number[];
  notes: string;
}

/**
 * One period of taking a particular drug at a particular dose.
 *
 * Titration means changing dose or switching drug, so a regimen is never
 * edited in place to record a change: the current one is closed with `endedAt`
 * and a new one opened. That keeps a dated history of what was being taken
 * when, which is what any later analysis of the entries needs. Exactly one
 * regimen is open (no `endedAt`) at a time — that is the current medication.
 */
export interface Regimen {
  id: string;
  /** Drug profile id, from the built-in library or a custom profile. */
  drugId: string;
  doseMg: number;
  /** Planned dose times as local "HH:MM". Empty means as-needed. */
  scheduleTimes: string[];
  /** Whether doses are normally taken with food (seeds the log form). */
  withFood: boolean;
  startedAt: number;
  /** Set when the regimen is stopped or switched away from. */
  endedAt?: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Entry {
  id: string;
  type: string;
  occurredAt: number;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number;
  occurredAtPrecision?: OccurredAtPrecision;
  data: Record<string, unknown>;
}

export type MedicationEntry = Omit<Entry, "type" | "data"> & {
  type: "medication";
  data: MedicationData;
};

export type BloodPressureEntry = Omit<Entry, "type" | "data"> & {
  type: "blood-pressure";
  data: BloodPressureData;
};

export type HeartRateEntry = Omit<Entry, "type" | "data"> & {
  type: "heart-rate";
  data: HeartRateData;
};

export type WeightEntry = Omit<Entry, "type" | "data"> & {
  type: "weight";
  data: WeightData;
};

export type HeightEntry = Omit<Entry, "type" | "data"> & {
  type: "height";
  data: HeightData;
};

export type CognitiveTestEntry = Omit<Entry, "type" | "data"> & {
  type: "cognitive-test";
  data: CognitiveTestData;
};

export type MealEntry = Omit<Entry, "type" | "data"> & {
  type: "meal";
  data: MealData;
};

export type NoteEntry = Omit<Entry, "type" | "data"> & {
  type: "note";
  data: NoteData;
};

export type CustomMetricEntry = Omit<Entry, "data"> & {
  type: string;
  data: Record<string, unknown>;
};

export type MetricEntry =
  | MedicationEntry
  | BloodPressureEntry
  | HeartRateEntry
  | WeightEntry
  | HeightEntry
  | CognitiveTestEntry
  | MealEntry
  | NoteEntry
  | CustomMetricEntry;

export type FieldType = "number" | "text" | "enum" | "datetime" | "boolean";

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  unit?: string;
  enumValues?: string[];
  defaultValue?: unknown;
  min?: number;
  max?: number;
}

export interface MetricTypeDefinition {
  id: string;
  name: string;
  icon: string;
  builtIn: boolean;
  fields: FieldDefinition[];
  createdAt: number;
}

export interface MedicationCatalogType {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: number;
}

export interface MedicationCatalogBrand {
  id: string;
  typeId: string;
  name: string;
  doseUnit?: MedicationDoseUnit;
  defaultRoute?: MedicationRoute;
  sortOrder: number;
  createdAt: number;
}

export interface MedicationCatalogDosage {
  id: string;
  brandId: string;
  dose: number;
  unit: MedicationDoseUnit;
  sortOrder: number;
  createdAt: number;
}
