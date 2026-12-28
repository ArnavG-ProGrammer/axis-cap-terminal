import type { SensitivityAxes, ValuationInputs, ValuationResult } from "./types";
import { MIN_SPREAD } from "./terminal";

const STEP = 0.005;
const OFFSETS = [-2, -1, 0, 1, 2];

/** Five evenly spaced values around `base`, moved down together if they would pass `max`. */
export function axisAround(base: number, step: number, max = Infinity): number[] {
  const shift = Math.max(0, Math.ceil((base + 2 * step - max) / step - 1e-9));
  return OFFSETS.map((o) => base + (o - shift) * step);
}

export function generateSensitivityGrid(
  compute: (inputs: ValuationInputs) => ValuationResult,
  inputs: ValuationInputs,
  base: ValuationResult,
  rate: number,
  gdpCap: number
): { grid: (number | null)[][]; axes: SensitivityAxes } {
  const isRim = base.method === "RIM";
  const equityModel = isRim || base.method === "DDM_SUSTAINABLE";
  const rows = axisAround(rate, STEP);
  const cols = isRim ? axisAround(base.inputs.roe, 0.01) : axisAround(base.inputs.gTerm, STEP, gdpCap);

  const grid = rows.map((r) =>
    cols.map((c) => {
      if (!isRim && r - c < MIN_SPREAD) return null;
      const v = compute({
        ...inputs,
        userGrowthRate: base.inputs.g1 * 100,
        userWacc: r * 100,
        ...(isRim ? { userRoe: c * 100 } : { userTgr: c * 100 }),
      });
      return v.unavailable ? null : v.perShare;
    })
  );
  return {
    grid,
    axes: {
      rowLabel: equityModel ? "Cost of equity" : "WACC",
      rows,
      colLabel: isRim ? "Return on equity" : "Perpetual growth",
      cols,
    },
  };
}
