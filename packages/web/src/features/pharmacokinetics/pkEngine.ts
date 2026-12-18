import type { Drug, FoodEffect, Phase } from "@/types/metrics";

const MS_PER_HOUR = 60 * 60 * 1000;
const DEFAULT_CURVE_RESOLUTION_MS = 60 * 1000;
const REFERENCE_PEAK_WINDOW_HOURS = 24;
const LOOKBACK_HALF_LIVES = 5;
const MIN_RATE_CONSTANT = 1e-6;
const RATE_EQUALITY_EPSILON = 1e-8;
const NEWTON_TOLERANCE = 1e-8;
const NEWTON_MAX_ITERATIONS = 64;

export interface DoseEvent {
  time: number;
  doseMg: number;
  withFood?: boolean;
}

export interface ConcentrationPoint {
  time: number;
  concentration: number;
  normalised: number;
}

/**
 * Computes elimination rate constant (k_el) from half-life.
 */
export function computeKel(tHalfHr: number): number {
  if (!Number.isFinite(tHalfHr) || tHalfHr <= 0) {
    throw new Error("Half-life must be a positive finite number.");
  }

  return Math.log(2) / tHalfHr;
}

/**
 * Computes concentration contribution for one dose-phase using the Bateman equation.
 *
 * `t` and `doseTime` are Unix timestamps in milliseconds.
 */
export function computePhaseConcentration(
  t: number,
  doseTime: number,
  phase: Phase,
  kEl: number,
  withFood: boolean,
  foodEffect: FoodEffect,
): number {
  const effectiveLagHr = phase.tLagHr + (withFood ? foodEffect.tLagShiftHr : 0);
  const effectiveKa = Math.max(
    MIN_RATE_CONSTANT,
    phase.kA * (withFood ? foodEffect.kAMultiplier : 1),
  );
  const dtHr = (t - doseTime) / MS_PER_HOUR - effectiveLagHr;

  if (dtHr <= 0) {
    return 0;
  }

  const rateDifference = effectiveKa - kEl;
  if (Math.abs(rateDifference) < RATE_EQUALITY_EPSILON) {
    // Limit of Bateman equation when k_a approaches k_el.
    const equalRateTerm = phase.fraction * effectiveKa * dtHr * Math.exp(-effectiveKa * dtHr);
    return Math.max(0, equalRateTerm);
  }

  const exponentialDifference =
    Math.exp(-kEl * dtHr) - Math.exp(-effectiveKa * dtHr);
  const concentration =
    phase.fraction * (effectiveKa / rateDifference) * exponentialDifference;

  return Math.max(0, concentration);
}

/**
 * Computes total concentration at a point in time for a drug across recent doses.
 */
export function computeTotalConcentration(
  t: number,
  doses: DoseEvent[],
  drug: Drug,
): number {
  if (doses.length === 0) {
    return 0;
  }

  const kEl = computeKel(drug.tHalfHr);
  const lookbackMs = LOOKBACK_HALF_LIVES * drug.tHalfHr * MS_PER_HOUR;
  const minDoseTime = t - lookbackMs;
  let totalConcentration = 0;

  for (const doseEvent of doses) {
    if (doseEvent.time < minDoseTime) {
      continue;
    }

    for (const phase of drug.phases) {
      const phaseConcentration = computePhaseConcentration(
        t,
        doseEvent.time,
        phase,
        kEl,
        doseEvent.withFood ?? false,
        drug.foodEffect,
      );

      totalConcentration += doseEvent.doseMg * phaseConcentration;
    }
  }

  return Math.max(0, totalConcentration);
}

/**
 * Generates concentration points between start and end at a given resolution.
 */
export function computeConcentrationCurve(
  doses: DoseEvent[],
  drug: Drug,
  startTime: number,
  endTime: number,
  resolution: number = DEFAULT_CURVE_RESOLUTION_MS,
): ConcentrationPoint[] {
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) {
    throw new Error("startTime and endTime must be finite timestamps.");
  }
  if (endTime < startTime) {
    throw new Error("endTime must be greater than or equal to startTime.");
  }
  if (!Number.isFinite(resolution) || resolution <= 0) {
    throw new Error("resolution must be a positive finite number.");
  }

  const earliestDoseTime =
    doses.length > 0 ? Math.min(...doses.map((dose) => dose.time)) : startTime;
  const referencePeak = computeReferencePeak(
    doses,
    drug,
    Math.min(startTime, earliestDoseTime),
  );
  const curve: ConcentrationPoint[] = [];

  for (let pointTime = startTime; pointTime <= endTime; pointTime += resolution) {
    const concentration = computeTotalConcentration(pointTime, doses, drug);
    curve.push({
      time: pointTime,
      concentration,
      normalised: referencePeak > 0 ? concentration / referencePeak : 0,
    });
  }

  if (curve.length === 0 || curve[curve.length - 1].time < endTime) {
    const concentration = computeTotalConcentration(endTime, doses, drug);
    curve.push({
      time: endTime,
      concentration,
      normalised: referencePeak > 0 ? concentration / referencePeak : 0,
    });
  }

  return curve;
}

/**
 * Computes a reference peak over the next 24 hours for normalisation.
 */
export function computeReferencePeak(
  doses: DoseEvent[],
  drug: Drug,
  fromTime: number,
): number {
  if (doses.length === 0) {
    return 0;
  }

  const windowEnd = fromTime + REFERENCE_PEAK_WINDOW_HOURS * MS_PER_HOUR;
  let peak = 0;

  for (
    let pointTime = fromTime;
    pointTime <= windowEnd;
    pointTime += DEFAULT_CURVE_RESOLUTION_MS
  ) {
    peak = Math.max(peak, computeTotalConcentration(pointTime, doses, drug));
  }

  return peak;
}

/**
 * Peak concentration reached by a single dose taken in isolation.
 *
 * Used as the normalisation reference for the curve, so that a dose change is
 * visible as a change in curve height. Normalising against each day's own peak
 * would instead flatten every day to 1.0 and hide the thing being titrated.
 */
export function computeSingleDosePeak(
  drug: Drug,
  doseMg: number,
  withFood = false,
): number {
  if (!Number.isFinite(doseMg) || doseMg <= 0) {
    return 0;
  }

  const reference: DoseEvent = { time: 0, doseMg, withFood };
  const windowEnd = REFERENCE_PEAK_WINDOW_HOURS * MS_PER_HOUR;
  let peak = 0;

  for (
    let pointTime = 0;
    pointTime <= windowEnd;
    pointTime += DEFAULT_CURVE_RESOLUTION_MS
  ) {
    peak = Math.max(peak, computeTotalConcentration(pointTime, [reference], drug));
  }

  return peak;
}

/**
 * Derives k_a from t_peak and k_el via Newton-Raphson with bisection fallback.
 */
export function deriveKaFromTpeak(tPeakHr: number, kEl: number): number {
  if (!Number.isFinite(tPeakHr) || tPeakHr <= 0) {
    throw new Error("tPeakHr must be a positive finite number.");
  }
  if (!Number.isFinite(kEl) || kEl <= 0) {
    throw new Error("kEl must be a positive finite number.");
  }

  let lower = Math.max(MIN_RATE_CONSTANT, kEl * 1e-3);
  let upper = Math.max(1, kEl * 2);

  let fLower = evaluateTpeakEquation(lower, kEl, tPeakHr);
  let fUpper = evaluateTpeakEquation(upper, kEl, tPeakHr);
  while (fUpper > 0) {
    upper *= 2;
    if (upper > 1e6) {
      throw new Error("Unable to bracket k_a solution from tPeakHr.");
    }
    fUpper = evaluateTpeakEquation(upper, kEl, tPeakHr);
  }

  while (fLower < 0) {
    lower /= 2;
    if (lower < MIN_RATE_CONSTANT) {
      lower = MIN_RATE_CONSTANT;
      break;
    }
    fLower = evaluateTpeakEquation(lower, kEl, tPeakHr);
  }

  let ka = deriveKaFromOnset(tPeakHr);
  if (!(ka > lower && ka < upper)) {
    ka = (lower + upper) / 2;
  }

  for (let index = 0; index < NEWTON_MAX_ITERATIONS; index += 1) {
    const fAtKa = evaluateTpeakEquation(ka, kEl, tPeakHr);
    if (Math.abs(fAtKa) < NEWTON_TOLERANCE) {
      return ka;
    }

    if (fAtKa > 0) {
      lower = ka;
    } else {
      upper = ka;
    }

    const derivative = numericalDerivative(ka, kEl, tPeakHr);
    const candidate = ka - fAtKa / derivative;
    if (Number.isFinite(candidate) && candidate > lower && candidate < upper) {
      ka = candidate;
    } else {
      ka = (lower + upper) / 2;
    }
  }

  return ka;
}

/**
 * Rough inversion helper when only onset is known.
 */
export function deriveKaFromOnset(onsetHr: number): number {
  if (!Number.isFinite(onsetHr) || onsetHr <= 0) {
    throw new Error("onsetHr must be a positive finite number.");
  }

  return 3 / onsetHr;
}

function evaluateTpeakEquation(ka: number, kEl: number, tPeakHr: number): number {
  if (Math.abs(ka - kEl) < RATE_EQUALITY_EPSILON) {
    return 1 / kEl - tPeakHr;
  }

  return Math.log(ka / kEl) / (ka - kEl) - tPeakHr;
}

function numericalDerivative(ka: number, kEl: number, tPeakHr: number): number {
  const delta = Math.max(1e-6, ka * 1e-4);
  const lower = Math.max(MIN_RATE_CONSTANT, ka - delta);
  const upper = ka + delta;
  const fUpper = evaluateTpeakEquation(upper, kEl, tPeakHr);
  const fLower = evaluateTpeakEquation(lower, kEl, tPeakHr);
  const derivative = (fUpper - fLower) / (upper - lower);

  if (Number.isFinite(derivative) && Math.abs(derivative) > 1e-12) {
    return derivative;
  }

  return derivative >= 0 ? 1e-12 : -1e-12;
}
