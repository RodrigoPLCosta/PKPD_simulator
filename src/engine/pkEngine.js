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
  return (R0 / (ke * Vd)) * -Math.expm1(-ke * t);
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
 * Approximate fT>MIC from samples with a left-hand sum. simulate() uses exact crossings.
 * @param {Array<{x: number, y: number}>} freePoints - Free concentration points
 * @param {number} mic - MIC value (mg/L)
 * @param {number} interval - Dosing interval (hours)
 * @param {number} ssStart - Start time of the evaluation interval (hours)
 * @returns {number} Percentage fT>MIC (0-100)
 */
export function calcFtMIC(freePoints, mic, interval, ssStart) {
  const ssEnd = ssStart + interval;
  let tAbove = 0;
  for (let i = 1; i < freePoints.length; i++) {
    const p = freePoints[i - 1];
    if (p.y > mic) tAbove += Math.max(0, Math.min(ssEnd, freePoints[i].x) - Math.max(ssStart, p.x));
  }
  return interval > 0 ? Math.min(100, Math.round((tAbove / interval) * 100)) : 0;
}

// Always split the intervals at infusion boundaries and both analysis windows.
function integrateExposure(times, values, ke, drug, free, micV, ssStart, cminTime, aucStart) {
  const binding = drug.bindingPoints;
  let auc24 = 0, freeAuc24 = 0, above = 0, above4 = 0;
  for (let i = 1; i < times.length; i++) {
    const start = times[i - 1], end = times[i], dt = end - start;
    const a = values[i - 1], b = values[i];
    const decay = -Math.expm1(-ke * dt);
    const span = (b - a) / decay;
    // C(u) = a + span * (1 - exp(-ke * u)). Invert for the time of a crossing.
    const crossing = c => {
      if (c === a) return 0;
      if (c === b) return dt;
      return -Math.log1p((a - c) / span) / ke;
    };

    if (aucStart !== null && start >= aucStart && end <= aucStart + 24) {
      // Integrate C and C² exactly. Linear binding makes free C quadratic in C
      // between the two knots, and proportional to C outside those bounds.
      const knees = binding ? binding.map(([x]) => x)
        .filter(x => x > Math.min(a, b) && x < Math.max(a, b)).map(crossing) : [];
      const cuts = [0, ...knees.sort((x, y) => x - y), dt];
      for (let j = 1; j < cuts.length; j++) {
        const u = cuts[j - 1], length = cuts[j] - u;
        const steady = a + span;
        const offset = -span * Math.exp(-ke * u);
        const integralExp = -Math.expm1(-ke * length) / ke;
        const area = steady * length + offset * integralExp;
        auc24 += area;
        if (drug.noFree) continue;
        if (!binding) {
          freeAuc24 += area * (1 - drug.pb);
          continue;
        }
        const [[lo, lowBound], [hi, highBound]] = binding;
        const midpoint = steady + offset * Math.exp(-ke * length / 2);
        if (midpoint <= lo || midpoint >= hi) {
          freeAuc24 += area * (1 - (midpoint <= lo ? lowBound : highBound));
        } else {
          const slope = (lowBound - highBound) / (hi - lo);
          const areaSquared = steady * steady * length + 2 * steady * offset * integralExp
            - offset * offset * Math.expm1(-2 * ke * length) / (2 * ke);
          freeAuc24 += (1 - lowBound - slope * lo) * area + slope * areaSquared;
        }
      }
    }

    if (drug.noFree || start < ssStart || end > cminTime) continue;
    function timeAbove(target) {
      if (free(Math.min(a, b)) > target) return dt;
      if (free(Math.max(a, b)) <= target) return 0;
      // Solve the total concentration threshold for concentration-dependent binding.
      let threshold = target / (1 - drug.pb);
      if (binding) {
        let lo = Math.min(a, b), hi = Math.max(a, b);
        for (let j = 0; j < 50; j++) {
          const mid = (lo + hi) / 2;
          if (free(mid) > target) hi = mid;
          else lo = mid;
        }
        threshold = (lo + hi) / 2;
      }
      const at = Math.min(dt, Math.max(0, crossing(threshold)));
      return a > b ? at : dt - at;
    }
    above += timeAbove(micV);
    above4 += timeAbove(4 * micV);
  }

  return {
    auc24: aucStart === null ? null : auc24,
    freeAuc24: aucStart === null || drug.noFree ? null : freeAuc24,
    above, above4
  };
}

/**
 * Full simulation — builds dose schedule and computes concentration-time profile.
 * @param {number} dose - Maintenance dose (mg)
 * @param {number} intH - Dosing interval (hours)
 * @param {number} infMin - Infusion duration (minutes)
 * @param {Drug} drug - Drug parameters { vdkg, hl, fr, pb, ... }
 * @param {number} gfr - GFR (mL/min)
 * @param {number} micV - MIC (mg/L)
 * @param {number} wt - Body weight (kg)
 * @param {number} [ldose=0] - Loading dose (mg)
 * @param {number} [ldCount=0] - Number of loading doses
 * @param {number} [ldInt=12] - Loading dose interval (hours)
 * @param {string} [drugKey=''] - Drug key for determining totalH
 * @param {number} [ldInfMin] - Loading infusion duration (minutes), defaults to maintenance
 * @returns {SimulationResult} Simulation results
 */
export function simulate(dose, intH, infMin, drug, gfr, micV, wt, ldose = 0, ldCount = 0, ldInt = 12, drugKey = '', ldInfMin = infMin) {
  const result = simulateComponent(dose, intH, infMin, drug, gfr, micV, wt, ldose, ldCount, ldInt, drugKey, ldInfMin);
  if (drug.avibactam) {
    // The inhibitor's fixed free concentration threshold is independent of the antibiotic MIC.
    result.avibactam = simulateComponent(dose, intH, infMin, drug.avibactam, gfr, 1, wt, ldose, ldCount, ldInt, drugKey, ldInfMin);
  }
  return result;
}

/** @returns {SimulationResult} */
function simulateComponent(dose, intH, infMin, drug, gfr, micV, wt, ldose, ldCount, ldInt, drugKey, ldInfMin) {
  const baseHL = drug.clPerKg ? Math.LN2 * drug.vdkg / drug.clPerKg : drug.hl;
  // Use the supplied clearance directly. Round trips through half-life can
  // move an asymptotic free concentration across a strict threshold.
  const Vd = drug.vdkg * wt;
  const baseline = drug.clPerKg ? drug.clPerKg * wt : Math.LN2 * Vd / baseHL;
  const renalFactor = drug.fixedClearance ? 1 : 1 + drug.fr * (Math.max(gfr, 5) - 120) / 120;
  const clearance = baseline * renalFactor;
  const ke = clearance / Vd;
  const ah = Math.LN2 / ke;
  const activeFraction = drug.activeFraction ?? 1;
  const binding = drug.bindingPoints;
  function free(c) {
    if (!binding) return c * (1 - drug.pb);
    const [[lo, lowBound], [hi, highBound]] = binding;
    const fraction = Math.max(0, Math.min(1, (c - lo) / (hi - lo)));
    return c * (1 - lowBound + fraction * (lowBound - highBound));
  }
  const tInfH = Math.max(infMin / 60, 0.01);
  const loadH = Math.max(ldInfMin / 60, 0.01);
  const defaultH = drugKey === 'teicoplanin' ? 168 : drugKey === 'fluconazole' ? 96 : drugKey === 'amphoB_lipo' ? 72 : 48;
  if (!Number.isFinite(intH) || intH <= 0) throw new RangeError('Invalid dosing interval');

  /** @type {ScheduleEntry[]} */
  const schedule = [];
  const nLd = ldose > 0 ? Math.max(0, Math.trunc(ldCount)) : 0;
  const ldInterval = ldInt || 12;
  for (let i = 0; i < nLd; i++) {
    schedule.push({ t: i * ldInterval, d: ldose * activeFraction });
  }

  // Keep partial cycles on the chart but evaluate only complete maintenance cycles.
  const firstMaint = nLd ? (nLd - 1) * ldInterval + intH : 0;
  const totalH = Math.max(defaultH, firstMaint + intH);
  const continuous = tInfH === intH;
  const overlap = tInfH > intH || (nLd > 0 && loadH > intH) || (nLd > 1 && loadH > ldInterval);
  const css = continuous && !overlap ? steadyConcentration() : null;
  function steadyConcentration() {
    if (!drug.clPerKg || !drug.activeFraction || binding || drug.fixedClearance || drug.pb === 1) {
      return dose * activeFraction / intH / clearance;
    }
    // For the two components of ceftazidime/avibactam, evaluate free Css
    // as one ratio. In percent and cL/h at 70 kg the catalog constants are
    // integers. This preserves exact ties without rounding or a tolerance.
    const massPct = activeFraction * 100;
    const freePct = 100 - drug.pb * 100;
    const cl70 = drug.clPerKg * 70 * 100;
    const renal = 100 * 120 + (drug.fr * 100) * (Math.max(gfr, 5) - 120);
    const freeCss = dose * massPct * freePct * 70 * 120 / (intH * cl70 * wt * renal);
    return freeCss / (1 - drug.pb);
  }
  let ssStart = firstMaint;
  let aucStart = null;
  let sampleTime = null;

  for (let t = firstMaint; t < totalH; t += intH) {
    schedule.push({ t, d: dose * activeFraction });
    if (t + intH <= totalH) ssStart = t;
    if (t + 24 <= totalH) aucStart = t;
    // The sample can be available even if the whole cycle isn't yet visible.
    const collection = t + tInfH + 0.5;
    if (!overlap && collection < t + intH && collection <= totalH) sampleTime = collection;
  }
  const cminTime = ssStart + intH;
  const durationAt = t => t < firstMaint ? loadH : tInfH;
  const day4 = schedule.findIndex(({ t }) => t >= 72 && t < 96);
  let day4Time = null;
  if (day4 > 0 && !overlap && !continuous) {
    const previous = schedule[day4 - 1].t;
    if (previous + durationAt(previous) < schedule[day4].t) day4Time = schedule[day4].t;
  }

  function concentrationAt(t) {
    let c = 0;
    for (const entry of schedule) {
      const elapsed = t - entry.t;
      if (elapsed <= 0) break;
      // Consecutive equal-rate bags are one input. From the first maintenance
      // dose, the profile approaches Css monotonically from its initial side.
      if (css !== null && entry.t === firstMaint) {
        c += css * -Math.expm1(-ke * elapsed);
        break;
      }
      const duration = durationAt(entry.t);
      const infused = infusionPhase(Math.min(elapsed, duration), entry.d, duration, ke, Vd);
      c += elapsed <= duration ? infused : postInfusionPhase(elapsed - duration, infused, ke);
    }
    return c;
  }

  // Integrate between exact events, independently of the plotting grid.
  const events = new Set([0, totalH, ssStart, cminTime]);
  if (aucStart !== null) {
    events.add(aucStart);
    events.add(aucStart + 24);
  }
  for (const { t } of schedule) {
    events.add(t);
    events.add(Math.min(t + durationAt(t), totalH));
  }
  const times = [...events].sort((a, b) => a - b);
  const values = times.map(concentrationAt);
  const cmax = Math.max(...values);
  const cmaxTime = times[values.indexOf(cmax)];
  const maintenancePeak = !continuous && !overlap ? concentrationAt(ssStart + tInfH) : null;
  const sample = sampleTime === null ? null : concentrationAt(sampleTime);
  const day4Trough = day4Time === null ? null : concentrationAt(day4Time);
  const cmin = concentrationAt(cminTime);

  const { auc24, freeAuc24, above, above4 } = integrateExposure(
    times, values, ke, drug, free, micV, ssStart, cminTime, aucStart
  );

  if (sampleTime !== null) events.add(sampleTime);
  /** @type {SimulationPoint[]} */
  const pts = [];
  /** @type {SimulationPoint[]} */
  const fpts = [];
  const samplesPerHour = defaultH > 60 ? 4 : 20;
  for (let i = 0; i < totalH * samplesPerHour; i++) events.add(i / samplesPerHour);
  for (const x of [...events].sort((a, b) => a - b)) {
    const c = concentrationAt(x);
    pts.push({ x, y: c });
    if (!drug.noFree) fpts.push({ x, y: free(c) });
  }

  const ratio = value => micV > 0 ? value / micV : 0;
  function percent(duration, threshold) {
    if (drug.noFree) return null;
    // At exact equality with Css, finite-time C(t) remains on the same
    // side of the limit as C(firstMaint), even after exp(-kt) loses digits.
    if (css !== null && free(css) === threshold) {
      return free(concentrationAt(firstMaint)) > threshold ? 100 : 0;
    }
    return Math.min(100, duration / intH * 100);
  }
  const raw = {
    cmax, cmin, maintenancePeak, auc24, sample, day4Trough, css,
    freeCss: css === null || drug.noFree ? null : free(css),
    sampleMic: sample === null ? null : ratio(sample),
    maintenancePeakMic: maintenancePeak === null ? null : ratio(maintenancePeak),
    aucSS24: dose * activeFraction / clearance * (24 / intH),
    aucMic: auc24 === null ? null : ratio(auc24),
    freeAucMic: freeAuc24 === null ? null : ratio(freeAuc24),
    cmaxMic: drug.noFree ? null : ratio(free(cmax)),
    cmaxTotalMic: ratio(cmax),
    pctMIC: percent(above, micV),
    pct4MIC: percent(above4, 4 * micV)
  };
  const rounded = (value, factor = 1) => value === null ? null : Math.round(value * factor) / factor;
  return {
    pts, fpts, raw, cmaxTime, cminTime, baseHL, clearance,
    mic: micV, aucStart, sampleTime, day4Time, continuous, overlap,
    loadingMgKg: nLd ? ldose / wt : 0, loadingCount: nLd, loadingInterval: ldInterval,
    sample: rounded(sample, 10), sampleMic: rounded(raw.sampleMic, 10),
    day4Trough: rounded(day4Trough, 10), css: rounded(css, 10), freeCss: rounded(raw.freeCss, 10),
    cmax: rounded(cmax, 10), cmin: rounded(cmin, 10),
    maintenancePeak: rounded(maintenancePeak, 10),
    maintenancePeakMic: rounded(raw.maintenancePeakMic, 10),
    pctMIC: rounded(raw.pctMIC), pct4MIC: rounded(raw.pct4MIC),
    auc24: rounded(auc24), aucSS24: rounded(raw.aucSS24, 100),
    aucMic: rounded(raw.aucMic), freeAucMic: rounded(raw.freeAucMic),
    adjHL: rounded(ah, 10), totalH,
    cmaxMic: rounded(raw.cmaxMic, 10),
    cmaxTotalMic: rounded(raw.cmaxTotalMic, 10),
    intH, ssStart, schedule
  };
}
