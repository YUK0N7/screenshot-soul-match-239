// CoolBeam AI — embodied-carbon engine.
//
// Calculates ILLUSTRATIVE embodied carbon for concrete and steel only:
//   concrete emissions = concrete volume (m3) × concrete factor (kg CO2e/m3)
//   steel emissions    = steel mass (kg)      × steel factor (kg CO2e/kg)
//   total              = concrete emissions + steel emissions
//
// Quantities must be real material quantities. Floor area (m2) is never accepted
// as a stand-in for concrete volume or steel mass: there is no floor-area input,
// and any unit other than "m3" for concrete or "kg" for steel is rejected.
//
// This file contains calculation logic only. It must not import UI code.

export type CarbonMaterial = "Concrete" | "Steel";

export const QUANTITY_UNITS = { Concrete: "m3", Steel: "kg" } as const;
export const FACTOR_UNITS = { Concrete: "kg CO2e/m3", Steel: "kg CO2e/kg" } as const;

export const UNVERIFIED_FACTOR_LABEL = "Illustrative demo factor — unverified";
export const VERIFIED_FACTOR_LABEL = "Verified factor";
export const UNVERIFIED_RESULT_NOTICE =
  "Calculated with unverified, illustrative demo factors. Not suitable for reporting, compliance or design decisions.";

export interface MaterialQuantity {
  value: number;
  unit: string;
}

export interface EmissionFactor {
  material: string;
  emissionFactor: number;
  unit: string;
  /** Anything other than exactly "verified" is treated and labelled as unverified. */
  verificationStatus: string;
  lifecycleBoundary?: string;
  source?: string;
}

export interface CarbonScenarioInput {
  concrete: { quantity: MaterialQuantity; factor: EmissionFactor };
  steel: { quantity: MaterialQuantity; factor: EmissionFactor };
}

export interface MaterialEmissions {
  material: CarbonMaterial;
  quantity: number;
  quantityUnit: string;
  emissionFactor: number;
  factorUnit: string;
  emissionsKgCO2e: number;
  factorVerified: boolean;
  /** Always shown next to the number in any screen. */
  factorLabel: string;
  lifecycleBoundary: string;
}

export interface EmbodiedCarbonResult {
  concrete: MaterialEmissions;
  steel: MaterialEmissions;
  totalKgCO2e: number;
  usesUnverifiedFactors: boolean;
  /** Present whenever at least one factor is unverified. */
  notice: string | null;
}

export interface CarbonComparison {
  baseline: EmbodiedCarbonResult;
  alternative: EmbodiedCarbonResult;
  /** alternative − baseline, in kg CO2e. Negative means the alternative is lower. */
  absoluteDifferenceKgCO2e: number;
  /** (alternative − baseline) ÷ baseline × 100. null when the baseline total is 0, because a percentage of zero is undefined. */
  percentageDifference: number | null;
  direction: "lower" | "higher" | "equal";
  usesUnverifiedFactors: boolean;
  notice: string | null;
}

function fail(message: string): never {
  throw new RangeError(message);
}

function materialEmissions(
  material: CarbonMaterial,
  quantity: MaterialQuantity,
  factor: EmissionFactor,
): MaterialEmissions {
  const quantityUnit = QUANTITY_UNITS[material];
  const factorUnit = FACTOR_UNITS[material];

  if (quantity.unit !== quantityUnit) {
    fail(`${material} quantity must be given in ${quantityUnit} (received "${quantity.unit}"). Floor area or other units cannot be used instead.`);
  }
  if (typeof quantity.value !== "number" || !Number.isFinite(quantity.value) || quantity.value < 0) {
    fail(`${material} quantity must be a number that is zero or greater (received ${String(quantity.value)}).`);
  }
  if (factor.material !== material) {
    fail(`A ${material} quantity needs a ${material} emission factor (received a "${factor.material}" factor).`);
  }
  if (factor.unit !== factorUnit) {
    fail(`${material} emission factor must be in ${factorUnit} (received "${factor.unit}").`);
  }
  if (typeof factor.emissionFactor !== "number" || !Number.isFinite(factor.emissionFactor) || factor.emissionFactor <= 0) {
    fail(`${material} emission factor must be a number greater than zero (received ${String(factor.emissionFactor)}).`);
  }

  const factorVerified = factor.verificationStatus === "verified";
  return {
    material,
    quantity: quantity.value,
    quantityUnit,
    emissionFactor: factor.emissionFactor,
    factorUnit,
    emissionsKgCO2e: quantity.value * factor.emissionFactor,
    factorVerified,
    factorLabel: factorVerified ? VERIFIED_FACTOR_LABEL : UNVERIFIED_FACTOR_LABEL,
    lifecycleBoundary: factor.lifecycleBoundary ?? "Lifecycle boundary not stated",
  };
}

/** Embodied carbon of one design option: concrete + steel, in kg CO2e. */
export function calculateEmbodiedCarbon(input: CarbonScenarioInput): EmbodiedCarbonResult {
  const concrete = materialEmissions("Concrete", input.concrete.quantity, input.concrete.factor);
  const steel = materialEmissions("Steel", input.steel.quantity, input.steel.factor);
  const usesUnverifiedFactors = !concrete.factorVerified || !steel.factorVerified;
  return {
    concrete,
    steel,
    totalKgCO2e: concrete.emissionsKgCO2e + steel.emissionsKgCO2e,
    usesUnverifiedFactors,
    notice: usesUnverifiedFactors ? UNVERIFIED_RESULT_NOTICE : null,
  };
}

/** Baseline versus alternative: absolute and percentage difference in total embodied carbon. */
export function compareEmbodiedCarbon(
  baselineInput: CarbonScenarioInput,
  alternativeInput: CarbonScenarioInput,
): CarbonComparison {
  const baseline = calculateEmbodiedCarbon(baselineInput);
  const alternative = calculateEmbodiedCarbon(alternativeInput);
  const absoluteDifferenceKgCO2e = alternative.totalKgCO2e - baseline.totalKgCO2e;
  const usesUnverifiedFactors = baseline.usesUnverifiedFactors || alternative.usesUnverifiedFactors;
  return {
    baseline,
    alternative,
    absoluteDifferenceKgCO2e,
    percentageDifference:
      baseline.totalKgCO2e > 0 ? (absoluteDifferenceKgCO2e / baseline.totalKgCO2e) * 100 : null,
    direction: absoluteDifferenceKgCO2e < 0 ? "lower" : absoluteDifferenceKgCO2e > 0 ? "higher" : "equal",
    usesUnverifiedFactors,
    notice: usesUnverifiedFactors ? UNVERIFIED_RESULT_NOTICE : null,
  };
}
