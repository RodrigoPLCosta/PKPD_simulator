// @ts-check

/**
 * PK Engine — pure monocompartmental IV infusion model.
 * No DOM access. All functions are pure and testable.
 *
 * Model equations:
 *   Infusion phase:  C(t) = (R₀ / ke·Vd) × (1 − e^(−ke·t))
 *   Post-infusion:   C(t) = C_end × e^(−ke·(t − tInf))
 *   Renal adjustment: t½adj = ln2 / (ke × (fr × GFR/120 + (1 − fr)))
 */

/**
 * @typedef {import('../types/contracts.js').Drug} Drug
 * @typedef {import('../types/contracts.js').ScheduleEntry} ScheduleEntry
 * @typedef {import('../types/contracts.js').SimulationPoint} SimulationPoint
 * @typedef {import('../types/contracts.js').SimulationResult} SimulationResult
 */

/**
 * Concentration during IV infusion phase.
 * @param {number} t - Time elapsed since infusion start (hours)
 * @param {number} dose - Dose in mg
 * @param {number} tInf - Infusion duration (hours)
 * @param {number} ke - Elimination rate constant (1/h)
 * @param {number} Vd - Volume of distribution (L)
 * @returns {number} Concentration (mg/L)
 */
export function infusionPhase(t, dose, tInf, ke, Vd) {
  const R0 = dose / tInf;
  return (R0 / (ke * Vd)) * (1 - Math.exp(-ke * t));
}

/**
 * Concentration during post-infusion elimination phase.
 * @param {number} t - Time elapsed since infusion END (hours)
 * @param {number} Cend - Concentration at end of infusion (mg/L)
 * @param {number} ke - Elimination rate constant (1/h)
 * @returns {number} Concentration (mg/L)
 */
export function postInfusionPhase(t, Cend, ke) {
  return Cend * Math.exp(-ke * t);
}

/**
 * Adjust half-life for renal function.
 * @param {number} t12base - Baseline half-life (hours)
 * @param {number} renalFraction - Fraction of renal elimination (0-1)
 * @param {number} GFR - Glomerular filtration rate (mL/min)
 * @returns {number} Adjusted half-life (hours)
 */
export function adjustedHalfLife(t12base, renalFraction, GFR) {
  const bk = Math.LN2 / t12base;
  const r = Math.max(GFR, 5) / 120;
  return Math.LN2 / (bk * (renalFraction * r + (1 - renalFraction)));
}

/**
 * Calculate AUC over 24h using the trapezoidal rule.
 * Uses the last 24h of the provided points array. The interval argument is legacy
 * and kept only for API compatibility.
 * @param {Array<{x: number, y: number}>} points - Time-concentration points
 * @param {number} interval - Dosing interval (hours) — unused but kept for API consistency
 * @returns {number} AUC24 (mg·h/L)
 */
export function calcAUC24(points, interval) {
  void interval;
  if (!points.length) return 0;
  if (points.length === 1) return 0;
  const totalH = points[points.length - 1].x;
  const aucStart = totalH - 24;
  let auc = 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (curr.x <= aucStart) continue;

    const segStart = Math.max(prev.x, aucStart);
    const segEnd = curr.x;
    if (segEnd <= segStart) continue;

    const totalDt = curr.x - prev.x;
    if (totalDt <= 0) continue;

    const startRatio = (segStart - prev.x) / totalDt;
    const startY = prev.y + (curr.y - prev.y) * startRatio;
    auc += ((startY + curr.y) / 2) * (segEnd - segStart);
  }

  return Math.round(auc);
}

/**
 * Calculate the percentage of a dosing interval where free concentration exceeds MIC.
 * @param {Array<{x: number, y: number}>} freePoints - Free concentration points
 * @param {number} mic - MIC value (mg/L)
 * @param {number} interval - Dosing interval (hours)
 * @param {number} ssStart - Start time of the evaluation interval (hours)
 * @returns {number} Percentage fT>MIC (0-100)
 */
export function calcFtMIC(freePoints, mic, interval, ssStart) {
  const ssEnd = ssStart + interval;
  const dt = freePoints.length > 1 ? freePoints[1].x - freePoints[0].x : 0.05;
  let tAbove = 0;
  for (let i = 0; i < freePoints.length; i++) {
    const p = freePoints[i];
    if (p.x >= ssStart && p.x < ssEnd) {
      if (p.y > mic) tAbove += dt;
    }
  }
  return interval > 0 ? Math.min(100, Math.round((tAbove / interval) * 100)) : 0;
}

/**
 * Full simulation — builds dose schedule and computes concentration-time profile.
 * @param {number} dose - Maintenance dose (mg)
 * @param {number} intH - Dosing interval (hours)
 * @param {number} infMin - Infusion duration (minutes)
 * @param {object} drug - Drug parameters { vdkg, hl, fr, pb, ... }
 * @param {number} gfr - GFR (mL/min)
 * @param {number} micV - MIC (mg/L)
 * @param {number} wt - Body weight (kg)
 * @param {number} [ldose=0] - Loading dose (mg)
 * @param {number} [ldCount=0] - Number of loading doses
 * @param {number} [ldInt=12] - Loading dose interval (hours)
 * @param {string} [drugKey=''] - Drug key for determining totalH
 * @returns {SimulationResult} Simulation results
 */
export function simulate(dose, intH, infMin, drug, gfr, micV, wt, ldose = 0, ldCount = 0, ldInt = 12, drugKey = '') {
  const ah = adjustedHalfLife(drug.hl, drug.fr, gfr);
  const ke = Math.LN2 / ah;
  const Vd = drug.vdkg * wt;
  const ff = 1 - drug.pb;
  const tInfH = Math.max(infMin / 60, 0.01);
  const defaultH = drugKey === 'teicoplanin' ? 168 : drugKey === 'fluconazole' ? 96 : drugKey === 'amphoB_lipo' ? 72 : 48;
  if (!Number.isFinite(intH) || intH <= 0) throw new RangeError('Invalid dosing interval');

  /** @type {ScheduleEntry[]} */
  const schedule = [];
  const nLd = ldose > 0 ? Math.max(0, Math.trunc(ldCount)) : 0;
  const ldInterval = ldInt || 12;
  for (let i = 0; i < nLd; i++) {
    schedule.push({ t: i * ldInterval, d: ldose });
  }

  // Keep partial cycles on the chart but evaluate only complete maintenance cycles.
  const firstMaint = nLd ? (nLd - 1) * ldInterval + intH : 0;
  const totalH = Math.max(defaultH, firstMaint + intH);
  let ssStart = firstMaint;
  for (let t = firstMaint; t < totalH; t += intH) {
    schedule.push({ t, d: dose });
    if (t + intH <= totalH) ssStart = t;
  }
  const cminTime = ssStart + intH;

  function concentrationAt(t) {
    let c = 0;
    for (const entry of schedule) {
      const elapsed = t - entry.t;
      if (elapsed <= 0) break;
      const infused = infusionPhase(Math.min(elapsed, tInfH), entry.d, tInfH, ke, Vd);
      c += elapsed <= tInfH ? infused : postInfusionPhase(elapsed - tInfH, infused, ke);
    }
    return c;
  }

  /** @type {SimulationPoint[]} */
  const pts = [];
  /** @type {SimulationPoint[]} */
  const fpts = [];
  let cmax = 0;
  // Integer indices include the endpoint without cumulative floating-point drift.
  const samplesPerHour = defaultH > 60 ? 4 : 20;
  const steps = Math.ceil(totalH * samplesPerHour);
  for (let i = 0; i <= steps; i++) {
    const x = Math.min(i / samplesPerHour, totalH);
    const c = concentrationAt(x);
    pts.push({ x, y: Math.round(c * 100) / 100 });
    fpts.push({ x, y: c * ff });
    cmax = Math.max(cmax, c);
  }

  const cmin = concentrationAt(cminTime);
  const auc24 = calcAUC24(pts, intH);
  // At equilibrium, AUC per cycle = maintenance dose / clearance.
  const aucSS24 = (dose / (ke * Vd)) * (24 / intH);
  return {
    pts, fpts,
    cmax: Math.round(cmax * 10) / 10,
    cmin: Math.round(cmin * 10) / 10,
    cminTime,
    pctMIC: calcFtMIC(fpts, micV, intH, ssStart),
    auc24,
    aucSS24: Math.round(aucSS24 * 100) / 100,
    aucMic: micV > 0 ? Math.round(auc24 / micV) : 0,
    adjHL: Math.round(ah * 10) / 10,
    totalH,
    cmaxMic: micV > 0 ? Math.round((cmax * ff) / micV * 10) / 10 : 0,
    cmaxTotalMic: micV > 0 ? Math.round(cmax / micV * 10) / 10 : 0,
    intH, ssStart, schedule
  };
}
