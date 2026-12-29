import { avibactamPercent, displayConcentration, displayTrough, displayValue, formatMetricValue } from '../engine/pkpdTargets.js';

const FAMILY_BY_CAT = {
  Carbapenem: 'Beta-lactâmico',
  Cefalosporina: 'Beta-lactâmico',
  Penicilina: 'Beta-lactâmico',
  Aminoglicosídeo: 'Aminoglicosídeo',
  Glicopeptídeo: 'Glicopeptídeo',
  Fluoroquinolona: 'Fluoroquinolona',
  Antifúngico: 'Antifúngico',
  Lipopeptídeo: 'Lipopeptídeo',
  Nitroimidazol: 'Nitroimidazol',
  Oxazolidinona: 'Oxazolidinona',
  Polimixina: 'Polimixina'
};

/**
 * Map a drug category to its broader chemical/clinical family.
 * @param {string} cat
 * @returns {string}
 */
export function familyForCat(cat) {
  return FAMILY_BY_CAT[cat] || cat || '';
}

function targetLabel(metric) {
  // Retain the catalogue's cutoffs and fall back to the full wording if it changes.
  if (metric.joint) return metric.context
    .replace(' livre acima da MIC da associação e avibactam livre acima de ', ' fT>MIC e avibactam fT>')
    .replace(', cada um por ', ' · cada um ');
  return metric.context.replace(' do intervalo como referência experimental de classe', ' · alvo de classe');
}

function shadedInterval(result, metric) {
  if (metric.card === 'tmic') {
    const label = metric.joint ? 'Ceftazidima fT>MIC' : metric.label;
    return `${label} · ${result.ssStart}–${result.cminTime} h`;
  }
  if (metric.card === 'auc' && metric.field !== 'aucSS24' && result.aucStart != null) {
    return `AUC ${metric.free ? 'livre' : 'total'} · ${result.aucStart}–${result.aucStart + 24} h`;
  }
  return '';
}

function jointDetails(drug, state) {
  const split = mg => `${Number((mg * drug.activeFraction).toFixed(2))} mg de ceftazidima + ${Number((mg * drug.avibactam.activeFraction).toFixed(2))} mg de avibactam`;
  const attack = state.ld ? ` Ataque · ${split(state.ld)} por dose.` : '';
  return `Manutenção · ${split(state.dose)}.${attack} Ceftazidima total nas medidas secundárias de pico, vale e exposição.`;
}

function modelNote(drug, state, result, metric) {
  const notes = [];
  if (drug.activeFraction && !metric.joint) {
    const active = mg => Number((mg * drug.activeFraction).toFixed(2));
    const attack = state.ld ? ` Ataque · ${active(state.ld)} mg por dose.` : '';
    notes.push(`Curva parcial de ${drug.activeName} · ${active(state.dose)} dos ${state.dose} mg da associação.${attack}`);
  }
  if (drug.bindingPoints) notes.push('Fração livre por interpolação da ligação proteica.');
  if (drug.noFree) notes.push('Pico total, inclusive fármaco encapsulado. Fração livre indisponível.');
  if (metric.field === 'day4Trough' && result.day4Time != null) {
    notes.push(`Vale do dia 4 em ${result.day4Time} h.`);
  }
  if (metric.field === 'sampleMic' && result.sampleTime != null) {
    notes.push(`Coleta em ${Number(result.sampleTime.toFixed(3))} h · ${Number(result.raw.sample.toFixed(3))} mg/L.`);
  }
  if (result.continuous) {
    const css = displayConcentration(result.raw.css);
    const avi = result.avibactam;
    const free = displayConcentration(result.raw.freeCss, result.mic);
    const levels = avi
      ? `ceftazidima livre ${free} mg/L e avibactam livre ${displayConcentration(avi.raw.freeCss, 1)} mg/L`
      : `${css} mg/L no total` + (metric.free ? ` e ${free} mg/L livres` : '');
    notes.push(`Sem pausa. Concentração teórica no equilíbrio · ${levels}.`);
    if (metric.card === 'auc' && metric.field !== 'aucSS24') {
      const daily = metric.free ? result.raw.freeCss * 24 : result.raw.aucSS24;
      notes.push(`${metric.free ? 'f' : ''}AUC₂₄,ss · ${Number(daily.toPrecision(5))} mg·h/L.`);
    }
  }
  return notes.join(' ');
}

// Keep the original secondary order and move only when the main index changes.
const order = Array.from(document.querySelectorAll('#ms .mc'));

function promote(primary) {
  const main = document.getElementById('ms');
  if (main.firstElementChild === primary) return;

  const previous = main.querySelector('.primary');
  if (previous) {
    previous.classList.remove('primary');
    previous.querySelector('.msb').replaceChildren();
  }
  main.replaceChildren(primary, ...order.filter(card => card !== primary));
  primary.classList.add('primary');
}

export function renderMetrics(drug, state, r, metric) {
  document.getElementById('m-class').textContent = drug.pk;
  document.getElementById('m-class-s').textContent = familyForCat(drug.cat);
  const secondary = document.getElementById('secondary-context');
  secondary.hidden = !metric.joint;
  secondary.textContent = metric.joint ? jointDetails(drug, state) : '';
  document.getElementById('m-cmax').innerHTML = displayValue(r, 'cmax') + ' <span class="mu">mg/L</span>';
  document.getElementById('target-label').textContent = targetLabel(metric);
  const interval = shadedInterval(r, metric);
  document.getElementById('lg-fill').hidden = !interval;
  document.getElementById('lg-fill-text').textContent = interval;
  const day4 = metric.field === 'day4Trough';
  document.querySelector('#mc-cmin .ml').textContent = day4 ? metric.label : r.continuous ? 'Fim do intervalo' : 'Vale pré-dose';
  document.querySelector('#mc-cmin .tip').textContent = day4
    ? 'Concentração total antes da primeira dose do dia 4, entre 72 e 96 h.'
    : `Concentração total em ${r.cminTime} h, no fim do último ciclo completo.`;
  const trough = day4 ? metric.value : displayTrough(state.sel, drug, r);
  document.getElementById('m-cmin').innerHTML = trough === '—' ? trough : trough + ' <span class="mu">mg/L</span>';
  const auc = metric.card === 'auc' ? metric : { label: 'AUC₂₄/MIC', value: displayValue(r, 'aucMic'), unit: 'h' };
  const peak = metric.card === 'cmaxmic' ? metric : { label: 'Cmax/MIC', value: displayValue(r, 'cmaxTotalMic') };
  const time = metric.card === 'tmic' ? metric : { label: 'fT>MIC', value: displayValue(r, 'pctMIC'), unit: '%' };
  document.getElementById('mc-tmic').classList.toggle('joint', metric.joint);
  document.getElementById('mc-tmic').hidden = !!drug.noFree;
  const label = (metric.joint ? 'Ceftazidima ' : '') + metric.label;
  document.querySelector('#mc-tmic .ml').textContent = metric.joint ? label : time.label;
  document.getElementById('m-tmic').innerHTML = drug.noFree ? '' :
    time.value === '—' ? '—' : time.value + '<span class="mu">%</span>';
  document.querySelector('#mc-tmic .tip').textContent =
    `Tempo acima da MIC com concentração livre no intervalo de ${r.ssStart} a ${r.cminTime} h.`;
  document.querySelector('#mc-auc .ml').textContent = auc.label;
  document.getElementById('m-aucmic').innerHTML = auc.value == null || auc.value === '—'
    ? '—' : auc.value + ` <span class="mu">${auc.unit}</span>`;
  document.querySelector('#mc-auc .tip').textContent = auc.field === 'aucSS24'
    ? 'Exposição total média diária em equilíbrio, calculada pela manutenção e pela depuração.'
    : r.aucStart == null ? 'Sem 24 h completas a partir de uma dose de manutenção.'
    : `Área sob a curva ${auc.free ? 'livre' : 'total'} de ${r.aucStart} a ${r.aucStart + 24} h${auc.absolute ? '.' : ', dividida pela MIC.'}`;
  document.querySelector('#mc-cmaxmic .ml').textContent = peak.label;
  document.getElementById('m-cmaxmic').textContent = peak.value ?? '—';
  document.querySelector('#mc-cmaxmic .tip').textContent = peak.field === 'sampleMic'
    ? 'Concentração total 30 min após a última infusão de manutenção com coleta válida, dividida pela MIC.'
    : 'Pico total de toda a simulação, incluindo o ataque, dividido pela MIC.';

  const note = modelNote(drug, state, r, metric);
  document.getElementById('model-note').textContent = note;
  const primary = document.getElementById('mc-' + metric.card);
  promote(primary);
  const details = primary.querySelector('.msb');
  details.replaceChildren();
  const inhibitor = metric.joint ? avibactamPercent(r) : null;
  const second = metric.joint ? 'Avibactam fT>1 mg/L = ' + formatMetricValue({ value: inhibitor, unit: '%' }) : '';
  if (second) {
    const extra = document.createElement('div');
    extra.textContent = second;
    details.append(extra);
  }
  const { level, text } = metric.status;
  // Descriptive references already explain the absence of a cutoff.
  // Preserve specific reasons such as a missing collection or an invalid window.
  const explained = !metric.classifiable && (text === 'Sem corte universal'
    || metric.context.toLowerCase().includes(text.toLowerCase()));
  const verdict = explained ? '' : text;
  if (verdict) {
    const status = document.createElement('span');
    if (metric.classifiable) status.className = 'badge ' + level;
    status.textContent = verdict;
    details.append(status);
  }

  const reading = metric.value === '—' ? 'indisponível' : formatMetricValue(metric);
  return [label + ' · ' + reading, second, verdict, metric.context, `Curva 0–${r.totalH} h`, interval, note, secondary.textContent]
    .filter(Boolean).join(' · ');
}
