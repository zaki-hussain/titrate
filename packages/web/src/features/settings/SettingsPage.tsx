import { type CSSProperties, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card/Card";
import { Button } from "@/components/Button/Button";
import { db } from "@/db/database";
import { useEntries, useSetting } from "@/db/hooks";
import { setSetting } from "@/db/operations";
import type { WeightUnit } from "@/types/metrics";
import styles from "@/features/settings/SettingsPage.module.css";
import { ACCENT_PALETTE, applyAccentColor } from "@/features/settings/theme";

const DEFAULT_ACCENT = "#6c8cbf";
const ACCENT_KEY = "accentColor";
const WEIGHT_UNIT_KEY = "weightUnit";
const ENTRY_BYTES_ESTIMATE = 200;

export function SettingsFeaturePage() {
  const accentSetting = useSetting<string>(ACCENT_KEY);
  const weightUnitSetting = useSetting<WeightUnit>(WEIGHT_UNIT_KEY);
  const entries = useEntries();

  const [isExporting, setIsExporting] = useState(false);

  const currentAccent = accentSetting?.value ?? DEFAULT_ACCENT;
  const currentWeightUnit = weightUnitSetting?.value ?? "kg";
  const entryCount = entries.length;

  const storageEstimate = useMemo(() => estimateStorage(entryCount), [entryCount]);

  const handleAccentSelect = async (accentValue: string) => {
    applyAccentColor(accentValue);
    await setSetting(ACCENT_KEY, accentValue);
  };

  const handleWeightUnitSelect = async (unit: WeightUnit) => {
    await setSetting(WEIGHT_UNIT_KEY, unit);
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const payload = await exportAllData();
      const fileName = `titrate-export-${new Date().toISOString().slice(0, 10)}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section className={styles.page}>
      <h2 className={styles.title}>Settings</h2>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Appearance</h3>
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Accent colour</span>
          <div className={styles.accentOptions} role="radiogroup" aria-label="Accent colour">
            {ACCENT_PALETTE.map((accent) => (
              <button
                key={accent.value}
                type="button"
                className={`${styles.accentButton} ${
                  currentAccent.toLowerCase() === accent.value.toLowerCase()
                    ? styles.accentButtonActive
                    : ""
                }`}
                style={{ "--swatch-color": accent.value } as CSSProperties}
                aria-label={accent.name}
                aria-pressed={currentAccent.toLowerCase() === accent.value.toLowerCase()}
                onClick={() => void handleAccentSelect(accent.value)}
              />
            ))}
          </div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Units</h3>
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Weight unit</span>
          <div className={styles.weightControls} role="radiogroup" aria-label="Weight unit">
            {(["kg", "lbs"] as const).map((unit) => (
              <Button
                key={unit}
                variant={currentWeightUnit === unit ? "primary" : "secondary"}
                onClick={() => void handleWeightUnitSelect(unit)}
              >
                {unit}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Data</h3>
        <Button onClick={() => void handleExport()} disabled={isExporting}>
          {isExporting ? "Exporting..." : "Export JSON"}
        </Button>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Profile</h3>
        <Link className={styles.settingsLink} to="/settings/profile">
          Manage profile
        </Link>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Meals</h3>
        <Link className={styles.settingsLink} to="/settings/meals">
          Manage meal templates
        </Link>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Medications</h3>
        <Link className={styles.settingsLink} to="/settings/medications">
          Manage medications
        </Link>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>About</h3>
        <dl className={styles.aboutGrid}>
          <div className={styles.aboutRow}>
            <dt className={styles.aboutLabel}>Version</dt>
            <dd className={styles.aboutValue}>0.1.0</dd>
          </div>
          <div className={styles.aboutRow}>
            <dt className={styles.aboutLabel}>Entries</dt>
            <dd className={styles.aboutValue}>{entryCount}</dd>
          </div>
          <div className={styles.aboutRow}>
            <dt className={styles.aboutLabel}>Storage estimate</dt>
            <dd className={styles.aboutValue}>{storageEstimate}</dd>
          </div>
        </dl>
      </Card>
    </section>
  );
}

interface ExportPayload {
  exportedAt: string;
  entries: unknown[];
  metricTypes: unknown[];
  medCatalogTypes: unknown[];
  medCatalogBrands: unknown[];
  medCatalogDosages: unknown[];
  settings: unknown[];
}

async function exportAllData(): Promise<ExportPayload> {
  const [entries, metricTypes, medCatalogTypes, medCatalogBrands, medCatalogDosages, settings] =
    await Promise.all([
      db.entries.toArray(),
      db.metricTypes.toArray(),
      db.medCatalogTypes.toArray(),
      db.medCatalogBrands.toArray(),
      db.medCatalogDosages.toArray(),
      db.settings.toArray(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    entries,
    metricTypes,
    medCatalogTypes,
    medCatalogBrands,
    medCatalogDosages,
    settings,
  };
}

function estimateStorage(entryCount: number): string {
  const estimatedBytes = entryCount * ENTRY_BYTES_ESTIMATE;
  const kiloBytes = estimatedBytes / 1024;
  if (kiloBytes < 1024) {
    return `${kiloBytes.toFixed(1)} KB`;
  }

  return `${(kiloBytes / 1024).toFixed(1)} MB`;
}
