import { initScales, refreshScales } from './scales.js';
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
import { bindParameterInputs, parameters } from './parameterInputs.js';
import { getDefaultDrugState } from './drugState.js';
import { MIC_STEPS, sliderFromMic } from './micScale.js';
import { applyScenarioPatch } from './scenarioState.js';
import { editParameter, uiStatesEqual } from './uiState.js';
import { buildPkInfoViewModel, renderPkInfoHtml } from './viewModels.js';
import {
  primaryMetric,
  familyForCat,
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

let confirmed;
let finishEditing;
let cmpData = null;
let activeClassFilter = 'all';
let activeDrugSearch = '';

// DOM references
const ldToggle = document.getElementById('ld-toggle');
const ldContent = document.getElementById('ld-content');
const scEl = document.getElementById('scenarios');
const metricOrder = Array.from(document.querySelectorAll('#ms .mc'));
const targetSelect = document.getElementById('target-context');

// Dose formatting
function formatDose(mg) { return mg >= 1000 ? (mg / 1000) + 'g' : mg + 'mg'; }
function formatMgKgBadge(dose, wt) {
  const rate = dose / wt;
  // Preserve exact quarter-unit regimens such as 1.25 mg/kg.
  return (Number.isInteger(rate * 4) ? rate : Math.round(rate * 10) / 10) + ' mg/kg';
}
function setLoadingDoseVisibility(isOpen) {
  ldToggle.setAttribute('aria-expanded', String(isOpen));
  ldContent.style.display = isOpen ? 'block' : 'none';
  ldToggle.classList.toggle('open', isOpen);
}
function setPressed(button, className, pressed) {
  button.classList.toggle(className, pressed);
  button.setAttribute('aria-pressed', String(pressed));
}

function renderState(state, editing) {
  if (displayedSimulation?.state.sel !== state.sel) configureDrug(state.sel);
  targetSelect.value = state.targetContext;
  for (const id of parameters) {
    const field = document.getElementById(id + '-n');
    if (field !== editing) field.value = state[id];
    document.getElementById(id).value = id === 'mic' ? sliderFromMic(state.mic) : state[id];
  }
  setLoadingDoseVisibility(state.ldOpen);
  scEl.querySelectorAll('.sc-btn').forEach((b, index) => setPressed(b, 'active', index === state.scenario));
  for (const id of ['dose', 'int', 'inf']) {
    const selected = id === 'inf' && state.infusionMode === 'continuous' ? 'ci' : String(state[id]);
    for (const button of document.getElementById(id + '-btns').children) {
      setPressed(button, 'on', button.dataset.v === selected);
    }
  }
  document.getElementById('mgkg-badge').textContent = D[state.sel].mgkg ? formatMgKgBadge(state.dose, state.wt) : '';
  if (displayedSimulation && uiStatesEqual(displayedSimulation.state, state)) refreshScales();
  else update(state);
}

function renderButtons(id, choices) {
  const container = document.getElementById(id + '-btns');
  container.replaceChildren();
  for (const { v, l } of choices) {
    const button = document.createElement('button');
    button.className = id + '-btn';
    button.textContent = l;
    button.dataset.v = v ?? 'ci';
    button.addEventListener('click', () => {
      finishEditing();
      confirmParameter(id, v, v === null ? 'continuous' : 'fixed');
    });
    container.appendChild(button);
  }
}

function defaults(k) {
  const state = getDefaultDrugState(k, D[k], confirmed?.wt ?? 70, { gfr: confirmed?.gfr ?? 120 });
  return { ...state, targetContext: targetOptions(k, D[k])[0].id };
}

function configureDrug(k) {
  const d = D[k];
  const options = targetOptions(k, d);
  targetSelect.replaceChildren(...options.map(({ id, label }) => new Option(label, id)));
  document.getElementById('target-control').hidden = options.length < 2;
  document.getElementById('selected-drug-name').textContent = d.l;
  const catEl = document.getElementById('selected-drug-cat');
  if (catEl) catEl.textContent = d.cat;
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
  renderButtons('dose', (d.doses || []).map(v => ({ v, l: formatDose(v) })));
  renderButtons('int', (d.ints || [d.int]).map(v => ({ v, l: v + 'h' })));
  renderButtons('inf', d.infP || []);

  // Filter scenarios
  let hasScenarios = false;
  scEl.querySelectorAll('.sc-btn').forEach(function (btn) {
    const show = btn.dataset.drug === k;
    btn.style.display = show ? '' : 'none';
    btn.classList.remove('active');
    if (show) hasScenarios = true;
  });
  document.getElementById('panel-scenarios').hidden = !hasScenarios;
  document.getElementById('ch-t').textContent = d.l;
  document.getElementById('ch-s').textContent = d.cat;
  document.querySelectorAll('#dg .db').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.k === k));
  });
}

function updateDrugFilter() {
  const query = activeDrugSearch.trim().toLowerCase();
  document.querySelectorAll('.db').forEach(function (b) {
    const dk = b.dataset.k;
    const d = D[dk];
    const matchesClass = activeClassFilter === 'all' || d.cat === activeClassFilter;
    const haystack = [d.l, d.cat, dk, d.activeName, d.avibactam?.activeName].filter(Boolean).join(' ').toLowerCase();
    const matchesSearch = !query || haystack.includes(query);
    b.parentElement.hidden = !(matchesClass && matchesSearch);
  });
  document.getElementById('empty-search').hidden = !!document.querySelector('#dg > :not([hidden])');
}

// ─── Shared chart reference ───
const chartRef = { chart: null };
export function getChartRef() { return chartRef; }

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
function update(state = displayedSimulation.state) {
  refreshScales();
  const { sel } = state;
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
  document.getElementById('target-label').textContent = targetSelect.title;
  document.getElementById('mic').setAttribute('aria-valuetext', micv + ' mg/L');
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
  const metrics = document.getElementById('ms');
  const primary = document.getElementById('mc-' + metric.card);
  if (primary !== metrics.firstElementChild) {
    metrics.replaceChildren(primary, ...metricOrder.filter(item => item !== primary));
  }
  for (const id of ['tmic', 'auc', 'cmaxmic', 'cmin']) {
    const active = metric.card === id;
    document.getElementById('mc-' + id).classList.toggle('primary', active);
    document.getElementById('m-' + id + '-s').innerHTML = active ? renderStatusBadge(metric.status) : '';
  }

  // PK Info card
  const pkInfoViewModel = buildPkInfoViewModel(drug, r, wt);
  document.getElementById('pk-info').innerHTML = renderPkInfoHtml(pkInfoViewModel);

  // Clinical summary cards + tabbed deep-dive
  updateClinicalCards(sel, drug, r, gfr, context);
  updateClinicalTabs(sel, drug, metric);

  // Chart
  document.getElementById('lg-cmp-item').style.display = cmpData ? 'flex' : 'none';
  const viewSel = document.getElementById('chart-view');
  const viewVal = viewSel ? viewSel.value : 'auto';
  const viewMaxH = viewVal === 'auto' ? null : parseInt(viewVal, 10);
  updateChart(chartRef, sel, drug, r, micv, intv, cmpData, viewMaxH, context);
}

// Confirmed states are immutable. A gesture can render many previews but
// contributes at most one previous state to history.
const undoStack = [];
const MAX_UNDO = 30;
const undoBtn = document.getElementById('btn-undo');

function commit(next) {
  if (!uiStatesEqual(confirmed, next)) {
    undoStack.push(confirmed);
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    confirmed = next;
  }
  undoBtn.disabled = !undoStack.length;
  renderState(confirmed);
}

function confirmParameter(id, value, mode) {
  commit(editParameter(confirmed, D[confirmed.sel], id, value, mode));
}

function popUndo() {
  finishEditing();
  if (!undoStack.length) return;
  confirmed = undoStack.pop();
  renderState(confirmed);
  if (!undoStack.length) {
    if (document.activeElement === undoBtn) document.getElementById('btn-snap').focus();
    undoBtn.disabled = true;
  }
}

// ─── Init all controls ───
export function initControls() {
  injectDataIcons();
  confirmed = defaults('meropenem');

  const classes = new Set(Object.values(D).map(d => d.cat));
  const filter = document.getElementById('class-tabs');
  filter.append(new Option('Todas as classes', 'all'));
  for (const name of classes) filter.append(new Option(name, name));
  filter.addEventListener('change', () => {
    activeClassFilter = filter.value;
    updateDrugFilter();
  });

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
      const row = document.createElement('div');
      row.className = 'drug-row';
      const b = document.createElement('button');
      b.className = 'db';
      b.dataset.k = k;
      b.setAttribute('aria-pressed', String(k === confirmed.sel));
      b.innerHTML = '<span class="db-name">' + d.l + '</span>';
      b.addEventListener('click', () => {
        finishEditing();
        commit(defaults(k));
        setDrugListOpen(false);
        btnSelectDrug.focus();
      });
      const star = document.createElement('button');
      star.className = 'db-fav' + (fav ? ' on' : '');
      star.setAttribute('aria-label', (fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos') + ' · ' + d.l);
      star.innerHTML = icon(fav ? 'starFilled' : 'star', { size: 16 });
      star.addEventListener('click', () => {
        toggleFavorite(k);
        renderDrugList();
        updateDrugFilter();
        dg.querySelector('.db[data-k="' + k + '"] + .db-fav').focus();
      });
      row.append(b, star);
      dg.appendChild(row);
    });
  }
  renderDrugList();

  // Backward tabbing can leave the explanation above the viewport.
  for (const card of metricOrder) {
    card.addEventListener('focus', () => {
      card.querySelector('.tip').scrollIntoView({ block: 'nearest' });
    });
  }

  // Scenarios
  SCENARIOS.forEach(function (s, index) {
    const b = document.createElement('button');
    b.className = 'sc-btn';
    b.textContent = s.l;
    b.title = s.desc; b.dataset.drug = s.d;
    b.addEventListener('click', function () {
      finishEditing();
      const base = defaults(s.d);
      if (s.d === confirmed.sel) base.targetContext = confirmed.targetContext;
      commit({ ...applyScenarioPatch(base, s.p), scenario: index });
    });
    scEl.appendChild(b);
  });

  const micDisplay = document.getElementById('mic-n');
  for (const value of MIC_STEPS) micDisplay.add(new Option(String(value), String(value)));
  function chooseMic(value) {
    finishEditing();
    confirmParameter('mic', value);
  }
  micDisplay.addEventListener('change', () => chooseMic(Number(micDisplay.value)));
  // Label every third dilution. All steps remain available on the slider and select.
  MIC_STEPS.forEach((value, index) => {
    if (index % 3) return;
    const mark = document.createElement('button');
    mark.textContent = value;
    mark.dataset.v = index;
    mark.setAttribute('aria-label', value + ' mg/L');
    mark.addEventListener('click', () => chooseMic(value));
    document.getElementById('mic-btns').append(mark);
  });
  initScales();
  finishEditing = bindParameterInputs({
    preview(id, value, field) {
      const next = editParameter(confirmed, D[confirmed.sel], id, value);
      undoBtn.disabled = !undoStack.length && next === confirmed;
      renderState(next, field);
    },
    confirm: confirmParameter,
    cancel(field) {
      undoBtn.disabled = !undoStack.length;
      renderState(confirmed, field);
    }
  });

  ldToggle.addEventListener('click', () => {
    finishEditing();
    commit({ ...confirmed, ldOpen: !confirmed.ldOpen });
  });

  // Compare
  document.getElementById('btn-snap').addEventListener('click', function () {
    finishEditing();
    const { state, result } = displayedSimulation;
    const { dose, int: interval, inf, wt, gfr, ld, ldc, ldi } = state;
    const loading = ld && ldc
      ? `ataque de ${ldc} × ${ld} mg` + (ldc > 1 ? ` a cada ${ldi} h` : '')
      : 'sem ataque';
    const label = `${D[state.sel].l} ${dose} mg a cada ${interval} h · infusão de ${inf} min · ${wt} kg · função renal ${gfr} mL/min · ${loading}`;
    const component = D[state.sel].activeName;
    cmpData = { pts: result.pts, cmax: result.cmax, label: component ? label + ' · curva de ' + component : label };
    document.getElementById('cmp-tag').hidden = false;
    document.getElementById('cmp-tag').textContent = cmpData.label;
    document.getElementById('btn-clear').disabled = false;
    this.classList.add('on');
    update();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    cmpData = null;
    document.getElementById('cmp-tag').hidden = true;
    document.getElementById('btn-snap').classList.remove('on');
    this.disabled = true;
    document.getElementById('btn-snap').focus();
    update();
  });

  // Undo
  undoBtn.addEventListener('click', popUndo);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      const tag = document.activeElement.tagName;
      if ((tag === 'INPUT' && document.activeElement.type !== 'range') || tag === 'TEXTAREA') return;
      e.preventDefault(); popUndo();
    }
  });

  // Mobile drawer
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sb-overlay');
  const fabBtn = document.getElementById('fab-params');

  function setDrawer(open) {
    sidebar.classList.toggle('drawer-open', open);
    overlay.classList.toggle('show', open);
    fabBtn.setAttribute('aria-expanded', String(open));
    fabBtn.textContent = open ? 'Fechar' : 'Parâmetros';
    document.querySelector('main').inert = open;
    document.querySelector('.tb').inert = open;
    if (open) {
      // Hidden tracks had zero width. Place their marks before the first visible frame.
      refreshScales();
      sidebar.scrollTop = 0;
      btnSelectDrug.focus({ preventScroll: true });
    } else if (window.innerWidth <= 768) fabBtn.focus();
  }
  function closeDrawer() { setDrawer(false); }
  fabBtn.addEventListener('click', () => setDrawer(!sidebar.classList.contains('drawer-open')));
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

  targetSelect.addEventListener('change', () => {
    const targetContext = targetSelect.value;
    finishEditing();
    commit({ ...confirmed, targetContext });
  });

  // Chart view-window dropdown
  const chartViewSel = document.getElementById('chart-view');
  if (chartViewSel) chartViewSel.addEventListener('change', function () { update(); });

  // Drug selection toggle
  const btnSelectDrug = document.getElementById('btn-select-drug');
  const drugList = document.getElementById('drug-selection-content');
  function setDrugListOpen(open) {
    drugList.hidden = !open;
    sidebar.scrollTop = 0;
    btnSelectDrug.setAttribute('aria-expanded', String(open));
  }
  btnSelectDrug.addEventListener('click', () => setDrugListOpen(drugList.hidden));

  // Initial drug selection
  renderState(confirmed);
}

export function getSel() { return confirmed.sel; }

