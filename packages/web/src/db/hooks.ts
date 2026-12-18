import Dexie from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/database";
import type {
  Drug,
  Entry,
  HeightUnit,
  MealTemplate,
  MedicationCatalogBrand,
  MedicationCatalogDosage,
  MedicationCatalogType,
  Regimen,
  WeightUnit,
} from "@/types/metrics";
import type { ProfileSettings, SettingRecord } from "@/types/settings";
import { extractSourceFromData, mergeSources } from "@/utils/sources";

export function useEntries(type?: string, from?: number, to?: number): Entry[] {
  return useLiveQuery(
    async () => {
      const rows = type
        ? await db.entries
            .where("[type+occurredAt]")
            .between(
              [type, from ?? Dexie.minKey],
              [type, to ?? Dexie.maxKey],
              true,
              true,
            )
            .toArray()
        : await db.entries
            .where("occurredAt")
            .between(from ?? Dexie.minKey, to ?? Dexie.maxKey, true, true)
            .toArray();

      return rows
        .filter((entry) => !entry.deletedAt)
        .sort((left, right) => right.occurredAt - left.occurredAt);
    },
    [type, from, to],
    [],
  );
}

export function useEntry(id: string): Entry | undefined {
  return useLiveQuery(async () => {
    const entry = await db.entries.get(id);
    if (!entry || entry.deletedAt) {
      return undefined;
    }

    return entry;
  }, [id]);
}

export function useMedCatalogTypes(): MedicationCatalogType[] {
  return useLiveQuery(
    async () => db.medCatalogTypes.orderBy("sortOrder").toArray(),
    [],
    [],
  );
}

export function useMedCatalogBrands(typeId?: string): MedicationCatalogBrand[] {
  return useLiveQuery(async () => {
    if (!typeId) {
      return [];
    }

    return db.medCatalogBrands.where("typeId").equals(typeId).sortBy("sortOrder");
  }, [typeId], []);
}

export function useMedCatalogDosages(brandId?: string): MedicationCatalogDosage[] {
  return useLiveQuery(async () => {
    if (!brandId) {
      return [];
    }

    return db.medCatalogDosages.where("brandId").equals(brandId).sortBy("sortOrder");
  }, [brandId], []);
}

export function useSetting<TValue = unknown>(
  key: string,
): SettingRecord<TValue> | undefined {
  return useLiveQuery(
    async () => (await db.settings.get(key)) as SettingRecord<TValue> | undefined,
    [key],
  );
}

export function useMealTemplates(): MealTemplate[] {
  return useLiveQuery(async () => db.mealTemplates.orderBy("name").toArray(), [], []);
}

export function useCustomDrugs(): Drug[] {
  return useLiveQuery(async () => db.customDrugs.toArray(), [], []);
}

/** Every regimen, most recently started first. */
export function useRegimens(): Regimen[] {
  return useLiveQuery(
    async () => {
      const rows = await db.regimens.toArray();
      return rows.sort((left, right) => right.startedAt - left.startedAt);
    },
    [],
    [],
  );
}

/**
 * The medication currently being taken, or undefined if none is set.
 *
 * `undefined` is also the value while the first query is in flight, so callers
 * that need to tell "not set up yet" from "still loading" should use
 * `useRegimens()` and check for an empty array.
 */
export function useActiveRegimen(): Regimen | undefined {
  return useLiveQuery(async () => {
    const open = await db.regimens
      .filter((regimen) => regimen.endedAt === undefined)
      .toArray();

    return open.sort((left, right) => right.startedAt - left.startedAt)[0];
  }, []);
}

export function useProfile(): ProfileSettings {
  return useLiveQuery(
    async () => {
      const [dateOfBirth, sex, heightUnit] = await Promise.all([
        db.settings.get("dateOfBirth"),
        db.settings.get("sex"),
        db.settings.get("heightUnit"),
      ]);

      return {
        dateOfBirth:
          typeof dateOfBirth?.value === "string" ? dateOfBirth.value : undefined,
        sex:
          sex?.value === "male" || sex?.value === "female" || sex?.value === "other"
            ? sex.value
            : undefined,
        heightUnit:
          heightUnit?.value === "cm" || heightUnit?.value === "ft_in"
            ? heightUnit.value
            : undefined,
      };
    },
    [],
    {},
  );
}

export function useGlobalUnits(): { weightUnit: WeightUnit; heightUnit: HeightUnit } {
  return useLiveQuery(
    async () => {
      const [weightUnit, heightUnit] = await Promise.all([
        db.settings.get("weightUnit"),
        db.settings.get("heightUnit"),
      ]);

      return {
        weightUnit: weightUnit?.value === "kg" || weightUnit?.value === "lbs" ? weightUnit.value : "kg",
        heightUnit: heightUnit?.value === "cm" || heightUnit?.value === "ft_in" ? heightUnit.value : "cm",
      };
    },
    [],
    { weightUnit: "kg", heightUnit: "cm" },
  );
}

export function useMeasurementSources(
  types: string[] = ["blood-pressure", "heart-rate", "weight"],
): string[] {
  const normalizedTypes = [...types].sort();
  const typeKey = normalizedTypes.join("|");

  return useLiveQuery(
    async () => {
      const rows = await db.entries.where("type").anyOf(normalizedTypes).toArray();
      const sources = rows
        .filter((entry) => !entry.deletedAt)
        .map((entry) => extractSourceFromData(entry.data))
        .filter((value): value is string => Boolean(value));

      return mergeSources(sources);
    },
    [typeKey],
    [],
  );
}
