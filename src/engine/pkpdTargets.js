// PK/PD references for the educational scenarios. The fraction, observation
// window and comparison belong to the reference, not to the display card.
export const UNCERTAINTY_DRUGS = {
  teicoplanin: { reason: 'distribuição multicompartimental' },
  voriconazole: { reason: 'metabolismo saturável' },
  amphoB_lipo: { reason: 'encapsulação lipossomal' }
};

const metrics = {
  pctMIC: { card: 'tmic', label: 'fT>MIC', unit: '%', free: true },
  pct4MIC: { card: 'tmic', label: 'fT>4×MIC', unit: '%', free: true, multiplier: 4 },
  cmin: { card: 'cmin', label: 'Vale', unit: 'mg/L' },
  maintenancePeakMic: { card: 'cmaxmic', label: 'Cmax/MIC', unit: '' },
  cmaxTotalMic: { card: 'cmaxmic', label: 'Cmax/MIC', unit: '' },
  auc24: { card: 'auc', label: 'AUC₂₄', unit: 'mg·h/L', absolute: true },
  aucSS24: { card: 'auc', label: 'AUC₂₄,ss', unit: 'mg·h/L', absolute: true },
  aucMic: { card: 'auc', label: 'AUC₂₄/MIC', unit: '' },
  freeAucMic: { card: 'auc', label: 'fAUC₂₄/MIC', unit: '', free: true }
};

const betaMinimum = {
  meropenem: 40, imipenem: 40, ertapenem: 40,
  cefepime: 60, ceftazidime: 50, ceftazAvi: 50, ceftriaxone: 60,
  piptazo: 50, ampicSulb: 50, oxacillin: 50
};

function betaOptions(sel) {
  const lo = betaMinimum[sel];
  const strict = sel === 'cefepime' || sel === 'ampicSulb';
  const result = [
    { id: 'experimental', label: 'Referência inicial ' + (strict ? '>' : '≥') + lo + '%', field: 'pctMIC', lo, strict },
    { id: 'consensus', label: 'Individualização · 100% (2026)', field: 'pctMIC', lo: 100 },
    { id: 'fourfold', label: 'Exploratório · 100% acima de 4×MIC', field: 'pct4MIC', lo: 100 }
  ];
  if (sel === 'ceftazAvi') result.unshift({ id: 'joint', label: 'Alvo conjunto · 50% para ambos', field: 'pctMIC', lo: 50 });
  if (sel === 'ampicSulb') result.push({ id: 'tissue', label: 'Microdiálise · >70%', field: 'pctMIC', lo: 70, strict: true });
  if (sel === 'piptazo') result.push({ id: 'bacteremia', label: 'Bacteremia por P. aeruginosa · >60,68%', field: 'pctMIC', lo: 60.68, strict: true });
  return result;
}

function aminoOptions(amikacin) {
  return [
    { id: 'classic', label: 'Pico total/MIC · clássico ≥8', field: 'maintenancePeakMic', lo: 8, trough: amikacin ? 4 : 1 },
    { id: 'idsa', label: 'ITU complicada · IDSA 2026', field: 'auc24', lo: amikacin ? 200 : 80, hi: amikacin ? 300 : 120, trough: amikacin ? 5 : 1 },
    { id: 'icu', label: 'UTI · referência de 2020', field: 'maintenancePeakMic', lo: 8, trough: amikacin ? 2.5 : 0.5 }
  ];
}

const references = {
  amikacin: aminoOptions(true),
  gentamicin: [
    ...aminoOptions(false),
    { id: 'empirical', label: 'Gram-negativos · empírico ≥24 h', field: 'auc24', lo: 80, hi: 100, trough: 1 }
  ],
  vancomycin: [
    { id: 'mrsa', label: 'MRSA invasivo · MIC de referência 1 mg/L', field: 'auc24', lo: 400, hi: 600 },
    { id: 'ratio', label: 'MIC simulada · exploratório', field: 'aucMic' }
  ],
  teicoplanin: [
    { id: 'standard', label: 'MRSA não complicado', field: 'cmin', lo: 15, hi: 30 },
    { id: 'severe', label: 'MRSA grave ou complicado', field: 'cmin', lo: 20, hi: 40 }
  ],
  linezolid: [
    { id: 'efficacy', label: 'Exposição relativa · 80–120', field: 'aucMic', lo: 80, hi: 120 },
    { id: 'trough', label: 'Vale total · consenso de 2022', field: 'cmin', lo: 2, hi: 8 }
  ],
  polymyxinB: [{ id: 'exposure', label: 'Exposição proposta no equilíbrio', field: 'aucSS24', lo: 50, hi: 100 }],
  voriconazole: [{ id: 'illustrative', label: 'Vale ilustrativo', field: 'cmin', lo: 2, hi: 5.5 }],
  levofloxacin: [
    { id: 'pneumococcus', label: 'Pneumococo respiratório · livre >33,7', field: 'freeAucMic', lo: 33.7, strict: true },
    { id: 'pneumonia', label: 'Pneumonia hospitalar · total ≥87', field: 'aucMic', lo: 87 }
  ],
  ciprofloxacin: [
    { id: 'historical', label: 'Exposição total · Forrest 1993', field: 'aucMic', lo: 125 },
    { id: 'peak', label: 'Pico total · exploratório >10', field: 'cmaxTotalMic', lo: 10, strict: true }
  ],
  fluconazole: [
    { id: 'invasive', label: 'Candidíase invasiva · livre ≥100', field: 'freeAucMic', lo: 100 },
    { id: 'experimental', label: 'AUC total · descritiva', field: 'aucMic' }
  ],
  daptomycin: [{ id: 'descriptive', label: 'Exposição total', field: 'aucMic' }],
  metronidazole: [
    { id: 'peak', label: 'Pico total', field: 'cmaxTotalMic' },
    { id: 'exposure', label: 'Exposição total', field: 'aucMic' }
  ],
  amphoB_lipo: [{ id: 'illustrative', label: 'Pico total ilustrativo', field: 'cmaxTotalMic' }]
};

export function targetOptions(sel, drug) {
  return drug.tt === 'tmic' ? betaOptions(sel) : references[sel];
}

function reference(sel, drug, context) {
  const options = targetOptions(sel, drug);
  return options.find(option => option.id === context) || options[0];
}

// Extra digits only if rounding would put a measurement on the wrong
// side of a reference. Retain the inequality even at sub-display precision.
function displayValue(r, field, limits) {
  const raw = r.raw?.[field] ?? r[field];
  if (!Number.isFinite(raw)) return '—';
  const rounded = r[field] ?? raw;
  const crosses = (value, limit) => (raw < limit) !== (value < limit) || (raw > limit) !== (value > limit);
  if (!limits.some(limit => crosses(rounded, limit))) return rounded;
  for (let digits = 1; digits <= 4; digits++) {
    const value = Number(raw.toFixed(digits));
    if (!limits.some(limit => crosses(value, limit))) return value;
  }
  const limit = limits.find(n => crosses(rounded, n));
  return (raw < limit ? '< ' : '> ') + limit;
}

export function displayTrough(sel, drug, r, context = '') {
  const ref = reference(sel, drug, context);
  const limits = ref.field === 'cmin' ? [ref.lo, ref.hi] : sel === 'linezolid' ? [2, 8] : [ref.trough];
  return displayValue(r, 'cmin', limits);
}

export function avibactamPercent(r) {
  return displayValue(r.avibactam ?? {}, 'pctMIC', [50]);
}

function classify(ref, value, drug, r) {
  if (!Number.isFinite(value)) return { level: 'info', text: 'Índice indisponível' };
  if (ref.lo == null) return { level: 'info', text: 'Sem corte universal' };
  if (ref.id === 'empirical' && r.intH < 24) return { level: 'info', text: 'Intervalo <24 h' };
  const low = ref.strict ? value <= ref.lo : value < ref.lo;
  const inhibitor = r.avibactam?.raw?.pctMIC;
  if (ref.id === 'joint' && Number.isFinite(inhibitor)) {
    return low || inhibitor < 50
      ? { level: 'danger', text: 'Alvo conjunto não atingido' }
      : { level: 'ok', text: 'Alvo conjunto atingido' };
  }
  if (drug.activeFraction) {
    return { level: 'info', text: (low ? 'Abaixo' : 'Atingido') + ' · só ' + drug.activeName };
  }
  if (low) return { level: 'danger', text: 'Abaixo da referência' };
  if (value > ref.hi) return { level: ref.id === 'efficacy' ? 'warn' : 'danger', text: 'Acima da faixa' };
  return { level: 'ok', text: ref.hi == null ? 'Atinge ' + (ref.strict ? '>' : '≥') + ref.lo : 'Na faixa ' + ref.lo + '–' + ref.hi };
}

export function primaryMetric(sel, drug, r, context = '') {
  const ref = reference(sel, drug, context);
  const field = ref.field;
  const raw = r.raw?.[field] ?? r[field];
  const value = displayValue(r, field, [ref.lo, ref.hi]);
  return {
    field, value, ...metrics[field],
    range: field === 'cmin' ? { lo: ref.lo, hi: ref.hi } : null,
    status: classify(ref, raw, drug, r)
  };
}

export function formatMetricValue(metric) {
  if (metric.value === '—') return metric.value;
  return metric.value + (metric.unit && metric.unit !== '%' ? ' ' : '') + metric.unit;
}

export function getAlerts(sel, drug, r, gfr, ADV, context = '') {
  const ms = [];
  const adv = ADV[sel];
  if (adv) {
    ms.push(adv.adv, adv.model, '<span style="font-size:10px;font-style:italic;color:var(--tx3)">Ref: ' + adv.advRef + '</span>');
  }
  const ref = reference(sel, drug, context);
  const raw = r.raw ?? r;
  let lv = 'warn';
  const trough = displayTrough(sel, drug, r, context);
  if (sel === 'vancomycin' && raw.auc24 > 600) {
    ms.push('AUC₂₄ = ' + displayValue(r, 'auc24', [600]) + ' mg·h/L, acima da referência de 600 mg·h/L.');
  }
  if (sel === 'polymyxinB' && raw.aucSS24 > 100) {
    ms.push('AUC₂₄,ss = ' + displayValue(r, 'aucSS24', [100]) + ' mg·h/L, acima da faixa proposta de 50–100 mg·h/L.');
  }
  if (ref.trough && raw.cmin >= ref.trough) {
    ms.push('Vale de ' + trough + ' mg/L. Referência de acúmulo neste cenário abaixo de ' + ref.trough + ' mg/L.');
  }
  if (sel === 'linezolid' && (raw.cmin < 2 || raw.cmin > 8)) {
    ms.push('Vale de ' + trough + ' mg/L fora da faixa de 2–8 mg/L do consenso de 2022.');
  }
  if (ref.field === 'cmin' && sel !== 'linezolid' && (raw.cmin < ref.lo || raw.cmin > ref.hi)) {
    ms.push('Vale simulado de ' + trough + ' mg/L fora da referência de ' + ref.lo + '–' + ref.hi + ' mg/L.');
  }
  if (ms.length > (adv ? 3 : 0)) lv = 'danger';
  if (ref.id === 'joint' && Number.isFinite(r.avibactam?.raw?.pctMIC)) {
    ms.push('Avibactam livre acima de 1 mg/L por ' + avibactamPercent(r) + '% do intervalo. Referência conjunta ≥50% para cada componente.');
  } else if (drug.activeFraction) {
    ms.push('Avaliação parcial de ' + drug.activeName + '.');
  }
  if (drug.activeFraction && lv !== 'danger') lv = 'info';
  if (!drug.fixedClearance && gfr < 30 && drug.fr > 0.3) {
    ms.push('Função renal reduzida no modelo. Meia-vida estimada de ' + r.adjHL + ' h.');
  }
  if (!drug.fixedClearance && gfr >= 130 && drug.fr > 0.5) {
    ms.push('Depuração renal aumentada no modelo. A exposição pode diminuir.');
  }
  return { ms, lv };
}
