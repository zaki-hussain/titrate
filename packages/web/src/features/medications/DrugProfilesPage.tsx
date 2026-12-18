import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  IconButton,
  PageHeader,
  Sheet,
} from "@/components/ui";
import { DRUG_LIBRARY } from "@/data/drug-library";
import { useCustomDrugs, useEntries } from "@/db/hooks";
import { deleteCustomDrug } from "@/db/operations";
import {
  CustomDrugForm,
} from "@/features/medications/CustomDrugForm";
import {
  formatMoleculeLabel,
  formatReleaseTypeShort,
  readMedication,
} from "@/features/medications/medication";
import type { Drug } from "@/types/metrics";
import styles from "./DrugProfilesPage.module.css";

export function DrugProfilesPage() {
  const customDrugs = useCustomDrugs();
  const medicationEntries = useEntries("medication");
  const [isCreating, setIsCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Drug | null>(null);

  const libraryByMolecule = useMemo(() => groupByMolecule(DRUG_LIBRARY), []);

  const usageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of medicationEntries) {
      const drugId = readMedication(entry)?.drugId;
      if (drugId) {
        counts.set(drugId, (counts.get(drugId) ?? 0) + 1);
      }
    }
    return counts;
  }, [medicationEntries]);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Drug profiles"
        
        backTo="/settings/medications"
        backLabel="Medication"
        action={
          <Button
            size="sm"
            icon={<Plus size={16} />}
            onClick={() => setIsCreating(true)}
          >
            Custom
          </Button>
        }
      />

      {customDrugs.length > 0 ? (
        <Card>
          <CardHeader title="Your profiles" />
          <ul className={styles.list}>
            {customDrugs
              .slice()
              .sort((left, right) => left.name.localeCompare(right.name))
              .map((drug) => (
                <li key={drug.id} className={styles.row}>
                  <div className={styles.rowText}>
                    <span className={styles.name}>{drug.name}</span>
                    <span className={styles.meta}>
                      {formatMoleculeLabel(drug.molecule)}
                      {", "}
                      {formatReleaseTypeShort(drug.releaseType)}
                      {", half-life "}
                      {drug.tHalfHr} h
                      {", "}
                      {usageCounts.get(drug.id) ?? 0} doses
                    </span>
                  </div>
                  <IconButton
                    label={`Delete ${drug.name}`}
                    size="sm"
                    onClick={() => setPendingDelete(drug)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </IconButton>
                </li>
              ))}
          </ul>
        </Card>
      ) : null}

      {libraryByMolecule.map(([molecule, drugs]) => (
        <Card key={molecule}>
          <CardHeader title={formatMoleculeLabel(molecule)} />
          <ul className={styles.list}>
            {drugs.map((drug) => (
              <li key={drug.id} className={styles.row}>
                <div className={styles.rowText}>
                  <span className={styles.name}>
                    {drug.name}
                    <Badge>{formatReleaseTypeShort(drug.releaseType)}</Badge>
                  </span>
                  <span className={styles.meta}>
                    Half-life {drug.tHalfHr} h, doses {drug.availableDoses.join(", ")} mg
                  </span>
                  {drug.notes ? (
                    <span className={styles.notes}>{drug.notes}</span>
                  ) : null}
                </div>
                {usageCounts.get(drug.id) ? (
                  <span className={styles.usage}>
                    {usageCounts.get(drug.id)} doses
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <Sheet
        open={isCreating}
        title="New custom profile"
        onClose={() => setIsCreating(false)}
      >
        <CustomDrugForm
          onSaved={() => setIsCreating(false)}
          onCancel={() => setIsCreating(false)}
        />
      </Sheet>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this profile?"
        description={
          pendingDelete
            ? `"${pendingDelete.name}" is used by ${
                usageCounts.get(pendingDelete.id) ?? 0
              } logged dose(s). Those entries are kept, but their predicted level will no longer be modelled.`
            : ""
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteCustomDrug(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

function groupByMolecule(drugs: Drug[]): Array<[string, Drug[]]> {
  const groups = new Map<string, Drug[]>();
  for (const drug of drugs) {
    const list = groups.get(drug.molecule) ?? [];
    list.push(drug);
    groups.set(drug.molecule, list);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([molecule, list]) => [
      molecule,
      list.sort((left, right) => left.name.localeCompare(right.name)),
    ]);
}
