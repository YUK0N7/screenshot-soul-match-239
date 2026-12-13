import { describe, expect, it } from "vitest";
import { calculateHeatExposureIndex, classifyHeatExposure } from "@/lib/engine";

describe("Heat Exposure Index", () => {
  it("applies H = 0.35B + 0.30I + 0.20(100 - V) + 0.15(100 - R)", () => {
    // 0.35*86 + 0.30*91 + 0.20*92 + 0.15*88 = 30.1 + 27.3 + 18.4 + 13.2 = 89
    expect(
      calculateHeatExposureIndex({ builtUpDensity: 86, imperviousCoverage: 91, treeCanopy: 8, coolRoofCoverage: 12 }),
    ).toBeCloseTo(89, 10);
  });

  it("stays between 0 and 100 at the extremes", () => {
    expect(calculateHeatExposureIndex({ builtUpDensity: 100, imperviousCoverage: 100, treeCanopy: 0, coolRoofCoverage: 0 })).toBe(100);
    expect(calculateHeatExposureIndex({ builtUpDensity: 0, imperviousCoverage: 0, treeCanopy: 100, coolRoofCoverage: 100 })).toBe(0);
  });

  it("rejects inputs outside 0–100 or not finite", () => {
    const ok = { builtUpDensity: 50, imperviousCoverage: 50, treeCanopy: 50, coolRoofCoverage: 50 };
    expect(() => calculateHeatExposureIndex({ ...ok, builtUpDensity: -1 })).toThrow(RangeError);
    expect(() => calculateHeatExposureIndex({ ...ok, imperviousCoverage: 100.1 })).toThrow(RangeError);
    expect(() => calculateHeatExposureIndex({ ...ok, treeCanopy: Number.NaN })).toThrow(RangeError);
    expect(() => calculateHeatExposureIndex({ ...ok, coolRoofCoverage: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });

  it("classifies with thresholds 35 and 65", () => {
    expect(classifyHeatExposure(0)).toBe("Lower");
    expect(classifyHeatExposure(34.9)).toBe("Lower");
    expect(classifyHeatExposure(35)).toBe("Moderate");
    expect(classifyHeatExposure(64.9)).toBe("Moderate");
    expect(classifyHeatExposure(65)).toBe("Higher");
    expect(classifyHeatExposure(100)).toBe("Higher");
    expect(() => classifyHeatExposure(101)).toThrow(RangeError);
  });
});
