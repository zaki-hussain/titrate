import { type CSSProperties, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  Download,
  Pill,
  User,
  UtensilsCrossed,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  PageHeader,
  SegmentedControl,
  StatList,
  StatRow,
} from "@/components/ui";
import { db } from "@/db/database";
import { useEntries, useSetting } from "@/db/hooks";
import { setSetting } from "@/db/operations";
import type { HeightUnit, WeightUnit } from "@/types/metrics";
import type { ThemeMode } from "@/types/settings";
import {
  ACCENT_PALETTE,
  applyAccentColor,
  applyThemeMode,
} from "@/features/settings/theme";
import styles from "@/features/settings/SettingsPage.module.css";

const DEFAULT_ACCENT = "#6c8cbf";
const APP_VERSION = "0.1.0";

const NAV_LINKS = [
  {
    to: "/settings/medications",
    label: "Medication",
    meta: "Current course and titration history",
    Icon: Pill,
  },
  {
    to: "/settings/profile",
    label: "Profile",
    meta: "Date of birth, sex, nutrition targets",
    Icon: User,
  },
  {
    to: "/settings/meals",
    label: "Meal templates",
    meta: "Saved meals for faster logging",
    Icon: UtensilsCrossed,
  },
];

export function SettingsPage() {
  const accent = useSetting<string>("accentColor")?.value ?? DEFAULT_ACCENT;
  const theme = useSetting<ThemeMode>("theme")?.value ?? "system";
  const weightUnit = useSetting<WeightUnit>("weightUnit")?.value ?? "kg";
  const heightUnit = useSetting<HeightUnit>("heightUnit")?.value ?? "cm";
  const entries = useEntries();

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const payload = await exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `titrate-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Settings" />

      <Card padding="none">
        <nav className={styles.navList}>
          {NAV_LINKS.map(({ to, label, meta, Icon }) => (
            <Link key={to} to={to} className={styles.navRow}>
              <Icon size={18} aria-hidden="true" className={styles.navIcon} />
              <span className={styles.navText}>
                <span className={styles.navLabel}>{label}</span>
                <span className={styles.navMeta}>{meta}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className={styles.navChevron} />
            </Link>
          ))}
        </nav>
      </Card>

      <Card>
        <CardHeader title="Appearance" />
        <div className={styles.fields}>
          <SegmentedControl
            label="Theme"
            value={theme}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={(value) => {
              applyThemeMode(value);
              void setSetting("theme", value);
            }}
            className={styles.toggle}
          />

          <div className={styles.accentField}>
            <span className={styles.fieldLabel}>Accent</span>
            <div className={styles.accents} role="radiogroup" aria-label="Accent colour">
              {ACCENT_PALETTE.map((option) => {
                const isActive =
                  accent.toLowerCase() === option.value.toLowerCase();
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    aria-label={option.name}
                    title={option.name}
                    className={`${styles.accent} ${isActive ? styles.accentActive : ""}`}
                    style={{ "--swatch": option.value } as CSSProperties}
                    onClick={() => {
                      applyAccentColor(option.value);
                      void setSetting("accentColor", option.value);
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Units" />
        <div className={styles.fields}>
          <SegmentedControl
            label="Weight"
            value={weightUnit}
            options={[
              { value: "kg", label: "Kilograms" },
              { value: "lbs", label: "Pounds" },
            ]}
            onChange={(value) => void setSetting("weightUnit", value)}
            className={styles.toggle}
          />
          <SegmentedControl
            label="Height"
            value={heightUnit}
            options={[
              { value: "cm", label: "Centimetres" },
              { value: "ft_in", label: "Feet & inches" },
            ]}
            onChange={(value) => void setSetting("heightUnit", value)}
            className={styles.toggle}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Data"
          meta="Stored on this device only"
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={15} />}
              disabled={isExporting}
              onClick={() => void handleExport()}
            >
              {isExporting ? "Exporting…" : "Export"}
            </Button>
          }
        />
        <StatList>
          <StatRow label="Entries" value={String(entries.length)} />
          <StatRow label="Version" value={APP_VERSION} />
        </StatList>
      </Card>
    </div>
  );
}

interface ExportPayload {
  exportedAt: string;
  version: string;
  entries: unknown[];
  regimens: unknown[];
  customDrugs: unknown[];
  mealTemplates: unknown[];
  metricTypes: unknown[];
  medCatalogTypes: unknown[];
  medCatalogBrands: unknown[];
  medCatalogDosages: unknown[];
  settings: unknown[];
}

/** Everything in the database, as the backup and portability mechanism. */
async function exportAllData(): Promise<ExportPayload> {
  const [
    entries,
    regimens,
    customDrugs,
    mealTemplates,
    metricTypes,
    medCatalogTypes,
    medCatalogBrands,
    medCatalogDosages,
    settings,
  ] = await Promise.all([
    db.entries.toArray(),
    db.regimens.toArray(),
    db.customDrugs.toArray(),
    db.mealTemplates.toArray(),
    db.metricTypes.toArray(),
    db.medCatalogTypes.toArray(),
    db.medCatalogBrands.toArray(),
    db.medCatalogDosages.toArray(),
    db.settings.toArray(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: APP_VERSION,
    entries,
    regimens,
    customDrugs,
    mealTemplates,
    metricTypes,
    medCatalogTypes,
    medCatalogBrands,
    medCatalogDosages,
    settings,
  };
}
