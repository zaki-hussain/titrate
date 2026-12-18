import type { CognitiveTestType } from "@/types/metrics";

export const COGNITIVE_TEST_TYPES = [
  "reaction_time",
  "n_back",
  "digit_span",
  "trail_making",
] as const satisfies ReadonlyArray<CognitiveTestType>;

export type SupportedTestType = (typeof COGNITIVE_TEST_TYPES)[number];

export interface TestDefinition {
  type: SupportedTestType;
  title: string;
  /** What the test measures, in a few words. */
  measures: string;
  /** Typical session length, shown so the user can pick one that fits. */
  durationLabel: string;
  /** How often it is worth running, given practice effects and drug response. */
  cadence: "daily" | "weekly" | "occasional";
  /** The metric headlined on cards and trends. */
  primaryMetric: string;
  /** Whether a lower number is better for the primary metric. */
  lowerIsBetter: boolean;
}

/**
 * Cadence reflects two things: how strongly the measure responds to a dose
 * change, and how badly it is spoiled by practice. Reaction time responds well
 * and barely improves with practice, so it suits daily use. Digit span and
 * Trail Making improve substantially just from repetition, so running them
 * daily measures learning rather than medication.
 */
export const TEST_DEFINITIONS: Record<SupportedTestType, TestDefinition> = {
  reaction_time: {
    type: "reaction_time",
    title: "Reaction time",
    measures: "Sustained attention and lapses",
    durationLabel: "3 min",
    cadence: "daily",
    primaryMetric: "Lapses",
    lowerIsBetter: true,
  },
  n_back: {
    type: "n_back",
    title: "N-back",
    measures: "Working memory",
    durationLabel: "4 min",
    cadence: "weekly",
    primaryMetric: "d′",
    lowerIsBetter: false,
  },
  digit_span: {
    type: "digit_span",
    title: "Digit span",
    measures: "Short-term memory capacity",
    durationLabel: "5 min",
    cadence: "weekly",
    primaryMetric: "Max span",
    lowerIsBetter: false,
  },
  trail_making: {
    type: "trail_making",
    title: "Trail making",
    measures: "Visual search and switching",
    durationLabel: "5 min",
    cadence: "occasional",
    primaryMetric: "Time",
    lowerIsBetter: true,
  },
};

export const TEST_LIST: TestDefinition[] = COGNITIVE_TEST_TYPES.map(
  (type) => TEST_DEFINITIONS[type],
);

/** The short battery worth running around each dose. */
export const DAILY_BATTERY: SupportedTestType[] = COGNITIVE_TEST_TYPES.filter(
  (type) => TEST_DEFINITIONS[type].cadence === "daily",
);

export function parseTestType(value: string | undefined | null): SupportedTestType | undefined {
  return COGNITIVE_TEST_TYPES.find((type) => type === value);
}
