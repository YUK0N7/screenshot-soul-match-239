import { describe, expect, it } from "vitest";
import materialDataset from "@/data/material-factors.json";
import {
  UNVERIFIED_FACTOR_LABEL,
  calculateEmbodiedCarbon,
  compareEmbodiedCarbon,
  type CarbonScenarioInput,
  type EmissionFactor,
} from "@/lib/carbon-engine";

const concreteFactor: EmissionFactor = { material: "Concrete", emissionFactor: 320, unit: "kg CO2e/m3", verificationStatus: "unverified" };
const steelFactor: EmissionFactor = { material: "Steel", emissionFactor: 1.9, unit: "kg CO2e/kg", verificationStatus: "unverified" };

function scenario(concreteM3: number, steelKg: number): CarbonScenarioInput {
  return {
    concrete: { quantity: { value: concreteM3, unit: "m3" }, factor: concreteFactor },
    steel: { quantity: { value: steelKg, unit: "kg" }, factor: steelFactor },
  };
}

describe("embodied-carbon engine", () => {
  it("multiplies concrete m3 and steel kg by their matching factors and adds them", () => {
    const result = calculateEmbodiedCarbon(scenario(100, 5000));
    expect(result.concrete.emissionsKgCO2e).toBeCloseTo(32000, 6); // 100 × 320
    expect(result.steel.emissionsKgCO2e).toBeCloseTo(9500, 6); // 5000 × 1.9
    expect(result.totalKgCO2e).toBeCloseTo(41500, 6);
  });

  it("compares baseline and alternative with absolute and percentage difference", () => {
    const comparison = compareEmbodiedCarbon(scenario(100, 5000), scenario(90, 4500));
    expect(comparison.absoluteDifferenceKgCO2e).toBeCloseTo(-4150, 6); // 37350 − 41500
    expect(comparison.percentageDifference).toBeCloseTo(-10, 6);
    expect(comparison.direction).toBe("lower");
  });

  it("gives no percentage when the baseline total is zero", () => {
    const comparison = compareEmbodiedCarbon(scenario(0, 0), scenario(10, 100));
    expect(comparison.absoluteDifferenceKgCO2e).toBeCloseTo(3390, 6);
    expect(comparison.percentageDifference).toBeNull();
  });

  it("rejects negative or non-finite quantities", () => {
    expect(() => calculateEmbodiedCarbon(scenario(-1, 100))).toThrow(RangeError);
    expect(() => calculateEmbodiedCarbon(scenario(100, Number.NaN))).toThrow(RangeError);
  });

  it("rejects wrong units, including floor area in m2", () => {
    const base = scenario(100, 5000);
    expect(() => calculateEmbodiedCarbon({ ...base, concrete: { ...base.concrete, quantity: { value: 100, unit: "m2" } } })).toThrow(/m3/);
    expect(() => calculateEmbodiedCarbon({ ...base, steel: { ...base.steel, quantity: { value: 5, unit: "t" } } })).toThrow(/kg/);
    expect(() => calculateEmbodiedCarbon({ ...base, concrete: { ...base.concrete, factor: { ...concreteFactor, unit: "kg CO2e/kg" } } })).toThrow(RangeError);
  });

  it("rejects invalid or mismatched factors", () => {
    const base = scenario(100, 5000);
    for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => calculateEmbodiedCarbon({ ...base, steel: { ...base.steel, factor: { ...steelFactor, emissionFactor: bad } } })).toThrow(RangeError);
    }
    expect(() => calculateEmbodiedCarbon({ ...base, concrete: { ...base.concrete, factor: steelFactor } })).toThrow(RangeError);
  });

  it("labels unverified demo factors, including the project's sample factors", () => {
    const [concrete, steel] = materialDataset.factors;
    const result = calculateEmbodiedCarbon({
      concrete: { quantity: { value: 1, unit: "m3" }, factor: concrete! },
      steel: { quantity: { value: 1, unit: "kg" }, factor: steel! },
    });
    expect(result.concrete.factorLabel).toBe(UNVERIFIED_FACTOR_LABEL);
    expect(result.steel.factorLabel).toBe(UNVERIFIED_FACTOR_LABEL);
    expect(result.usesUnverifiedFactors).toBe(true);
    expect(result.notice).toMatch(/unverified/i);
    expect(result.concrete.lifecycleBoundary).toMatch(/A1-A3/);
  });
});
