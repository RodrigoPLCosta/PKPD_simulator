/**
 * Controls module — event listeners, input sync, undo, mobile drawer.
 * This is the "glue" module that connects UI inputs to the PK engine.
 */
import { D, SCENARIOS } from '../drugs/index.js';
import { targetOptions, displayTrough } from '../engine/pkpdTargets.js';
import { simulate } from '../engine/pkEngine.js';
import { classifyGFR, renalRec } from '../engine/renalAdjust.js';
import { updateChart } from './chart.js';
import { updateClinicalCards, updateClinicalTabs } from './clinicalPanel.js';
import { clampInfusionMinutes, getContinuousInfusionMinutes, getWeightBasedDose } from './controlLogic.js';
import { getDefaultDrugState } from './drugState.js';
import { MIC_STEPS, micFromSlider, sliderFromMic } from './micScale.js';
import { applyScenarioPatch } from './scenarioState.js';
import { cloneUIState, uiStatesEqual } from './uiState.js';
import { buildPkInfoViewModel, renderPkInfoHtml } from './viewModels.js';
import {
  primaryMetric,
  familyForCat,
  injectMetricIcons,
  renderStatusBadge
} from './metricCards.js';
import { icon, setIcon } from './icons.js';
import { isFavorite, sortByFavorite, toggleFavorite } from './favorites.js';

/**
 * Map a GFR value to a {level, label, desc} for the renal pill.
 * A single renal rule covering all rates also applies at high filtration.
 */
function getRenalPillState(drug, gfr) {
  const cls = classifyGFR(gfr);
  let level = 'ok';
  if (cls.t === 'DRC G2' || cls.t === 'DRC G3') level = 'warn';
  else if (cls.t === 'DRC G4' || cls.t === 'G5/Dial.') level = 'danger';
  else if (cls.t === 'ARC') level = 'warn';
  const rec = renalRec(drug, gfr);
  let desc;
  const universalRule = drug.ren?.length === 1 && drug.ren[0].g === 0;
  if (rec && (gfr < 90 || universalRule)) desc = rec;
  else if (cls.t === 'ARC') desc = 'Clearance aumentado pode reduzir a exposição no modelo.';
  else desc = 'Sem ajuste de dose recomendado';
  const label = cls.t.startsWith('DRC') || cls.t.startsWith('G5') ? 'Reduzida' : cls.t;
  return { level, label, desc };
}

/**
 * Inject an inline SVG icon for every element with a `data-ic` attribute.
 * Idempotent — re-running won't double-inject because setIcon replaces innerHTML.
 */
function injectDataIcons(root = document) {
  const els = root.querySelectorAll('[data-ic]');
  els.forEach((el) => {
    const name = el.getAttribute('data-ic');
    if (name && el instanceof HTMLElement) setIcon(el, name);
  });
}

let sel = 'meropenem';
let cmpData = null;
let activeClassFilter = 'all';
let activeDrugSearch = '';

// DOM references
const ldToggle = document.getElementById('ld-toggle');
const ldContent = document.getElementById('ld-content');
const scEl = document.getElementById('scenarios');
const targetSelect = document.getElementById('target-context');

// Dose formatting
function formatDose(mg) { return mg >= 1000 ? (mg / 1000) + 'g' : mg + 'mg'; }
function formatMgKgBadge(dose, wt) {
  const rate = dose / wt;
  // Preserve exact quarter-unit regimens such as 1.25 mg/kg.
  return (Number.isInteger(rate * 4) ? rate : Math.round(rate * 10) / 10) + ' mg/kg';
}
function getInfusionMaxMinutes() {
  return parseFloat(document.getElementById('inf-n').max) || 1440;
}
function setInfusionMinutes(minutes) {
  const nextInf = clampInfusionMinutes(minutes, getInfusionMaxMinutes());
  document.getElementById('inf-n').value = nextInf;
  document.getElementById('inf').value = nextInf;
  return nextInf;
}
function setLoadingDoseVisibility(isOpen) {
  ldToggle.setAttribute('aria-expanded', String(isOpen));
  ldContent.style.display = isOpen ? 'block' : 'none';
  ldToggle.classList.toggle('open', isOpen);
}
function getCurrentUIState() {
  return {
    sel,
    targetContext: targetSelect.value,
    scenario: scEl.querySelector('.active')?.textContent,
    dose: parseFloat(document.getElementById('dose-n').value) || 0,
    int: parseFloat(document.getElementById('int-n').value) || 0,
    inf: parseFloat(document.getElementById('inf-n').value) || 0,
    mic: micFromSlider(document.getElementById('mic').value),
    gfr: parseFloat(document.getElementById('gfr-n').value) || 120,
    wt: parseFloat(document.getElementById('wt-n').value) || 70,
    ld: parseFloat(document.getElementById('ld-n').value) || 0,
    ldc: parseInt(document.getElementById('ldc-n').value) || 0,
    ldi: parseFloat(document.getElementById('ldi-n').value) || 12,
    ldOpen: ldContent.style.display !== 'none'
  };
}
function applyUIState(state) {
  if (state.targetContext) targetSelect.value = state.targetContext;
  document.getElementById('dose').value = state.dose;
  document.getElementById('dose-n').value = state.dose;
  document.getElementById('int').value = state.int;
  document.getElementById('int-n').value = state.int;
  setInfusionMinutes(state.inf);
  document.getElementById('mic').value = sliderFromMic(state.mic);
  document.getElementById('mic-n').value = state.mic;
  document.getElementById('gfr').value = state.gfr;
  document.getElementById('gfr-n').value = state.gfr;
  document.getElementById('wt').value = state.wt;
  document.getElementById('wt-n').value = state.wt;
  document.getElementById('ld').value = state.ld;
  document.getElementById('ld-n').value = state.ld;
  document.getElementById('ldc').value = state.ldc;
  document.getElementById('ldc-n').value = state.ldc;
  document.getElementById('ldi').value = state.ldi;
  document.getElementById('ldi-n').value = state.ldi;
  scEl.querySelectorAll('.sc-btn').forEach(b => b.classList.toggle('active', b.textContent === state.scenario));
  setLoadingDoseVisibility(state.ldOpen);
  syncDoseBtns();
  syncIntBtns();
  syncInfBtns();
  syncMgKgBadge();
}
function syncMgKgBadge() {
  const drug = D[sel];
  const badge = document.getElementById('mgkg-badge');
  if (!drug.mgkg) {
    badge.textContent = '';
    return;
  }
  const wt = parseFloat(document.getElementById('wt-n').value) || 70;
  const dose = parseFloat(document.getElementById('dose-n').value) || 0;
  badge.textContent = formatMgKgBadge(dose, wt);
}

// ─── Sync helpers ───
function syncDoseBtns() {
  const v = parseFloat(document.getElementById('dose-n').value);
  document.getElementById('dose-btns').querySelectorAll('.dose-btn').forEach(function (b) {
    b.classList.toggle('on', parseFloat(b.dataset.v) === v);
  });
}
function syncIntBtns() {
  const v = parseInt(document.getElementById('int-n').value);
  document.getElementById('int-btns').querySelectorAll('.int-btn').forEach(function (b) {
    b.classList.toggle('on', parseInt(b.dataset.v) === v);
  });
}
function syncInfBtns() {
  const v = parseFloat(document.getElementById('inf-n').value);
  document.getElementById('inf-btns').querySelectorAll('.inf-btn').forEach(function (b) {
    if (b.dataset.v === 'ci') {
      const intV = parseFloat(document.getElementById('int-n').value) || 8;
      b.classList.toggle('on', v === intV * 60);
    } else {
      b.classList.toggle('on', parseFloat(b.dataset.v) === v);
    }
  });
}

// ─── Button renderers ───
function renderDoseButtons(drug, currentDose) {
  const container = document.getElementById('dose-btns');
  container.innerHTML = '';
  (drug.doses || []).forEach(function (v) {
    const b = document.createElement('button');
    b.className = 'dose-btn' + (v === currentDose ? ' on' : '');
    b.textContent = formatDose(v);
    b.dataset.v = v;
    b.addEventListener('click', function () {
      if (!_restoringUndo) pushUndo();
      document.getElementById('dose').value = v;
      document.getElementById('dose-n').value = v;
      container.querySelectorAll('.dose-btn').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      updateEdited();
    });
    container.appendChild(b);
  });
}

function renderIntButtons(ints, current) {
  const container = document.getElementById('int-btns');
  container.innerHTML = '';
  ints.forEach(function (v) {
    const b = document.createElement('button');
    b.className = 'int-btn' + (v === current ? ' on' : '');
    b.textContent = v + 'h';
    b.dataset.v = v;
    b.addEventListener('click', function () {
      if (!_restoringUndo) pushUndo();
      const oldInt = parseFloat(document.getElementById('int-n').value) || 8;
      const curInf = parseFloat(document.getElementById('inf-n').value) || 30;
      document.getElementById('int').value = v;
      document.getElementById('int-n').value = v;
      container.querySelectorAll('.int-btn').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      const nextInf = getContinuousInfusionMinutes(curInf, oldInt, v, getInfusionMaxMinutes());
      if (nextInf !== curInf) {
        setInfusionMinutes(nextInf);
        syncInfBtns();
      }
      updateEdited();
    });
    container.appendChild(b);
  });
}

function renderInfPresets(drug, currentInf) {
  const container = document.getElementById('inf-btns');
  container.innerHTML = '';
  (drug.infP || []).forEach(function (p) {
    const isCI = p.v === null;
    let val = isCI ? (parseFloat(document.getElementById('int-n').value) || 8) * 60 : p.v;
    const b = document.createElement('button');
    b.className = 'inf-btn' + (val === currentInf ? ' on' : '');
    b.textContent = p.l;
    b.dataset.v = isCI ? 'ci' : p.v;
    b.addEventListener('click', function () {
      if (!_restoringUndo) pushUndo();
      if (isCI) {
        const intV = parseFloat(document.getElementById('int-n').value) || 8;
        val = intV * 60;
      }
      setInfusionMinutes(val);
      container.querySelectorAll('.inf-btn').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      updateEdited();
    });
    container.appendChild(b);
  });
}

// ─── mg/kg dose sync ───
function updateMgKgDose() {
  const drug = D[sel];
  if (!drug.mgkg) return;
  const wt = parseFloat(document.getElementById('wt-n').value) || 70;
  const newDose = getWeightBasedDose(drug, wt);
  document.getElementById('dose').value = newDose;
  document.getElementById('dose-n').value = newDose;
}

// ─── Select drug ───
function selectDrug(k) {
  sel = k;
  const d = D[k];
  const options = targetOptions(k, d);
  targetSelect.replaceChildren(...options.map(({ id, label }) => new Option(label, id)));
  document.getElementById('target-control').hidden = options.length < 2;
  document.getElementById('selected-drug-name').textContent = d.l;
  const catEl = document.getElementById('selected-drug-cat');
  if (catEl) catEl.textContent = d.cat;
  const currentState = getCurrentUIState();
  const nextState = getDefaultDrugState(k, d, currentState.wt, { gfr: currentState.gfr });
  // Keep exact weight-based presets representable over the full weight range.
  const presets = SCENARIOS.filter(s => s.d === k);
  const weight = document.getElementById('wt');
  const rates = presets.map(s => s.p.doseMgKg).filter(Boolean);
  const loading = presets.map(s => s.p.ldMgKg ? s.p.ldMgKg * weight.max : s.p.ld || 0);
  for (const id of ['dose', 'dose-n']) {
    const field = document.getElementById(id);
    field.min = Math.min(d.dMin || 50, ...rates.map(rate => rate * weight.min));
    field.max = Math.max(d.dMax || 6000, ...rates.map(rate => rate * weight.max));
    field.step = rates.length ? 0.25 : 1;
  }
  for (const id of ['ld', 'ld-n']) {
    const field = document.getElementById(id);
    field.max = Math.max(d.dMax || 6000, ...loading);
    field.step = rates.length ? 0.25 : 1;
  }
  renderDoseButtons(d, nextState.dose);
  renderIntButtons(d.ints || [d.int], nextState.int);
  renderInfPresets(d, nextState.inf);

  // Filter scenarios
  let hasScenarios = false;
  scEl.querySelectorAll('.sc-btn').forEach(function (btn) {
    const show = btn.dataset.drug === k;
    btn.style.display = show ? '' : 'none';
    btn.classList.remove('active');
    if (show) hasScenarios = true;
  });
  const scHeader = scEl.previousElementSibling;
  scEl.style.display = hasScenarios ? '' : 'none';
  if (scHeader && scHeader.classList.contains('st')) scHeader.style.display = hasScenarios ? '' : 'none';

  document.getElementById('lg-c').style.background = d.col;
  document.getElementById('ch-t').textContent = d.l;
  document.getElementById('ch-s').textContent = d.cat;
  document.getElementById('std-ref').style.display = 'block';
  document.getElementById('std-ref').innerHTML = '<b>Exemplo</b> · ' + d.std.replace(/^Exemplo (de )?/i, '');
  document.getElementById('dg').querySelectorAll('.db').forEach(function (b) { b.classList.toggle('on', b.dataset.k === k); });
  applyUIState(nextState);
  update();
}

function updateDrugFilter() {
  const query = activeDrugSearch.trim().toLowerCase();
  document.querySelectorAll('.db').forEach(function (b) {
    const dk = b.dataset.k;
    const d = D[dk];
    const matchesClass = activeClassFilter === 'all' || d.cat === activeClassFilter;
    const haystack = (d.l + ' ' + d.cat + ' ' + dk).toLowerCase();
    const matchesSearch = !query || haystack.includes(query);
    b.style.display = matchesClass && matchesSearch ? '' : 'none';
  });
}

function scenarioImpactText(scenario) {
  if (scenario.p.gfr && scenario.p.gfr >= 150) return 'Simula ARC';
  if (scenario.p.inf && scenario.p.inf >= 180) return 'Aumenta fT>MIC';
  if (scenario.p.ld || scenario.p.ldc) return 'Dose de ataque';
  if (scenario.p.int && scenario.p.int >= 24) return 'Intervalo longo';
  if (scenario.p.dose) return 'Dose otimizada';
  return 'Preset clínico';
}

// ─── Shared chart reference ───
const chartRef = { chart: null };
export function getChartRef() { return chartRef; }

function updateEdited() {
  scEl.querySelector('.active')?.classList.remove('active');
  syncMgKgBadge();
  syncDoseBtns();
  syncIntBtns();
  syncInfBtns();
  update();
}

function modelNote(drug, state, result, metric) {
  const notes = [];
  if (drug.activeFraction) {
    const active = mg => Number((mg * drug.activeFraction).toFixed(2));
    const attack = state.ld ? ` Ataque de ${active(state.ld)} mg por dose do mesmo componente.` : '';
    if (result.avibactam) {
      const split = mg => `${active(mg)} mg de ceftazidima + ${Number((mg * drug.avibactam.activeFraction).toFixed(2))} mg de avibactam`;
      notes.push(`Manutenção · ${split(state.dose)}.`);
      if (state.ld) notes.push(`Ataque · ${split(state.ld)} por dose.`);
    } else notes.push(`Curva parcial de ${drug.activeName}. Dos ${state.dose} mg da associação, ${active(state.dose)} mg correspondem ao componente simulado.${attack}`);
  }
  if (result.avibactam && state.targetContext !== 'joint') notes.push('Curva de ceftazidima isolada.');
  if (metric.card === 'tmic') notes.push(`Intervalo avaliado de ${result.ssStart} a ${result.cminTime} h.`);
  if (drug.bindingPoints) notes.push('Fração livre estimada por interpolação da ligação proteica.');
  if (drug.noFree) notes.push('Curva total ilustrativa. A fração livre não é estimada para a formulação lipossomal.');
  if (state.sel === 'voriconazole') notes.push('Curva ilustrativa. O modelo linear não reproduz o metabolismo saturável.');
  if (state.sel === 'teicoplanin') notes.push(`Vale simulado na hora ${result.cminTime}. O equilíbrio não é garantido.`);
  if (metric.field === 'maintenancePeakMic' && result.maintenancePeak != null) {
    notes.push(`Pico de manutenção ao fim da infusão de ${state.inf} min · ${result.maintenancePeak} mg/L.`);
  }
  if (metric.card === 'auc' && metric.field !== 'aucSS24') {
    notes.push(`AUC ${metric.free ? 'livre' : 'total'} observada de ${result.totalH - 24} a ${result.totalH} h.`);
  }
  return notes.join(' ');
}

// ─── Main update ───
let displayedSimulation;
function update() {
  const state = getCurrentUIState();
  const { dose, int: intv, inf: infn, mic: micv, gfr, wt, ld, ldc, ldi } = state;
  const drug = D[sel];

  // Renal pill (status + description)
  const renalState = getRenalPillState(drug, gfr);
  const renalPill = document.getElementById('renal-pill');
  if (renalPill) renalPill.setAttribute('data-status', renalState.level);
  const gb = document.getElementById('gfr-b');
  gb.textContent = renalState.label;
  gb.removeAttribute('style');
  document.getElementById('renal-rec').textContent = renalState.desc;

  const r = simulate(dose, intv, infn, drug, gfr, micv, wt, ld, ldc, ldi, sel);
  displayedSimulation = { state, result: r };

  // Metrics — values
  document.getElementById('m-class').textContent = drug.pk;
  document.getElementById('m-class-s').textContent = familyForCat(drug.cat);
  document.getElementById('m-cmax').innerHTML = r.cmax + ' <span class="mu">mg/L</span>';
  document.getElementById('m-cmin').innerHTML = displayTrough(sel, drug, r, state.targetContext) + ' <span class="mu">mg/L</span>';
  const context = state.targetContext;
  targetSelect.title = targetSelect.selectedOptions[0]?.textContent || '';
  const metric = primaryMetric(sel, drug, r, context);
  const auc = metric.card === 'auc' ? metric : { label: 'AUC₂₄/MIC', value: r.aucMic };
  const peak = metric.card === 'cmaxmic' ? metric : { label: 'Cmax/MIC', value: r.cmaxTotalMic };
  const time = metric.card === 'tmic' ? metric : { label: 'fT>MIC', value: r.pctMIC };
  document.getElementById('mc-tmic').hidden = !!drug.noFree;
  document.querySelector('#mc-tmic .ml').textContent = time.label;
  document.getElementById('m-tmic').innerHTML = drug.noFree ? '' : time.value + '<span class="mu">%</span>';
  document.querySelector('#mc-tmic .tip').textContent =
    `Tempo acima de ${metric.multiplier === 4 ? '4 × a MIC' : 'uma MIC'} com concentração livre no intervalo de ${r.ssStart} a ${r.cminTime} h.`;
  document.querySelector('#mc-auc .ml').textContent = auc.label;
  document.getElementById('m-aucmic').innerHTML = auc.value + (auc.unit ? ` <span class="mu">${auc.unit}</span>` : '');
  document.querySelector('#mc-auc .tip').textContent = auc.field === 'aucSS24'
    ? 'Exposição média diária em equilíbrio, estimada pela dose de manutenção e pelo clearance.'
    : `Área sob a curva ${auc.free ? 'livre' : 'total'} de ${r.totalH - 24} a ${r.totalH} h${auc.absolute ? '.' : ', dividida pela MIC.'}`;
  document.querySelector('#mc-cmaxmic .ml').textContent = peak.label;
  document.getElementById('m-cmaxmic').textContent = peak.value ?? '—';
  document.querySelector('#mc-cmaxmic .tip').textContent = peak.field === 'maintenancePeakMic'
    ? 'Concentração total ao fim da infusão do último ciclo completo de manutenção, dividida pela MIC.'
    : 'Pico total de toda a simulação, incluindo o ataque, dividido pela MIC.';

  document.getElementById('model-note').textContent = modelNote(drug, state, r, metric);
  for (const id of ['tmic', 'auc', 'cmaxmic', 'cmin']) {
    const active = metric.card === id;
    document.getElementById('mc-' + id).classList.toggle('primary', active);
    document.getElementById('m-' + id + '-s').innerHTML = active ? renderStatusBadge(metric.status) : '';
  }

  // PK Info card
  const pkInfoViewModel = buildPkInfoViewModel(drug, r, wt);
  document.getElementById('pk-info').innerHTML = renderPkInfoHtml(pkInfoViewModel);
  document.getElementById('pk-below-title').textContent = 'Parâmetros PK — ' + drug.l;

  // Flash animation
  document.querySelectorAll('.mv').forEach(function (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); });

  // Clinical summary cards + tabbed deep-dive
  updateClinicalCards(sel, drug, r, gfr, context);
  updateClinicalTabs(sel, drug, r, gfr, context);

  // Chart
  document.getElementById('lg-cmp-item').style.display = cmpData ? 'flex' : 'none';
  const viewSel = document.getElementById('chart-view');
  const viewVal = viewSel ? viewSel.value : 'auto';
  const viewMaxH = viewVal === 'auto' ? null : parseInt(viewVal, 10);
  updateChart(chartRef, sel, drug, r, micv, intv, cmpData, viewMaxH, context);
}

// ─── Undo system ───
let undoStack = [];
const MAX_UNDO = 30;
let _restoringUndo = false;
const undoBtn = document.getElementById('btn-undo');

function captureState() {
  return cloneUIState(getCurrentUIState());
}
function pushUndo(st = captureState()) {
  if (undoStack.length > 0 && uiStatesEqual(undoStack[undoStack.length - 1], st)) return;
  undoStack.push(st);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  undoBtn.disabled = false; undoBtn.style.opacity = '1';
}
function popUndo() {
  if (undoStack.length === 0) return;
  const st = undoStack.pop();
  _restoringUndo = true;
  if (st.sel !== sel) {
    selectDrug(st.sel);
  }
  applyUIState(st);
  update();
  _restoringUndo = false;
  if (undoStack.length === 0) { undoBtn.disabled = true; undoBtn.style.opacity = '.4'; }
}

// ─── Init all controls ───
export function initControls() {
  injectMetricIcons();
  injectDataIcons();

  // Class tabs
  const classes = [...new Set(Object.values(D).map(function (d) { return d.cat; }))];
  const ctEl = document.getElementById('class-tabs');
  const allBtn = document.createElement('button');
  allBtn.textContent = 'Todos'; allBtn.className = 'on'; allBtn.dataset.c = 'all';
  allBtn.addEventListener('click', function () { filterClass('all'); });
  ctEl.appendChild(allBtn);
  classes.forEach(function (c) {
    const b = document.createElement('button'); b.textContent = c; b.dataset.c = c;
    b.addEventListener('click', function () { filterClass(c); });
    ctEl.appendChild(b);
  });

  function filterClass(c) {
    activeClassFilter = c;
    ctEl.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === c); });
    updateDrugFilter();
  }

  const drugSearch = document.getElementById('drug-search');
  drugSearch.addEventListener('input', function () {
    activeDrugSearch = this.value;
    updateDrugFilter();
  });

  // Drug buttons — vertical list with favorite stars
  const dg = document.getElementById('dg');
  function renderDrugList() {
    dg.innerHTML = '';
    const ordered = sortByFavorite(Object.keys(D));
    ordered.forEach(function (k) {
      const d = D[k];
      const fav = isFavorite(k);
      const b = document.createElement('button');
      b.className = 'db' + (k === sel ? ' on' : '');
      b.type = 'button';
      b.dataset.k = k;
      b.dataset.name = d.l;
      b.dataset.cat = d.cat;
      b.innerHTML =
        '<span class="db-info">' +
          '<span class="db-name">' + d.l + '</span>' +
          '<span class="db-cat">' + d.cat + '</span>' +
        '</span>' +
        '<span class="db-fav' + (fav ? ' on' : '') + '" role="button" tabindex="0" ' +
          'aria-label="' + (fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos') + '">' +
          icon(fav ? 'starFilled' : 'star', { size: 16 }) +
        '</span>';
      b.addEventListener('click', function (ev) {
        const target = /** @type {HTMLElement} */ (ev.target);
        if (target && target.closest('.db-fav')) {
          ev.stopPropagation();
          toggleFavorite(k);
          renderDrugList();
          updateDrugFilter();
          return;
        }
        if (!_restoringUndo) pushUndo();
        selectDrug(k);
      });
      const favBtn = b.querySelector('.db-fav');
      if (favBtn) {
        favBtn.addEventListener('keydown', function (ev) {
          const ke = /** @type {KeyboardEvent} */ (ev);
          if (ke.key === 'Enter' || ke.key === ' ') {
            ke.preventDefault();
            ke.stopPropagation();
            toggleFavorite(k);
            renderDrugList();
            updateDrugFilter();
          }
        });
      }
      dg.appendChild(b);
    });
  }
  renderDrugList();

  // Scenarios
  SCENARIOS.forEach(function (s) {
    const b = document.createElement('button');
    b.className = 'sc-btn';
    b.textContent = s.l;
    b.dataset.impact = scenarioImpactText(s);
    b.title = s.desc; b.dataset.drug = s.d;
    b.addEventListener('click', function () {
      if (!_restoringUndo) pushUndo();
      const currentState = getCurrentUIState();
      const defaultState = getDefaultDrugState(s.d, D[s.d], currentState.wt, { gfr: currentState.gfr });
      const scenarioState = { ...applyScenarioPatch(defaultState, s.p), scenario: s.l, targetContext: currentState.targetContext };
      selectDrug(s.d);
      applyUIState(scenarioState);
      update();
    });
    scEl.appendChild(b);
  });

  // Dual input sync
  const P = [
    { s: 'dose', n: 'dose-n' }, { s: 'int', n: 'int-n' }, { s: 'inf', n: 'inf-n' },
    { s: 'gfr', n: 'gfr-n' }, { s: 'wt', n: 'wt-n' },
    { s: 'ld', n: 'ld-n' }, { s: 'ldc', n: 'ldc-n' }, { s: 'ldi', n: 'ldi-n' }
  ];
  P.forEach(function (p) {
    const sl = document.getElementById(p.s), nm = document.getElementById(p.n);
    function commit(value) {
      const continuous = p.s === 'int' && document.querySelector('.inf-btn.on[data-v="ci"]');
      sl.value = value;
      if (nm.valueAsNumber !== sl.valueAsNumber) nm.value = sl.value;
      if (continuous) setInfusionMinutes(Number(sl.value) * 60);

      if (p.s === 'ld' || p.s === 'ldc') {
        const dose = document.getElementById('ld-n');
        const count = document.getElementById('ldc-n');
        if (Number(sl.value) === 0) {
          const other = p.s === 'ld' ? 'ldc' : 'ld';
          document.getElementById(other).value = document.getElementById(other + '-n').value = 0;
        } else if (p.s === 'ld' && !Number(count.value)) {
          count.value = document.getElementById('ldc').value = D[sel].defLd || 1;
        } else if (p.s === 'ldc' && !Number(dose.value)) {
          dose.value = document.getElementById('ld').value = document.getElementById('dose-n').value;
        }
      }
      if (p.s === 'wt') {
        const state = getCurrentUIState();
        const preset = SCENARIOS.find(s => s.l === state.scenario);
        if (preset?.p.doseMgKg) {
          applyUIState(applyScenarioPatch(state, preset.p));
          update();
          return;
        }
        updateMgKgDose();
      }
      updateEdited();
    }
    sl.addEventListener('input', () => commit(sl.value));
    nm.addEventListener('input', () => {
      // A partial number (e.g. 1 in 1000) must survive until typing is done.
      if (nm.value !== '' && nm.validity.valid) commit(nm.value);
    });
    function finishEditing() {
      if (nm.value === '') nm.value = sl.value;
      else if (nm.value !== sl.value) commit(nm.value);
    }
    nm.addEventListener('change', finishEditing);
    nm.addEventListener('blur', finishEditing);
  });

  // MIC controls
  const micSlider = document.getElementById('mic');
  const micDisplay = document.getElementById('mic-n');
  function updateMicDisplay() { micDisplay.value = micFromSlider(micSlider.value); }
  micSlider.addEventListener('input', function () { updateMicDisplay(); updateEdited(); });
  document.getElementById('mic-up').addEventListener('click', function () {
    if (!_restoringUndo) pushUndo();
    const idx = parseInt(micSlider.value);
    if (idx < MIC_STEPS.length - 1) { micSlider.value = idx + 1; updateMicDisplay(); updateEdited(); }
  });
  document.getElementById('mic-dn').addEventListener('click', function () {
    if (!_restoringUndo) pushUndo();
    const idx = parseInt(micSlider.value);
    if (idx > 0) { micSlider.value = idx - 1; updateMicDisplay(); updateEdited(); }
  });

  // Loading dose toggle
  ldToggle.addEventListener('click', function () {
    if (!_restoringUndo) pushUndo();
    const open = ldContent.style.display !== 'none';
    setLoadingDoseVisibility(!open);
  });

  // Compare
  document.getElementById('btn-snap').addEventListener('click', function () {
    const { state, result } = displayedSimulation;
    const { dose, int: interval, inf, wt, gfr, ld, ldc, ldi } = state;
    const loading = ld && ldc
      ? `ataque de ${ldc} × ${ld} mg` + (ldc > 1 ? ` a cada ${ldi} h` : '')
      : 'sem ataque';
    const label = `${D[state.sel].l} ${dose} mg a cada ${interval} h · infusão de ${inf} min · ${wt} kg · função renal ${gfr} mL/min · ${loading}`;
    const component = D[state.sel].activeName;
    cmpData = { pts: result.pts, cmax: result.cmax, label: component ? label + ' · curva de ' + component : label };
    document.getElementById('cmp-tag').style.display = 'inline';
    document.getElementById('cmp-tag').textContent = cmpData.label;
    document.getElementById('btn-clear').style.display = '';
    this.classList.add('on');
    update();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    cmpData = null;
    document.getElementById('cmp-tag').style.display = 'none';
    document.getElementById('btn-snap').classList.remove('on');
    this.style.display = 'none';
    update();
  });

  // Undo
  undoBtn.addEventListener('click', popUndo);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      const tag = document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault(); popUndo();
    }
  });

  // Undo hooks for sliders
  ['dose', 'int', 'inf', 'gfr', 'wt', 'ld', 'ldc', 'ldi', 'mic'].forEach(function (id) {
    const sl = document.getElementById(id);
    sl.addEventListener('mousedown', function () { if (!_restoringUndo) pushUndo(); });
    sl.addEventListener('touchstart', function () { if (!_restoringUndo) pushUndo(); }, { passive: true });
  });
  ['dose-n', 'int-n', 'inf-n', 'gfr-n', 'wt-n', 'ld-n', 'ldc-n', 'ldi-n'].forEach(function (id) {
    document.getElementById(id).addEventListener('focus', function () { if (!_restoringUndo) pushUndo(); });
  });

  // Mobile drawer
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sb-overlay');
  const fabBtn = document.getElementById('fab-params');

  function openDrawer() { sidebar.classList.add('drawer-open'); overlay.classList.add('show'); fabBtn.classList.add('hidden'); }
  function closeDrawer() {
    sidebar.classList.remove('drawer-open'); overlay.classList.remove('show'); fabBtn.classList.remove('hidden');
    setTimeout(function () { if (chartRef.chart) chartRef.chart.resize(); }, 350);
  }

  fabBtn.addEventListener('click', openDrawer);
  overlay.addEventListener('click', closeDrawer);

  let touchStartY = 0;
  sidebar.addEventListener('touchstart', function (e) { touchStartY = e.touches[0].clientY; }, { passive: true });
  sidebar.addEventListener('touchmove', function (e) {
    if (e.touches[0].clientY - touchStartY > 60 && sidebar.scrollTop <= 0) closeDrawer();
  }, { passive: true });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sidebar.classList.contains('drawer-open')) closeDrawer();
  });

  function checkViewport() {
    if (window.innerWidth > 768 && sidebar.classList.contains('drawer-open')) closeDrawer();
  }
  window.addEventListener('resize', function () { checkViewport(); if (chartRef.chart) chartRef.chart.resize(); });

  // PK-below toggle
  document.getElementById('pk-below').addEventListener('click', function () { this.classList.toggle('open'); });

  targetSelect.addEventListener('change', () => {
    pushUndo({ ...getCurrentUIState(), targetContext: displayedSimulation.state.targetContext });
    update();
  });

  // Chart view-window dropdown
  const chartViewSel = document.getElementById('chart-view');
  if (chartViewSel) chartViewSel.addEventListener('change', function () { update(); });

  // Drug selection toggle
  const btnSelectDrug = document.getElementById('btn-select-drug');
  if(btnSelectDrug) {
      btnSelectDrug.addEventListener('click', function() {
          const content = document.getElementById('drug-selection-content');
          const isHidden = content.style.display === 'none';
          content.style.display = isHidden ? 'block' : 'none';
          this.classList.toggle('open', isHidden);
      });
  }

  // Initial drug selection
  selectDrug('meropenem');
}

export function getSel() { return sel; }

