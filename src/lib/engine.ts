// CoolBeam AI — Heat Exposure Index engine.
//
// This is an ILLUSTRATIVE SCREENING INDEX. It is not a measured temperature,
// it does not predict degrees, and it is not a validated physical climate model.
// It only ranks places relative to each other on a 0–100 scale.
//
// This file contains calculation logic only. It must not import UI code.

export interface HeatExposureInputs {
  /** B — built-up density, 0–100 (%) */
  builtUpDensity: number;
  /** I — impervious surface coverage, 0–100 (%) */
  imperviousCoverage: number;
  /** V — tree canopy / vegetation coverage, 0–100 (%) */
  treeCanopy: number;
  /** R — cool roof coverage, 0–100 (%) */
  coolRoofCoverage: number;
}

/** Weights of the formula H = 0.35B + 0.30I + 0.20(100 − V) + 0.15(100 − R). They add up to 1. */
export const HEI_WEIGHTS = {
  builtUpDensity: 0.35,
  imperviousCoverage: 0.3,
  treeCanopy: 0.2,
  coolRoofCoverage: 0.15,
} as const;

/** Scores below 35 are Lower; 35 up to (not including) 65 are Moderate; 65 and above are Higher. */
export const HEI_THRESHOLDS = { moderate: 35, higher: 65 } as const;

export type HeatExposureClass = "Lower" | "Moderate" | "Higher";

function assertPercentage(name: string, value: number): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(`${name} must be a number between 0 and 100 (received ${String(value)})`);
  }
}

/**
 * Relative Heat Exposure Index, 0–100.
 * H = 0.35B + 0.30I + 0.20(100 − V) + 0.15(100 − R)
 * Throws a RangeError if any input is missing, not a finite number, or outside 0–100.
 */
export function calculateHeatExposureIndex(inputs: HeatExposureInputs): number {
  const { builtUpDensity, imperviousCoverage, treeCanopy, coolRoofCoverage } = inputs;
  assertPercentage("builtUpDensity", builtUpDensity);
  assertPercentage("imperviousCoverage", imperviousCoverage);
  assertPercentage("treeCanopy", treeCanopy);
  assertPercentage("coolRoofCoverage", coolRoofCoverage);

  const score =
    HEI_WEIGHTS.builtUpDensity * builtUpDensity +
    HEI_WEIGHTS.imperviousCoverage * imperviousCoverage +
    HEI_WEIGHTS.treeCanopy * (100 - treeCanopy) +
    HEI_WEIGHTS.coolRoofCoverage * (100 - coolRoofCoverage);

  // Guards against tiny floating-point overshoot such as 100.00000000000001.
  return Math.min(100, Math.max(0, score));
}

/** Classifies a 0–100 score as Lower, Moderate or Higher relative exposure. */
export function classifyHeatExposure(score: number): HeatExposureClass {
  assertPercentage("score", score);
  if (score >= HEI_THRESHOLDS.higher) return "Higher";
  if (score >= HEI_THRESHOLDS.moderate) return "Moderate";
  return "Lower";
}
