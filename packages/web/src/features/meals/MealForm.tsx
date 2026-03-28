import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select } from "@/components/Select/Select";
import { useMealTemplates } from "@/db/hooks";
import { createEntry, createMealTemplate } from "@/db/operations";
import type { MealTemplate } from "@/types/metrics";
import {
  NUTRITION_FIELD_DEFINITIONS,
  type NutritionFieldKey,
  buildNutritionValuesFromTemplate,
  type NutritionValues,
} from "@/features/meals/nutritionFields";
import styles from "@/features/meals/MealForm.module.css";

interface MealFormErrors {
  name?: string;
  occurredAt?: string;
}

const EMPTY_NUTRITION_VALUES: NutritionValues = {
  calories: "",
  fat: "",
  saturates: "",
  carbohydrates: "",
  sugars: "",
  fibre: "",
  protein: "",
  salt: "",
};

export function MealForm() {
  const navigate = useNavigate();
  const templates = useMealTemplates();

  const templateOptions = useMemo(
    () => templates.map((template) => ({ value: template.id, label: template.name })),
    [templates],
  );

  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [nutritionOpen, setNutritionOpen] = useState(false);
  const [nutritionValues, setNutritionValues] =
    useState<NutritionValues>(EMPTY_NUTRITION_VALUES);
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [errors, setErrors] = useState<MealFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const selectedTemplate = templates.find((template) => template.id === templateId);

  const handleUseTemplate = () => {
    if (!selectedTemplate) {
      return;
    }

    setName(selectedTemplate.name);
    setNutritionValues(buildNutritionValuesFromTemplate(selectedTemplate));
    setNutritionOpen(true);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: MealFormErrors = {};
    const occurredAtTimestamp = new Date(occurredAt).getTime();
    const trimmedName = name.trim();
    if (!trimmedName) {
      nextErrors.name = "Meal name is required.";
    }
    if (!Number.isFinite(occurredAtTimestamp)) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    const nutritionData = parseNutritionValues(nutritionValues);
    if (!nutritionData.isValid) {
      return;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setIsSaving(true);
      await createEntry({
        type: "meal",
        occurredAt: occurredAtTimestamp,
        data: {
          name: trimmedName,
          templateId: templateId || undefined,
          ...nutritionData.values,
          notes: notes.trim() || undefined,
        },
      });

      if (saveAsTemplate) {
        await upsertTemplateFromMeal(trimmedName, nutritionData.values, selectedTemplate);
      }

      navigate("/");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSave(event)}>
      <Select
        label="Template (optional)"
        value={templateId}
        onChange={setTemplateId}
        options={templateOptions}
        placeholder="Select template"
      />

      <Button
        variant="secondary"
        onClick={handleUseTemplate}
        disabled={!selectedTemplate || isSaving}
      >
        Use template
      </Button>

      <Input
        label="Meal name"
        value={name}
        onChange={(next) => {
          setName(next);
          setErrors((current) => ({ ...current, name: undefined }));
        }}
        error={errors.name}
      />

      <div className={styles.nutritionSection}>
        <button
          type="button"
          className={styles.nutritionToggle}
          onClick={() => setNutritionOpen((current) => !current)}
        >
          {nutritionOpen ? "Hide nutrition details" : "Show nutrition details"}
        </button>

        {nutritionOpen ? (
          <div className={styles.nutritionFields}>
            {NUTRITION_FIELD_DEFINITIONS.map((field) => (
              <Input
                key={field.key}
                label={`${field.label} (${field.unit})`}
                type="number"
                inputMode="decimal"
                value={nutritionValues[field.key]}
                onChange={(next) =>
                  setNutritionValues((current) => ({ ...current, [field.key]: next }))
                }
                min={0}
                step={0.01}
              />
            ))}
          </div>
        ) : null}
      </div>

      <Input
        label="Time"
        type="datetime-local"
        value={occurredAt}
        onChange={(next) => {
          setOccurredAt(next);
          setErrors((current) => ({ ...current, occurredAt: undefined }));
        }}
        error={errors.occurredAt}
      />
      <p className={styles.helperText}>Defaults to now. You can edit if logging later.</p>

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="meal-notes">
          Notes (optional)
        </label>
        <textarea
          id="meal-notes"
          className={styles.notesInput}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
        />
      </div>

      <label className={styles.checkboxRow}>
        <input
          type="checkbox"
          checked={saveAsTemplate}
          onChange={(event) => setSaveAsTemplate(event.target.checked)}
          className={styles.checkboxInput}
        />
        <span className={styles.checkboxLabel}>Save as template</span>
      </label>

      <Button type="submit" fullWidth disabled={isSaving}>
        {isSaving ? "Saving..." : "Save Entry"}
      </Button>
    </form>
  );
}

async function upsertTemplateFromMeal(
  mealName: string,
  values: Partial<Record<keyof NutritionValues, number>>,
  selectedTemplate: MealTemplate | undefined,
): Promise<void> {
  if (selectedTemplate?.name === mealName) {
    return;
  }

  await createMealTemplate({
    name: mealName,
    ...values,
  });
}

function parseNutritionValues(values: NutritionValues): {
  isValid: boolean;
  values: Partial<Record<NutritionFieldKey, number>>;
} {
  const parsedValues: Partial<Record<NutritionFieldKey, number>> = {};
  for (const field of NUTRITION_FIELD_DEFINITIONS) {
    const rawValue = values[field.key].trim();
    if (!rawValue) {
      continue;
    }

    const parsed = Number.parseFloat(rawValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return { isValid: false, values: {} };
    }

    parsedValues[field.key] = parsed;
  }

  return { isValid: true, values: parsedValues };
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
