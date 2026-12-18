import Dexie, { type Table } from "dexie";
import type {
  Drug,
  Entry,
  MealTemplate,
  MedicationCatalogBrand,
  MedicationCatalogDosage,
  MedicationCatalogType,
  MetricTypeDefinition,
  Regimen,
} from "@/types/metrics";
import type { SettingRecord } from "@/types/settings";

export class TitrateDatabase extends Dexie {
  entries!: Table<Entry, string>;
  metricTypes!: Table<MetricTypeDefinition, string>;
  medCatalogTypes!: Table<MedicationCatalogType, string>;
  medCatalogBrands!: Table<MedicationCatalogBrand, string>;
  medCatalogDosages!: Table<MedicationCatalogDosage, string>;
  customDrugs!: Table<Drug, string>;
  mealTemplates!: Table<MealTemplate, string>;
  regimens!: Table<Regimen, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super("titrate");

    this.version(1).stores({
      entries: "id, type, occurredAt, [type+occurredAt], createdAt, updatedAt",
      metricTypes: "id, builtIn",
      medCatalogTypes: "id, sortOrder",
      medCatalogBrands: "id, typeId, sortOrder",
      medCatalogDosages: "id, brandId, sortOrder",
      settings: "key",
    });

    this.version(2).stores({
      entries: "id, type, occurredAt, [type+occurredAt], createdAt, updatedAt",
      metricTypes: "id, builtIn",
      medCatalogTypes: "id, sortOrder",
      medCatalogBrands: "id, typeId, sortOrder",
      medCatalogDosages: "id, brandId, sortOrder",
      customDrugs: "id, molecule, releaseType",
      mealTemplates: "id, name",
      settings: "key",
    });

    // v3 adds regimens: the dated record of which drug and dose is current.
    this.version(3).stores({
      entries: "id, type, occurredAt, [type+occurredAt], createdAt, updatedAt",
      metricTypes: "id, builtIn",
      medCatalogTypes: "id, sortOrder",
      medCatalogBrands: "id, typeId, sortOrder",
      medCatalogDosages: "id, brandId, sortOrder",
      customDrugs: "id, molecule, releaseType",
      mealTemplates: "id, name",
      regimens: "id, drugId, startedAt",
      settings: "key",
    });
  }
}

export const db = new TitrateDatabase();

export async function requestPersistentStorage(): Promise<boolean> {
  if (!("storage" in navigator) || typeof navigator.storage.persist !== "function") {
    return false;
  }

  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
