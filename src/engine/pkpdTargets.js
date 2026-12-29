// One educational reference per drug. The index in the literature may differ
// from the measured quantity compared here (e.g. AUC/MIC vs absolute AUC).
export const UNCERTAINTY_DRUGS = {
  teicoplanin: { reason: 'distribuição multicompartimental' },
  amphoB_lipo: { reason: 'encapsulação lipossomal' }
};

const metrics = {
  pctMIC: { card: 'tmic', label: 'fT>MIC', unit: '%', free: true },
  day4Trough: { card: 'cmin', label: 'Vale D4', unit: 'mg/L' },
  sampleMic: { card: 'cmaxmic', label: 'C₊₃₀/MIC', unit: '' },
  cmaxTotalMic: { card: 'cmaxmic', label: 'Cmax/MIC', unit: '' },
  auc24: { card: 'auc', label: 'AUC₂₄', unit: 'mg·h/L', absolute: true },
  aucSS24: { card: 'auc', label: 'AUC₂₄,ss', unit: 'mg·h/L', absolute: true },
  aucMic: { card: 'auc', label: 'AUC₂₄/MIC', unit: 'h' },
  freeAucMic: { card: 'auc', label: 'fAUC₂₄/MIC', unit: 'h', free: true }
};

/** @type {Record<string, {field: keyof typeof metrics, lo?: number, hi?: number, joint?: boolean, descriptive?: string}>} */
const references = {
  meropenem: { field: 'pctMIC', lo: 40 },
  imipenem: { field: 'pctMIC', lo: 40 },
  ertapenem: { field: 'pctMIC', lo: 40 },
  cefepime: { field: 'pctMIC', lo: 60 },
  ceftazidime: { field: 'pctMIC', lo: 60 },
  ceftriaxone: { field: 'pctMIC', lo: 60 },
  ceftazAvi: { field: 'pctMIC', lo: 50, joint: true },
  piptazo: { field: 'pctMIC', lo: 50 },
  ampicSulb: { field: 'pctMIC', lo: 50 },
  oxacillin: { field: 'pctMIC', lo: 50 },
  amikacin: { field: 'sampleMic', lo: 8 },
  gentamicin: { field: 'sampleMic', lo: 8 },
  vancomycin: { field: 'auc24', lo: 400, hi: 600 },
  teicoplanin: { field: 'day4Trough', lo: 15, hi: 30 },
  linezolid: { field: 'aucMic', lo: 80, hi: 120 },
  polymyxinB: { field: 'aucSS24', lo: 50, hi: 100 },
  levofloxacin: { field: 'freeAucMic', descriptive: 'Limiar aproximado de 30–35 h' },
  ciprofloxacin: { field: 'aucMic', lo: 125 },
  fluconazole: { field: 'freeAucMic', lo: 100 },
  daptomycin: { field: 'aucMic' },
  metronidazole: { field: 'aucMic' },
  amphoB_lipo: { field: 'cmaxTotalMic' }
};

// Keep exact comparisons separate from the rounded UI fields. An explicit
// null in raw means there is no eligible measurement.
function measure(r, field) {
  return (r.raw ?? r)[field];
}

export function displayValue(r, field, limits = []) {
  const raw = measure(r, field);
  if (!Number.isFinite(raw)) return '—';
  const rounded = Number.isFinite(r[field]) ? r[field] : raw;
  const crosses = (value, limit) => Math.sign(raw - limit) !== Math.sign(value - limit);
  const cut = limits.find(n => Number.isFinite(n) && crosses(rounded, n));
  if (cut === undefined) return rounded === 0 && raw > 0 ? Number(raw.toPrecision(3)) : rounded;
  for (let digits = 1; digits <= 4; digits++) {
    const value = Number(raw.toFixed(digits));
    if (!limits.some(n => Number.isFinite(n) && crosses(value, n))) return value;
  }
  return (raw < cut ? '< ' : '> ') + cut;
}

export function displayConcentration(raw, threshold = undefined) {
  if (!Number.isFinite(raw)) return '—';
  const value = Number(raw.toPrecision(5));
  if (value === threshold && raw !== threshold) return (raw < threshold ? '< ' : '> ') + threshold;
  return value;
}

const troughLimits = {
  amikacin: 2.5, gentamicin: 0.5, cefepime: 20, linezolid: 8
};

export function displayTrough(sel, drug, r) {
  if (sel === 'teicoplanin') {
    const { lo, hi } = references[sel];
    return displayValue(r, 'day4Trough', [lo, hi]);
  }
  return displayValue(r, 'cmin', [troughLimits[sel]]);
}

function inhibitor(r) {
  return measure(r.avibactam ?? {}, 'pctMIC');
}

export function avibactamPercent(r) {
  return displayValue(r.avibactam ?? {}, 'pctMIC', [references.ceftazAvi.lo]);
}

function noComparison(sel, ref, r, value) {
  if (r.overlap) return 'Infusões sobrepostas';
  if (ref.field === 'sampleMic' && (r.continuous || !Number.isFinite(r.sampleTime))) {
    return 'Sem coleta válida 30 min após a infusão';
  }
  if (ref.field === 'day4Trough') {
    if (r.continuous || !Number.isFinite(r.day4Time)) return 'Sem vale pré-dose no dia 4';
    // Hanai et al., table 2. This loading regimen corresponds to a different
    // reference. It does not establish the indication or disease severity.
    if (r.loadingCount === 5 && r.loadingMgKg === 12 && r.loadingInterval === 12) {
      return 'Referência de 15–30 mg/L não aplicável a este ataque';
    }
  }
  if (metrics[ref.field].card === 'auc' && ref.field !== 'aucSS24') {
    if (!Number.isFinite(r.aucStart)) return 'Sem 24 h completas após a manutenção';
    if (!r.continuous && r.intH > 24) return 'AUC pós-dose · intervalo maior que 24 h';
    if (sel === 'vancomycin' && r.mic !== 1) return 'Referência restrita à MIC de 1 mg/L';
  }
  if (ref.joint && (!Number.isFinite(value) || !Number.isFinite(inhibitor(r)))) {
    return 'Alvo conjunto indisponível';
  }
  if (!Number.isFinite(value)) return 'Índice indisponível';
  if (ref.lo == null) return ref.descriptive ?? 'Sem corte universal';
  return null;
}

function classify(ref, value, drug, r) {
  const low = value < ref.lo;
  if (ref.joint) {
    const lowAvi = inhibitor(r) < ref.lo;
    if (!low && !lowAvi) return { level: 'ok', text: 'Alvo conjunto atingido' };
    const missing = low && lowAvi ? 'ambos' : low ? 'ceftazidima' : 'avibactam';
    return { level: 'danger', text: 'Alvo conjunto não atingido · ' + missing + ' abaixo de 50%' };
  }
  if (drug.activeFraction) {
    return { level: 'info', text: (low ? 'Abaixo' : 'Atingido') + ' · só ' + drug.activeName };
  }
  if (low) return { level: 'danger', text: 'Abaixo da referência' };
  if (value > ref.hi) return { level: ref.field === 'aucMic' ? 'warn' : 'danger', text: 'Acima da faixa' };
  const goal = ref.lo + (metrics[ref.field].unit === '%' ? '%' : '');
  return { level: 'ok', text: ref.hi == null ? 'Atinge ≥' + goal : 'Na faixa ' + ref.lo + '–' + ref.hi };
}

export function primaryMetric(sel, drug, r) {
  const ref = references[sel];
  const { field, lo, hi } = ref;
  const raw = measure(r, field);
  const reason = noComparison(sel, ref, r, raw);
  return {
    field, ...metrics[field],
    value: displayValue(r, field, sel === 'levofloxacin' ? [30, 35] : [lo, hi]),
    range: field === 'day4Trough' && !reason ? { lo, hi } : null,
    context: drug.tgt,
    classifiable: !reason,
    joint: !!ref.joint,
    status: reason ? { level: 'info', text: reason } : classify(ref, raw, drug, r)
  };
}

export function formatMetricValue(metric) {
  if (metric.value === '—') return metric.value;
  return metric.value + (metric.unit && metric.unit !== '%' ? ' ' : '') + metric.unit;
}

// Compare each phase with the specific presentation identified in drug.info.
// Vancocina CP specifies 2 h for 1 g. No fixed duration is inferred for 2 g.
function rateNotice(sel, phase, dose, minutes) {
  if (!(dose > 0 && minutes > 0)) return '';
  if (sel === 'vancomycin') {
    const tooFast = dose > 10 * minutes;
    const minTime = dose === 1000 ? 120 : 60;
    if (tooFast || minutes < minTime) {
      const duration = dose === 1000 ? '120 min para 1 g' : 'pelo menos 60 min';
      return phase + ' de ' + dose + ' mg em ' + minutes + ' min. Vancocina CP prevê ' + duration + ' e até 10 mg/min.';
    }
  }
  if (sel === 'levofloxacin') {
    // DailyMed §§2.1 and 2.5: only the three documented premix doses.
    const minTime = { 250: 60, 500: 60, 750: 90 }[dose];
    if (minTime && minutes < minTime) {
      return phase + ' de ' + dose + ' mg em ' + minutes + ' min. A bula americana do levofloxacino IV 5 mg/mL em glicose 5% indica pelo menos ' + minTime + ' min.';
    }
  }
  if (sel === 'fluconazole' && dose > 2 * 10 * minutes) {
    return phase + ' de ' + dose + ' mg em ' + minutes + ' min. Velocidade acima de 10 mL/min para Zoltec 2 mg/mL.';
  }
  return '';
}

export function getAlerts(sel, drug, r, gfr, ADV, state) {
  const ms = [];
  const adv = ADV[sel];
  if (adv) {
    ms.push(adv.adv, adv.model, '<span style="font-size:10px;font-style:italic;color:var(--tx3)">Ref: ' + adv.advRef + '</span>');
  }
  const ref = references[sel];
  const raw = r.raw ?? r;
  const value = raw[ref.field];
  const applicable = !noComparison(sel, ref, r, value);
  if (applicable && ref.hi != null && value > ref.hi && ref.field !== 'aucMic') {
    const { label, unit } = metrics[ref.field];
    const shown = displayValue(r, ref.field, [ref.hi]);
    ms.push(label + ' de ' + shown + ' ' + unit + ', acima da referência de ' + ref.hi + ' ' + unit + '.');
  }

  const limit = troughLimits[sel];
  if (!r.continuous && !r.overlap && limit && Number.isFinite(raw.cmin)) {
    const amino = ref.field === 'sampleMic';
    const above = amino ? raw.cmin >= limit : raw.cmin > limit;
    if (above) {
      const trough = displayTrough(sel, drug, r);
      const context = amino ? 'Possível acúmulo. Referência em adultos críticos <' + limit + ' mg/L.'
        : sel === 'cefepime' ? 'Valores acima de 20 mg/L se associam a maior risco de neurotoxicidade.'
          : 'Acima da faixa de monitorização de 2–8 mg/L.';
      ms.push('Vale de ' + trough + ' mg/L. ' + context);
    }
  }
  if (state) {
    const attack = state.ldc > 0 && rateNotice(sel, 'Ataque', state.ld, state.ldInf);
    const maintenance = rateNotice(sel, 'Manutenção', state.dose, state.inf);
    if (attack) ms.push(attack);
    if (maintenance) ms.push(maintenance);
  }
  return { ms, lv: 'warn' };
}
