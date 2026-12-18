import {
  formatHeightFromInches,
  formatWeightForUnit,
  type HeightDisplayUnit,
} from "@/features/settings/measurement";
import {
  asNumber,
  asWeightUnit,
  getDisplayValue,
  getMedicationDrugName,
  getString,
  joinTags,
} from "@/pages/entryDetail/values";
import styles from "@/pages/EntryDetailPage.module.css";

export function renderReadOnlyFields(entry: {
  type: string;
  data: Record<string, unknown>;
}, globalUnits: { weightUnit: "kg" | "lbs"; heightUnit: HeightDisplayUnit }) {
  if (entry.type === "medication") {
    const record = entry.data;
    const rows = [
      ["Molecule", getMedicationDrugName(record)],
      ["Formulation", getString(record.brand)],
      [
        "Dose",
        `${getDisplayValue(record.dose)} ${getString(record.doseUnit) || ""}`.trim(),
      ],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Medication</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "blood-pressure") {
    const record = entry.data;
    const rows = [
      ["Systolic", getDisplayValue(record.systolic)],
      ["Diastolic", getDisplayValue(record.diastolic)],
      ["Pulse", getDisplayValue(record.pulse) || "—"],
      ["Source", getString(record.source) || "—"],
      ["Arm", getString(record.arm) || "—"],
      ["Position", getString(record.position) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Blood pressure</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "heart-rate") {
    const record = entry.data;
    const rows = [
      [
        "Heart rate",
        getDisplayValue(record.bpm)
          ? `${getDisplayValue(record.bpm)} bpm`
          : "—",
      ],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Heart rate</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "weight") {
    const record = entry.data;
    const storedValue = asNumber(record.value);
    const storedUnit = asWeightUnit(record.unit);
    const displayWeight =
      storedValue !== undefined && storedUnit
        ? `${formatWeightForUnit(storedValue, storedUnit, globalUnits.weightUnit)} ${
            globalUnits.weightUnit
          }`
        : "—";
    const rows = [
      ["Weight", displayWeight],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Weight</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "height") {
    const record = entry.data;
    const inches = asNumber(record.value);
    const rows = [
      [
        "Height",
        inches !== undefined ? formatHeightFromInches(inches, globalUnits.heightUnit) : "—",
      ],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Height</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "note") {
    const record = entry.data;
    const text = getString(record.text);
    const tags = joinTags(record.tags);
    const rows = [
      ["Text", text || "—"],
      ["Tags", tags || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Note</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  return <p className={styles.emptyText}>Unsupported entry type.</p>;
}
