import { v4 as uuidv4 } from "uuid";
import { db } from "@/db/database";
import type {
  Drug,
  Entry,
  MealTemplate,
  MedicationCatalogBrand,
  MedicationCatalogDosage,
  MedicationCatalogType,
  MedicationDoseUnit,
  MedicationRoute,
  Regimen,
} from "@/types/metrics";
import type { ProfileSettings, SettingRecord } from "@/types/settings";

type NewEntryInput = Omit<Entry, "id" | "createdAt" | "updatedAt">;
type EntryUpdateInput = Partial<Omit<Entry, "id" | "createdAt">>;
type NewMealTemplateInput = Omit<MealTemplate, "id" | "createdAt" | "updatedAt">;
type MealTemplateUpdateInput = Partial<Omit<MealTemplate, "id" | "createdAt">>;
type NewCustomDrugInput = Omit<Drug, "id" | "isCustom">;
type CustomDrugUpdateInput = Partial<Omit<Drug, "id" | "isCustom">>;
type PulseSyncUpdate = {
  bpm?: number;
  occurredAt?: number;
  source?: string | null;
};

export async function createEntry(input: NewEntryInput): Promise<Entry> {
  const now = Date.now();
  const entry: Entry = {
    ...input,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.entries.add(entry);
  return entry;
}

export async function updateEntry(
  id: string,
  changes: EntryUpdateInput,
): Promise<void> {
  await db.entries.update(id, {
    ...changes,
    updatedAt: Date.now(),
  });
}

export async function deleteEntry(id: string): Promise<void> {
  const now = Date.now();
  await db.entries.update(id, {
    deletedAt: now,
    updatedAt: now,
  });
}

export async function createMedType(name: string): Promise<MedicationCatalogType> {
  const sortOrder = await nextSortOrder(db.medCatalogTypes.toCollection());
  const medType: MedicationCatalogType = {
    id: uuidv4(),
    name,
    sortOrder,
    createdAt: Date.now(),
  };

  await db.medCatalogTypes.add(medType);
  return medType;
}

export async function createMedBrand(
  typeId: string,
  name: string,
  defaultRoute?: MedicationRoute,
  doseUnit?: MedicationDoseUnit,
): Promise<MedicationCatalogBrand> {
  const sortOrder = await nextSortOrder(
    db.medCatalogBrands.where("typeId").equals(typeId),
  );
  const brand: MedicationCatalogBrand = {
    id: uuidv4(),
    typeId,
    name,
    defaultRoute,
    doseUnit,
    sortOrder,
    createdAt: Date.now(),
  };

  await db.medCatalogBrands.add(brand);
  return brand;
}

export async function createMedDosage(
  brandId: string,
  dose: number,
  unit: MedicationDoseUnit,
): Promise<MedicationCatalogDosage> {
  const normalizedUnit = unit.trim();
  if (!normalizedUnit) {
    throw new Error("Dosage unit is required.");
  }

  const existingBrandDosage = await db.medCatalogDosages
    .where("brandId")
    .equals(brandId)
    .first();

  const sortOrder = await nextSortOrder(
    db.medCatalogDosages.where("brandId").equals(brandId),
  );
  const dosage: MedicationCatalogDosage = {
    id: uuidv4(),
    brandId,
    dose,
    unit: existingBrandDosage?.unit ?? normalizedUnit,
    sortOrder,
    createdAt: Date.now(),
  };

  await db.medCatalogDosages.add(dosage);
  return dosage;
}

export async function updateMedType(id: string, name: string): Promise<void> {
  await db.medCatalogTypes.update(id, { name });
}

export async function updateMedBrand(
  id: string,
  name: string,
  defaultRoute?: MedicationRoute,
  doseUnit?: MedicationDoseUnit,
): Promise<void> {
  await db.medCatalogBrands.update(id, { name, defaultRoute, doseUnit });
}

export async function updateMedDosage(
  id: string,
  dose: number,
  unit: MedicationDoseUnit,
): Promise<void> {
  const normalizedUnit = unit.trim();
  if (!normalizedUnit) {
    throw new Error("Dosage unit is required.");
  }

  const dosage = await db.medCatalogDosages.get(id);
  if (!dosage) {
    return;
  }

  await db.transaction("rw", db.medCatalogDosages, async () => {
    await db.medCatalogDosages.update(id, { dose, unit: normalizedUnit });
    await db.medCatalogDosages
      .where("brandId")
      .equals(dosage.brandId)
      .modify({ unit: normalizedUnit });
  });
}

export async function deleteMedType(id: string): Promise<void> {
  await db.transaction(
    "rw",
    db.medCatalogTypes,
    db.medCatalogBrands,
    db.medCatalogDosages,
    async () => {
      const brandIds = (
        await db.medCatalogBrands.where("typeId").equals(id).toArray()
      ).map((brand) => brand.id);

      if (brandIds.length > 0) {
        await db.medCatalogDosages
          .where("brandId")
          .anyOf(brandIds)
          .delete();
      }

      await db.medCatalogBrands.where("typeId").equals(id).delete();
      await db.medCatalogTypes.delete(id);
    },
  );
}

export async function deleteMedBrand(id: string): Promise<void> {
  await db.transaction("rw", db.medCatalogBrands, db.medCatalogDosages, async () => {
    await db.medCatalogDosages.where("brandId").equals(id).delete();
    await db.medCatalogBrands.delete(id);
  });
}

export async function deleteMedDosage(id: string): Promise<void> {
  await db.medCatalogDosages.delete(id);
}

export async function setSetting<TValue>(
  key: string,
  value: TValue,
): Promise<SettingRecord<TValue>> {
  const record: SettingRecord<TValue> = { key, value };
  await db.settings.put(record);
  return record;
}

export async function getSetting<TValue>(
  key: string,
): Promise<TValue | undefined> {
  const record = (await db.settings.get(key)) as SettingRecord<TValue> | undefined;
  return record?.value;
}

export async function createMealTemplate(
  input: NewMealTemplateInput,
): Promise<MealTemplate> {
  const now = Date.now();
  const template: MealTemplate = {
    ...input,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.mealTemplates.add(template);
  return template;
}

export async function updateMealTemplate(
  id: string,
  changes: MealTemplateUpdateInput,
): Promise<void> {
  await db.mealTemplates.update(id, {
    ...changes,
    updatedAt: Date.now(),
  });
}

export async function deleteMealTemplate(id: string): Promise<void> {
  await db.mealTemplates.delete(id);
}

type NewRegimenInput = Omit<
  Regimen,
  "id" | "createdAt" | "updatedAt" | "endedAt"
>;
type RegimenUpdateInput = Partial<Omit<Regimen, "id" | "createdAt">>;

/**
 * Opens a new regimen and closes whichever one was open.
 *
 * The outgoing regimen ends at the moment the new one starts, so the history
 * has no gap and no overlap. Both writes happen in one transaction: there must
 * never be two open regimens, because "what am I currently taking" has one
 * answer.
 */
export async function startRegimen(input: NewRegimenInput): Promise<Regimen> {
  const now = Date.now();
  const regimen: Regimen = {
    ...input,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction("rw", db.regimens, async () => {
    const open = await db.regimens
      .filter((candidate) => candidate.endedAt === undefined)
      .toArray();

    await Promise.all(
      open.map((candidate) =>
        db.regimens.update(candidate.id, {
          // Guard against a backdated start closing a regimen before it began.
          endedAt: Math.max(candidate.startedAt, regimen.startedAt),
          updatedAt: now,
        }),
      ),
    );

    await db.regimens.add(regimen);
  });

  return regimen;
}

/** Stops the regimen without starting a replacement. */
export async function endRegimen(
  id: string,
  endedAt = Date.now(),
): Promise<void> {
  const regimen = await db.regimens.get(id);
  if (!regimen) {
    return;
  }

  await db.regimens.update(id, {
    endedAt: Math.max(regimen.startedAt, endedAt),
    updatedAt: Date.now(),
  });
}

/** Reopens a regimen, closing any other that is open. */
export async function resumeRegimen(id: string): Promise<void> {
  const now = Date.now();

  await db.transaction("rw", db.regimens, async () => {
    const open = await db.regimens
      .filter((candidate) => candidate.endedAt === undefined && candidate.id !== id)
      .toArray();

    await Promise.all(
      open.map((candidate) =>
        db.regimens.update(candidate.id, { endedAt: now, updatedAt: now }),
      ),
    );

    await db.regimens.update(id, { endedAt: undefined, updatedAt: now });
  });
}

/** Corrects a recorded regimen without creating a new period. */
export async function updateRegimen(
  id: string,
  changes: RegimenUpdateInput,
): Promise<void> {
  await db.regimens.update(id, { ...changes, updatedAt: Date.now() });
}

export async function deleteRegimen(id: string): Promise<void> {
  await db.regimens.delete(id);
}

export async function createCustomDrug(input: NewCustomDrugInput): Promise<Drug> {
  const customDrug: Drug = {
    ...input,
    id: uuidv4(),
    isCustom: true,
  };

  await db.customDrugs.add(customDrug);
  return customDrug;
}

export async function updateCustomDrug(
  id: string,
  changes: CustomDrugUpdateInput,
): Promise<void> {
  await db.customDrugs.update(id, changes);
}

export async function deleteCustomDrug(id: string): Promise<void> {
  await db.customDrugs.delete(id);
}

async function getBloodPressureEntriesByPulseEntryId(pulseEntryId: string): Promise<Entry[]> {
  const entries = await db.entries.where("type").equals("blood-pressure").toArray();
  return entries.filter((entry) => {
    if (entry.deletedAt) {
      return false;
    }
    const data = entry.data as Record<string, unknown>;
    return typeof data.pulseEntryId === "string" && data.pulseEntryId === pulseEntryId;
  });
}

export async function syncBloodPressurePulseFromHeartRate(
  pulseEntryId: string,
  update: PulseSyncUpdate,
): Promise<void> {
  const entries = await getBloodPressureEntriesByPulseEntryId(pulseEntryId);
  await Promise.all(
    entries.map((entry) => {
      const data = entry.data as Record<string, unknown>;
      const currentSource = typeof data.source === "string" ? data.source : undefined;
      const nextSource =
        update.source === null ? undefined : update.source ?? currentSource;
      return updateEntry(entry.id, {
        occurredAt: update.occurredAt ?? entry.occurredAt,
        data: {
          ...data,
          pulse: update.bpm ?? data.pulse,
          pulseEntryId,
          source: nextSource,
        },
      });
    }),
  );
}

export async function removePulseLink(pulseEntryId: string): Promise<void> {
  const entries = await getBloodPressureEntriesByPulseEntryId(pulseEntryId);
  await Promise.all(
    entries.map((entry) => {
      const data = { ...(entry.data as Record<string, unknown>) };
      delete data.pulse;
      delete data.pulseEntryId;
      return updateEntry(entry.id, {
        data,
      });
    }),
  );
}

export async function setProfileField<TKey extends keyof ProfileSettings>(
  key: TKey,
  value: ProfileSettings[TKey],
): Promise<SettingRecord<ProfileSettings[TKey]>> {
  return setSetting<ProfileSettings[TKey]>(key, value);
}

async function nextSortOrder<
  T extends { sortOrder: number },
>(collection: {
  toArray: () => Promise<T[]>;
}): Promise<number> {
  const items = await collection.toArray();
  if (items.length === 0) {
    return 0;
  }

  return Math.max(...items.map((item) => item.sortOrder)) + 1;
}
