import type { Drug, Molecule } from "@/types/metrics";

const PHASE_FRACTION_TOLERANCE = 1e-6;

export const DRUG_LIBRARY: Drug[] = [
  {
    id: "ritalin_ir",
    name: "Ritalin",
    molecule: "methylphenidate",
    releaseType: "ir",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [{ fraction: 1.0, tLagHr: 0.25, kA: 1.1 }],
    foodEffect: { tLagShiftHr: 1.0, kAMultiplier: 0.85 },
    availableDoses: [5, 10, 20],
    notes: "IR methylphenidate; Tmax ~1.9 h fasted.",
  },
  {
    id: "ritalin_la",
    name: "Ritalin LA",
    molecule: "methylphenidate",
    releaseType: "xr_biphasic",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [
      { fraction: 0.5, tLagHr: 0.0, kA: 1.1 },
      { fraction: 0.5, tLagHr: 3.5, kA: 1.1 },
    ],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [10, 20, 30, 40, 60],
    notes: "SODAS 50/50 IR+DR beads.",
  },
  {
    id: "concerta",
    name: "Concerta",
    molecule: "methylphenidate",
    releaseType: "xr_oros",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [
      { fraction: 0.22, tLagHr: 0.0, kA: 3.0 },
      { fraction: 0.28, tLagHr: 1.0, kA: 0.5 },
      { fraction: 0.5, tLagHr: 3.5, kA: 0.4 },
    ],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [18, 27, 36, 54],
    notes: "OROS ascending profile; Tmax ~6-8 h.",
  },
  {
    id: "delmosart",
    name: "Delmosart",
    molecule: "methylphenidate",
    releaseType: "xr_oros",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [
      { fraction: 0.22, tLagHr: 0.0, kA: 3.0 },
      { fraction: 0.28, tLagHr: 1.0, kA: 0.5 },
      { fraction: 0.5, tLagHr: 3.5, kA: 0.4 },
    ],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [18, 27, 36, 54],
    notes: "Concerta-bioequivalent OROS formulation.",
  },
  {
    id: "equasym_xl",
    name: "Equasym XL",
    molecule: "methylphenidate",
    releaseType: "xr_biphasic",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [
      { fraction: 0.3, tLagHr: 0.0, kA: 1.1 },
      { fraction: 0.7, tLagHr: 2.5, kA: 1.1 },
    ],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [10, 20, 30],
    notes: "Diffucaps 30/70 IR+DR profile.",
  },
  {
    id: "medikinet_xl",
    name: "Medikinet XL",
    molecule: "methylphenidate",
    releaseType: "xr_biphasic",
    isCustom: false,
    tHalfHr: 3.5,
    phases: [
      { fraction: 0.5, tLagHr: 0.25, kA: 1.0 },
      { fraction: 0.5, tLagHr: 3.0, kA: 1.0 },
    ],
    foodEffect: { tLagShiftHr: 0.5, kAMultiplier: 0.7 },
    availableDoses: [5, 10, 20, 30, 40, 50, 60],
    notes: "Must be taken with food for intended profile.",
  },
  {
    id: "elvanse",
    name: "Elvanse",
    molecule: "lisdexamfetamine",
    releaseType: "xr_prodrug",
    isCustom: false,
    tHalfHr: 10.4,
    phases: [{ fraction: 1.0, tLagHr: 0.5, kA: 0.78 }],
    foodEffect: { tLagShiftHr: 1.0, kAMultiplier: 1.0 },
    availableDoses: [20, 30, 40, 50, 60, 70],
    notes: "Lisdexamfetamine prodrug conversion-limited absorption.",
  },
  {
    id: "vyvanse",
    name: "Vyvanse",
    molecule: "lisdexamfetamine",
    releaseType: "xr_prodrug",
    isCustom: false,
    tHalfHr: 10.4,
    phases: [{ fraction: 1.0, tLagHr: 0.5, kA: 0.78 }],
    foodEffect: { tLagShiftHr: 1.0, kAMultiplier: 1.0 },
    availableDoses: [10, 20, 30, 40, 50, 60, 70],
    notes: "US branding equivalent of Elvanse.",
  },
  {
    id: "dexamfetamine_ir",
    name: "Dexamfetamine",
    molecule: "d_amphetamine",
    releaseType: "ir",
    isCustom: false,
    tHalfHr: 12.0,
    phases: [{ fraction: 1.0, tLagHr: 0.25, kA: 1.3 }],
    foodEffect: { tLagShiftHr: 1.0, kAMultiplier: 0.85 },
    availableDoses: [5, 10, 20],
    notes: "IR d-amphetamine (Amfexa/Dexedrine).",
  },
  {
    id: "adderall_ir",
    name: "Adderall",
    molecule: "mixed_amphetamine_salts",
    releaseType: "ir",
    isCustom: false,
    tHalfHr: 10.0,
    phases: [{ fraction: 1.0, tLagHr: 0.25, kA: 1.3 }],
    foodEffect: { tLagShiftHr: 1.0, kAMultiplier: 0.85 },
    availableDoses: [5, 7.5, 10, 12.5, 15, 20, 25, 30],
    notes: "IR mixed amphetamine salts.",
  },
  {
    id: "adderall_xr",
    name: "Adderall XR",
    molecule: "mixed_amphetamine_salts",
    releaseType: "xr_biphasic",
    isCustom: false,
    tHalfHr: 10.0,
    phases: [
      { fraction: 0.5, tLagHr: 0.25, kA: 1.3 },
      { fraction: 0.5, tLagHr: 4.0, kA: 1.3 },
    ],
    foodEffect: { tLagShiftHr: 1.5, kAMultiplier: 0.9 },
    availableDoses: [5, 10, 15, 20, 25, 30],
    notes: "50/50 IR/DR bead XR formulation.",
  },
  {
    id: "atomoxetine",
    name: "Strattera",
    molecule: "atomoxetine",
    releaseType: "ir",
    isCustom: false,
    tHalfHr: 5.2,
    phases: [{ fraction: 1.0, tLagHr: 0.0, kA: 1.5 }],
    foodEffect: { tLagShiftHr: 3.0, kAMultiplier: 0.63 },
    availableDoses: [10, 18, 25, 40, 60, 80, 100],
    notes: "Default extensive-metabolizer profile.",
  },
  {
    id: "guanfacine_xr",
    name: "Intuniv",
    molecule: "guanfacine",
    releaseType: "xr_custom",
    isCustom: false,
    tHalfHr: 18.0,
    phases: [{ fraction: 1.0, tLagHr: 0.0, kA: 0.6 }],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [1, 2, 3, 4],
    notes: "Guanfacine XR; high-fat meals increase exposure.",
  },
  {
    id: "guanfacine_ir",
    name: "Tenex",
    molecule: "guanfacine",
    releaseType: "ir",
    isCustom: false,
    tHalfHr: 17.0,
    phases: [{ fraction: 1.0, tLagHr: 0.0, kA: 1.15 }],
    foodEffect: { tLagShiftHr: 0.0, kAMultiplier: 1.0 },
    availableDoses: [1, 2],
    notes: "Guanfacine immediate-release profile.",
  },
  {
    id: "viloxazine_xr",
    name: "Qelbree",
    molecule: "viloxazine",
    releaseType: "xr_custom",
    isCustom: false,
    tHalfHr: 7.0,
    phases: [{ fraction: 1.0, tLagHr: 0.0, kA: 0.6 }],
    foodEffect: { tLagShiftHr: 2.0, kAMultiplier: 0.91 },
    availableDoses: [100, 150, 200],
    notes: "Viloxazine XR profile with minimal food impact.",
  },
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
