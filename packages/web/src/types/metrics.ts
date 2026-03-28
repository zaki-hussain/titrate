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

export interface NBackResult {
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
  durationMs: number;
  interrupted: boolean;
}

export interface TrailMakingResult {
  testType: "trail_making";
  part: CognitiveTestPart;
  completionTimeMs: number;
  errorCount: number;
  segmentTimesMs: number[];
  circleCount: number;
  durationMs: number;
  interrupted: boolean;
}

export interface DigitSpanResult {
  testType: "digit_span";
  mode: DigitSpanMode;
  maxSpan: number;
  totalCorrectTrials: number;
  totalTrials: number;
  startingSpan: number;
  durationMs: number;
  interrupted: boolean;
}

export interface ReactionTimeResult {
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
  durationMs: number;
  interrupted: boolean;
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
