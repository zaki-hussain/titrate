import type { MealData } from "@/types/metrics";

export type NutritionFieldKey = keyof Pick<
  MealData,
  | "calories"
  | "fat"
  | "saturates"
  | "carbohydrates"
  | "sugars"
  | "fibre"
  | "protein"
  | "salt"
>;

export interface NutritionFieldDefinition {
  key: NutritionFieldKey;
  label: string;
  unit: "kcal" | "g";
}

export const NUTRITION_FIELD_DEFINITIONS: NutritionFieldDefinition[] = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "saturates", label: "Saturates", unit: "g" },
  { key: "carbohydrates", label: "Carbohydrates", unit: "g" },
  { key: "sugars", label: "Sugars", unit: "g" },
  { key: "fibre", label: "Fibre", unit: "g" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "salt", label: "Salt", unit: "g" },
];

export const NUTRITION_FIELDS = NUTRITION_FIELD_DEFINITIONS;

/**
 * The four the dashboard tracks against targets. Everything else is on the
 * packet but rarely typed in, so it sits behind a disclosure rather than
 * making every meal an eight-field form.
 */
const PRIMARY_KEYS: NutritionFieldKey[] = [
  "calories",
  "protein",
  "carbohydrates",
  "fat",
];

export const PRIMARY_NUTRITION_FIELDS = PRIMARY_KEYS.map(
  (key) => NUTRITION_FIELD_DEFINITIONS.find((field) => field.key === key)!,
);

export const SECONDARY_NUTRITION_FIELDS = NUTRITION_FIELD_DEFINITIONS.filter(
  (field) => !PRIMARY_KEYS.includes(field.key),
);

export type NutritionValues = Record<NutritionFieldKey, string>;

export function buildNutritionValuesFromTemplate(
  template: Partial<Record<NutritionFieldKey, unknown>>,
): NutritionValues {
  const values = {} as NutritionValues;

  for (const field of NUTRITION_FIELD_DEFINITIONS) {
    const raw = template[field.key];
    values[field.key] =
      typeof raw === "number" && Number.isFinite(raw) ? String(raw) : "";
  }

  return values;
}

export function getNutritionFieldLabel(key: NutritionFieldKey): string {
  return (
    NUTRITION_FIELD_DEFINITIONS.find((field) => field.key === key)?.label ?? key
  );
}
