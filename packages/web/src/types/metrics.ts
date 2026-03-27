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

export interface MedicationData {
  drugName: string;
  brand: string;
  dose: number;
  doseUnit: MedicationDoseUnit;
  route?: MedicationRoute;
  notes?: string;
  // Backward-compatibility for historical entries written before the rename to "drugName".
  medicationType?: string;
}

export interface BloodPressureData {
  systolic: number;
  diastolic: number;
  pulse?: number;
  arm?: BloodPressureArm;
  position?: BloodPressurePosition;
  notes?: string;
}

export interface WeightData {
  value: number;
  unit: WeightUnit;
  notes?: string;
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

export type WeightEntry = Omit<Entry, "type" | "data"> & {
  type: "weight";
  data: WeightData;
};

export type CustomMetricEntry = Omit<Entry, "data"> & {
  type: string;
  data: Record<string, unknown>;
};

export type MetricEntry =
  | MedicationEntry
  | BloodPressureEntry
  | WeightEntry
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
