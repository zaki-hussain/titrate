import { type CSSProperties, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card/Card";
import { Button } from "@/components/Button/Button";
import { Select } from "@/components/Select/Select";
import { db } from "@/db/database";
import { useEntries, useSetting } from "@/db/hooks";
import { setSetting } from "@/db/operations";
import type { HeightUnit, WeightUnit } from "@/types/metrics";
import type { ThemeMode } from "@/types/settings";
import styles from "@/features/settings/SettingsPage.module.css";
import {
  ACCENT_PALETTE,
  applyAccentColor,
  applyThemeMode,
} from "@/features/settings/theme";

const DEFAULT_ACCENT = "#6c8cbf";
const ACCENT_KEY = "accentColor";
const WEIGHT_UNIT_KEY = "weightUnit";
const HEIGHT_UNIT_KEY = "heightUnit";
const THEME_KEY = "theme";
const ENTRY_BYTES_ESTIMATE = 200;

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const WEIGHT_UNIT_OPTIONS: Array<{ value: WeightUnit; label: string }> = [
  { value: "kg", label: "kg" },
  { value: "lbs", label: "lbs" },
];

const HEIGHT_UNIT_OPTIONS: Array<{ value: HeightUnit; label: string }> = [
  { value: "cm", label: "cm" },
  { value: "ft_in", label: "ft+in" },
];

export function SettingsFeaturePage() {
  const accentSetting = useSetting<string>(ACCENT_KEY);
  const themeSetting = useSetting<ThemeMode>(THEME_KEY);
  const weightUnitSetting = useSetting<WeightUnit>(WEIGHT_UNIT_KEY);
  const heightUnitSetting = useSetting<HeightUnit>(HEIGHT_UNIT_KEY);
  const entries = useEntries();

  const [isExporting, setIsExporting] = useState(false);

  const currentAccent = accentSetting?.value ?? DEFAULT_ACCENT;
  const currentTheme = themeSetting?.value ?? "system";
  const currentWeightUnit = weightUnitSetting?.value ?? "kg";
  const currentHeightUnit = heightUnitSetting?.value ?? "cm";
  const entryCount = entries.length;

  const storageEstimate = useMemo(() => estimateStorage(entryCount), [entryCount]);

  const handleAccentSelect = async (accentValue: string) => {
    applyAccentColor(accentValue);
    await setSetting(ACCENT_KEY, accentValue);
  };

  const handleWeightUnitSelect = async (unit: WeightUnit) => {
    await setSetting(WEIGHT_UNIT_KEY, unit);
  };

  const handleHeightUnitSelect = async (unit: HeightUnit) => {
    await setSetting(HEIGHT_UNIT_KEY, unit);
  };

  const handleThemeChange = async (mode: ThemeMode) => {
    applyThemeMode(mode);
    await setSetting(THEME_KEY, mode);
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
          <Select
            label="Theme"
            value={currentTheme}
            onChange={(value) => {
              const mode = asThemeMode(value);
              void handleThemeChange(mode);
            }}
            options={THEME_OPTIONS}
          />
        </div>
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
          <Select
            label="Weight unit"
            value={currentWeightUnit}
            onChange={(value) => {
              if (isWeightUnit(value)) {
                void handleWeightUnitSelect(value);
              }
            }}
            options={WEIGHT_UNIT_OPTIONS}
          />
        </div>
        <div className={styles.fieldRow}>
          <Select
            label="Height unit"
            value={currentHeightUnit}
            onChange={(value) => {
              if (isHeightUnit(value)) {
                void handleHeightUnitSelect(value);
              }
            }}
            options={HEIGHT_UNIT_OPTIONS}
          />
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Data</h3>
        <Button variant="ghost" onClick={() => void handleExport()} disabled={isExporting}>
          {isExporting ? "Exporting..." : "Export JSON"}
        </Button>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Data Management</h3>
        <div className={styles.dataManagementList}>
          <Link className={styles.settingsLink} to="/settings/profile">
            <span>Profile</span>
            <span className={styles.settingsChevron} aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className={styles.settingsLink} to="/settings/meals">
            <span>Meals</span>
            <span className={styles.settingsChevron} aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className={styles.settingsLink} to="/settings/medications">
            <span>Medications</span>
            <span className={styles.settingsChevron} aria-hidden="true">
              ›
            </span>
          </Link>
        </div>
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

function asThemeMode(value: string): ThemeMode {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }

  return "system";
}

function isWeightUnit(value: string): value is WeightUnit {
  return value === "kg" || value === "lbs";
}

function isHeightUnit(value: string): value is HeightUnit {
  return value === "cm" || value === "ft_in";
}
