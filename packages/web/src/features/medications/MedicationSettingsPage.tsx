import { useMemo, useState } from "react";
import { ChevronRight, Pencil, Pill, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Sheet,
  StatList,
  StatRow,
} from "@/components/ui";
import { useCustomDrugs, useEntries, useRegimens } from "@/db/hooks";
import {
  endRegimen,
  resumeRegimen,
  startRegimen,
  updateRegimen,
} from "@/db/operations";
import {
  RegimenForm,
  type RegimenFormValue,
} from "@/features/medications/RegimenForm";
import {
  describeSchedule,
  formatDose,
  formatReleaseTypeLabel,
  readMedication,
} from "@/features/medications/medication";
import { getAllDrugs } from "@/data/drug-library";
import type { Drug, Regimen } from "@/types/metrics";
import { formatDate, formatDuration } from "@/utils/time";
import styles from "./MedicationSettingsPage.module.css";

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; regimen: Regimen }
  | { kind: "stop"; regimen: Regimen }
  | null;

function formatDoseCount(count: number): string {
  return `${count} ${count === 1 ? "dose" : "doses"}`;
}

export function MedicationSettingsPage() {
  const regimens = useRegimens();
  const customDrugs = useCustomDrugs();
  const medicationEntries = useEntries("medication");
  const [dialog, setDialog] = useState<Dialog>(null);

  const drugsById = useMemo(() => {
    const map = new Map<string, Drug>();
    for (const drug of getAllDrugs(customDrugs)) {
      map.set(drug.id, drug);
    }
    return map;
  }, [customDrugs]);

  const active = regimens.find((regimen) => regimen.endedAt === undefined);
  const past = regimens.filter((regimen) => regimen.endedAt !== undefined);

  /** Doses logged while each regimen was in force. */
  const doseCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const regimen of regimens) {
      const end = regimen.endedAt ?? Number.POSITIVE_INFINITY;
      const count = medicationEntries.filter(
        (entry) =>
          entry.occurredAt >= regimen.startedAt &&
          entry.occurredAt < end &&
          readMedication(entry)?.drugId === regimen.drugId,
      ).length;
      counts.set(regimen.id, count);
    }
    return counts;
  }, [medicationEntries, regimens]);

  const handleAdd = async (value: RegimenFormValue) => {
    await startRegimen(value);
    setDialog(null);
  };

  const handleEdit = async (regimen: Regimen, value: RegimenFormValue) => {
    await updateRegimen(regimen.id, value);
    setDialog(null);
  };

  const handleStop = async (regimen: Regimen) => {
    await endRegimen(regimen.id);
    setDialog(null);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Medication"
        backTo="/settings"
        backLabel="Settings"
        action={
          // With nothing set up the empty state already offers this, so the
          // header button would be a second copy of the same action.
          active ? (
            <Button
              size="sm"
              icon={<Plus size={16} />}
              onClick={() => setDialog({ kind: "add" })}
            >
              Switch
            </Button>
          ) : undefined
        }
      />

      {active ? (
        <Card padding="lg">
          <CardHeader
            title={drugsById.get(active.drugId)?.name ?? "Unknown profile"}
            meta={
              drugsById.get(active.drugId)
                ? formatReleaseTypeLabel(drugsById.get(active.drugId)!.releaseType)
                : "Profile no longer available"
            }
            action={<Badge tone="success">Current</Badge>}
          />
          <StatList>
            <StatRow label="Dose" value={formatDose(active.doseMg)} />
            <StatRow label="Times" value={describeSchedule(active.scheduleTimes)} />
            <StatRow label="With food" value={active.withFood ? "Yes" : "No"} />
            <StatRow
              label="Started"
              value={formatDate(active.startedAt)}
              meta={formatDuration(Date.now() - active.startedAt)}
            />
            <StatRow
              label="Doses logged"
              value={String(doseCounts.get(active.id) ?? 0)}
            />
          </StatList>
          {active.notes ? <p className={styles.notes}>{active.notes}</p> : null}
          <div className={styles.actions}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Pencil size={15} />}
              onClick={() => setDialog({ kind: "edit", regimen: active })}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDialog({ kind: "stop", regimen: active })}
            >
              Stop taking
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon={<Pill size={22} aria-hidden="true" />}
            title={
              regimens.length === 0
                ? "No medication set up"
                : "Not taking anything right now"
            }
            description="Set the drug and dose to enable one-tap dose logging."
            action={
              <Button onClick={() => setDialog({ kind: "add" })}>
                Add medication
              </Button>
            }
          />
        </Card>
      )}

      {past.length > 0 ? (
        <Card>
          <CardHeader
            title="Titration history"
            meta={`${past.length} previous ${past.length === 1 ? "course" : "courses"}`}
          />
          <ol className={styles.timeline}>
            {past.map((regimen) => {
              const drug = drugsById.get(regimen.drugId);
              const endedAt = regimen.endedAt ?? Date.now();
              return (
                <li key={regimen.id} className={styles.timelineItem}>
                  <div className={styles.timelineMarker} aria-hidden="true" />
                  <div className={styles.timelineBody}>
                    <div className={styles.timelineHead}>
                      <span className={styles.timelineName}>
                        {drug?.name ?? "Unknown profile"}
                        <span className={styles.timelineDose}>
                          {formatDose(regimen.doseMg)}
                        </span>
                      </span>
                      <button
                        type="button"
                        className={styles.timelineAction}
                        onClick={() => setDialog({ kind: "edit", regimen })}
                      >
                        Edit
                      </button>
                    </div>
                    <p className={styles.timelineMeta}>
                      {formatDate(regimen.startedAt)} – {formatDate(endedAt)} ·{" "}
                      {formatDuration(endedAt - regimen.startedAt)} ·{" "}
                      {formatDoseCount(doseCounts.get(regimen.id) ?? 0)}
                    </p>
                    {regimen.notes ? (
                      <p className={styles.timelineNotes}>{regimen.notes}</p>
                    ) : null}
                    {!active ? (
                      <button
                        type="button"
                        className={styles.timelineAction}
                        onClick={() => void resumeRegimen(regimen.id)}
                      >
                        Resume this
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}

      <Card padding="none">
        <Link className={styles.navRow} to="/settings/medications/profiles">
          <span>
            <span className={styles.navTitle}>Drug profiles</span>
            <span className={styles.navMeta}>
              Absorption models and custom formulations
            </span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      </Card>

      <Sheet
        open={dialog?.kind === "add"}
        title={active ? "Switch medication" : "Add medication"}
        onClose={() => setDialog(null)}
      >
        <RegimenForm
          submitLabel={active ? "Switch" : "Save"}
          onSubmit={handleAdd}
          onCancel={() => setDialog(null)}
        />
      </Sheet>

      <Sheet
        open={dialog?.kind === "edit"}
        title="Edit course"
        onClose={() => setDialog(null)}
      >
        {dialog?.kind === "edit" ? (
          <RegimenForm
            initial={dialog.regimen}
            submitLabel="Save changes"
            onSubmit={(value) => handleEdit(dialog.regimen, value)}
            onCancel={() => setDialog(null)}
          />
        ) : null}
      </Sheet>

      <ConfirmDialog
        open={dialog?.kind === "stop"}
        title="Stop taking this?"
        description="The course is closed today and kept in your history. Logged doses are not affected."
        confirmLabel="Stop"
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === "stop") {
            void handleStop(dialog.regimen);
          }
        }}
      />
    </div>
  );
}
