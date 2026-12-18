import { useMemo, useState, type FormEvent } from "react";
import { Button, Card, CardHeader, ConfirmDialog, Input, PageHeader } from "@/components/ui";
import { useMealTemplates } from "@/db/hooks";
import {
  createMealTemplate,
  deleteMealTemplate,
  updateMealTemplate,
} from "@/db/operations";
import type { MealTemplate } from "@/types/metrics";
import {
  NUTRITION_FIELD_DEFINITIONS,
  getNutritionFieldLabel,
  type NutritionFieldKey,
} from "@/features/meals/nutritionFields";
import styles from "@/features/meals/MealTemplateManager.module.css";

type NutritionDraft = Partial<Record<NutritionFieldKey, string>>;

interface TemplateDraft {
  name: string;
  nutrition: NutritionDraft;
}

const EMPTY_DRAFT: TemplateDraft = {
  name: "",
  nutrition: {},
};

export function MealTemplateManager() {
  const templates = useMealTemplates();
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [draft, setDraft] = useState<TemplateDraft>(EMPTY_DRAFT);
  const [isSaving, setIsSaving] = useState(false);
  const [templateIdToDelete, setTemplateIdToDelete] = useState<string | null>(null);

  const templateToDelete = useMemo(
    () => templates.find((template) => template.id === templateIdToDelete),
    [templates, templateIdToDelete],
  );

  const startAdd = () => {
    setEditingTemplateId(null);
    setDraft(EMPTY_DRAFT);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setEditingTemplateId(null);
    setDraft(EMPTY_DRAFT);
    setIsFormOpen(false);
  };

  const startEdit = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      return;
    }

    setIsFormOpen(true);
    setEditingTemplateId(template.id);
    setDraft({
      name: template.name,
      nutrition: toNutritionDraft(template),
    });
  };

  const saveTemplate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      return;
    }

    const nutritionValues = parseNutritionDraft(draft.nutrition);
    try {
      setIsSaving(true);
      if (editingTemplateId) {
        await updateMealTemplate(editingTemplateId, {
          name,
          ...nutritionValues,
        });
      } else {
        await createMealTemplate({
          name,
          ...nutritionValues,
        });
      }
      closeForm();
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!templateIdToDelete) {
      return;
    }

    await deleteMealTemplate(templateIdToDelete);
    setTemplateIdToDelete(null);
    if (editingTemplateId === templateIdToDelete) {
      setEditingTemplateId(null);
      setDraft(EMPTY_DRAFT);
    }
  };

  return (
    <section className={styles.page}>
      <PageHeader title="Meal templates" backTo="/settings" backLabel="Settings" />

      <Card className={styles.card}>
        <CardHeader
          title="Saved templates"
          action={
            <Button variant="secondary" onClick={startAdd}>
              Add template
            </Button>
          }
        />
        {templates.length === 0 ? (
          <p className={styles.emptyText}>No templates yet.</p>
        ) : (
          <ul className={styles.templateList}>
            {templates.map((template) => (
              <li key={template.id} className={styles.templateRow}>
                <div className={styles.templateMeta}>
                  <p className={styles.templateName}>{template.name}</p>
                  <p className={styles.templateSummary}>{formatTemplateSummary(template)}</p>
                </div>
                <div className={styles.templateActions}>
                  <Button variant="secondary" onClick={() => startEdit(template.id)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setTemplateIdToDelete(template.id)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {isFormOpen ? (
      <Card className={styles.card}>
        <CardHeader title={editingTemplateId ? "Edit template" : "New template"} />
        <form className={styles.form} onSubmit={(event) => void saveTemplate(event)}>
          <Input
            label="Template name"
            value={draft.name}
            onChange={(value) => setDraft((current) => ({ ...current, name: value }))}
          />
          <div className={styles.nutritionGrid}>
            {NUTRITION_FIELD_DEFINITIONS.map((field) => (
              <Input
                key={field.key}
                label={`${field.label} (${field.unit})`}
                type="number"
                value={draft.nutrition[field.key] ?? ""}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    nutrition: { ...current.nutrition, [field.key]: value },
                  }))
                }
                min={0}
                step={0.01}
              />
            ))}
          </div>
          <div className={styles.formActions}>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : editingTemplateId ? "Save changes" : "Create template"}
            </Button>
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(templateToDelete)}
        title="Delete meal template?"
        description={
          templateToDelete
            ? `Delete template "${templateToDelete.name}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        onCancel={() => setTemplateIdToDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}

function toNutritionDraft(template: {
  [key in NutritionFieldKey]?: number;
}): NutritionDraft {
  const draft: NutritionDraft = {};
  for (const field of NUTRITION_FIELD_DEFINITIONS) {
    const value = template[field.key];
    if (typeof value === "number" && Number.isFinite(value)) {
      draft[field.key] = String(value);
    }
  }
  return draft;
}

function parseNutritionDraft(draft: NutritionDraft): Partial<Record<NutritionFieldKey, number>> {
  const parsed: Partial<Record<NutritionFieldKey, number>> = {};
  for (const field of NUTRITION_FIELD_DEFINITIONS) {
    const raw = draft[field.key];
    if (!raw) {
      continue;
    }
    const numericValue = Number.parseFloat(raw);
    if (Number.isFinite(numericValue) && numericValue >= 0) {
      parsed[field.key] = numericValue;
    }
  }
  return parsed;
}

function formatTemplateSummary(template: MealTemplate): string {
  const calories = template.calories;
  if (typeof calories === "number" && Number.isFinite(calories)) {
    return `${calories} kcal`;
  }

  const firstMacro = NUTRITION_FIELD_DEFINITIONS.find((field) => {
    const value = template[field.key];
    return typeof value === "number" && Number.isFinite(value);
  });

  if (!firstMacro) {
    return "No nutrition values";
  }

  const value = template[firstMacro.key] as number;
  return `${getNutritionFieldLabel(firstMacro.key)} ${value} ${firstMacro.unit}`;
}
