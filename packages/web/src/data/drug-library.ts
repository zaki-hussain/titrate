import type { Drug, Molecule } from "@/types/metrics";
import { AMPHETAMINE_DRUG_LIBRARY } from "@/data/amphetamine-drug-library";
import { METHYLPHENIDATE_DRUG_LIBRARY } from "@/data/methylphenidate-drug-library";
import { NON_STIMULANT_DRUG_LIBRARY } from "@/data/non-stimulant-drug-library";

const PHASE_FRACTION_TOLERANCE = 1e-6;

export const DRUG_LIBRARY: Drug[] = [
  ...METHYLPHENIDATE_DRUG_LIBRARY,
  ...AMPHETAMINE_DRUG_LIBRARY,
  ...NON_STIMULANT_DRUG_LIBRARY,
];

function validatePhaseFractions(drugs: Drug[]): void {
  for (const drug of drugs) {
    const sum = drug.phases.reduce((acc, phase) => acc + phase.fraction, 0);
    if (Math.abs(sum - 1) > PHASE_FRACTION_TOLERANCE) {
      throw new Error(
        `Invalid phase fractions for ${drug.id}: expected 1.0, received ${sum.toFixed(6)}`,
      );
    }
  }
}

validatePhaseFractions(DRUG_LIBRARY);

export function getDrugById(id: string): Drug | undefined {
  return DRUG_LIBRARY.find((drug) => drug.id === id);
}

export function getDrugsByMolecule(molecule: Molecule): Drug[] {
  return DRUG_LIBRARY.filter((drug) => drug.molecule === molecule);
}

export function getAllDrugs(customDrugs: Drug[] = []): Drug[] {
  return [...DRUG_LIBRARY, ...customDrugs];
}
