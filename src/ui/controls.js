import { initScales, refreshScales } from './scales.js';
/**
 * Controls module — event listeners, input sync, undo, mobile drawer.
 * This is the "glue" module that connects UI inputs to the PK engine.
 */
import { D, SCENARIOS } from '../drugs/index.js';
import { primaryMetric } from '../engine/pkpdTargets.js';
import { simulate } from '../engine/pkEngine.js';
import { updateChart } from './chart.js';
import { modelLimit, updateClinicalCards, updateClinicalTabs } from './clinicalPanel.js';
import { bindParameterInputs, parameters } from './parameterInputs.js';
import { getDefaultDrugState } from './drugState.js';
import { MIC_STEPS, sliderFromMic } from './micScale.js';
import { applyScenarioPatch } from './scenarioState.js';
import { editParameter, infusionConflict, uiStatesEqual } from './uiState.js';
import { buildPkInfoViewModel, renderPkInfoHtml } from './viewModels.js';
import { renderMetrics } from './metricCards.js';
import { icon, setIcon } from './icons.js';
import { isFavorite, sortByFavorite, toggleFavorite } from './favorites.js';

function showRenalEffect(drug, gfr) {
  const label = document.getElementById('gfr-b');
  const note = document.getElementById('renal-rec');
  document.getElementById('renal-pill').hidden = !drug.fixedClearance && gfr === 120;
  if (drug.fixedClearance) {
    label.textContent = 'Sem correção linear';
    note.textContent = 'A função renal não altera a depuração neste modelo.';
    return;
  }
  const change = drug.fr * (gfr / 120 - 1) * 100;
  label.textContent = 'Depuração simulada';
  note.textContent = gfr === 120 ? '' :
    `${drug.activeName ? drug.activeName + ' · ' : ''}${Number(Math.abs(change).toFixed(2))}% ${change < 0 ? 'menor' : 'maior'} que a 120 mL/min.`;
  if (drug.avibactam && change !== 0) {
    const avi = drug.avibactam.fr * (gfr / 120 - 1) * 100;
    note.textContent += ` Avibactam · ${Number(Math.abs(avi).toFixed(2))}% ${avi < 0 ? 'menor' : 'maior'}.`;
  }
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
const conflict = document.getElementById('inf-conflict');

// Dose formatting
function formatDose(mg) {
  const grams = mg >= 1000;
  return String(grams ? mg / 1000 : mg).replace('.', ',') + (grams ? ' g' : ' mg');
}
function formatMgKgBadge(dose, wt) {
  const rate = dose / wt;
  // Preserve exact quarter-unit regimens such as 1.25 mg/kg.
  return Number(rate.toFixed(3)) + ' mg/kg';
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

let messageField;
function clearMessage() {
  if (!messageField) return;
  document.getElementById(messageField.id + '-message').textContent = '';
  messageField.removeAttribute('aria-describedby');
  messageField = null;
}

function renderState(state, editing) {
  if (displayedSimulation?.state.sel !== state.sel) configureDrug(state.sel);

  for (const id of parameters) {
    const field = document.getElementById(id + '-n');
    if (field !== editing) field.value = state[id];
    const range = document.getElementById(id);
    range.value = id === 'mic' ? sliderFromMic(state.mic) : state[id];
    if (id !== 'mic') {
      field.setAttribute('aria-valuemin', range.min);
      field.setAttribute('aria-valuemax', range.max);
      field.setAttribute('aria-valuenow', state[id]);
    }
  }
  setLoadingDoseVisibility(state.ldOpen);
  scEl.querySelectorAll('.sc-btn').forEach((b, index) => setPressed(b, 'active', index === state.scenario));
  for (const id of ['dose', 'int', 'inf']) {
    const selected = id === 'inf' && state.infusionMode === 'continuous' ? 'ci' : String(state[id]);
    for (const button of document.getElementById(id + '-btns').children) {
      setPressed(button, 'on', button.dataset.v === selected);
    }
  }
  const drug = D[state.sel];
  const limited = state.doseSource === 'catalog' && state.dose !== drug.mgkg * state.wt;
  document.getElementById('mgkg-badge').textContent = drug.mgkg
    ? formatMgKgBadge(state.dose, state.wt) + (limited ? ' · limite de simulação' : '') : '';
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
  return getDefaultDrugState(k, D[k], confirmed?.wt ?? 70, { gfr: confirmed?.gfr ?? 120 });
}

function configureDrug(k) {
  clearMessage();
  const d = D[k];
  document.querySelector('.renal-space').classList.toggle('joint', Boolean(d.avibactam));
  const micLabel = d.avibactam ? 'MIC da associação' : 'MIC';
  document.getElementById('mic-label').textContent = micLabel;
  for (const id of ['mic', 'mic-n']) document.getElementById(id).setAttribute('aria-label', micLabel + ' em mg/L');
  document.getElementById('btn-select-drug').title = d.cat;
  // Keep exact weight-based presets representable over the full weight range.
  const presets = SCENARIOS.filter(s => s.d === k);
  const weight = document.getElementById('wt');
  const rates = presets.map(s => s.p.doseMgKg).filter(Boolean);
  const loading = presets.map(s => s.p.ldMgKg ? s.p.ldMgKg * weight.max : s.p.ld || 0);
  const dose = document.getElementById('dose');
  dose.min = Math.min(d.dMin || 50, ...rates.map(rate => rate * weight.min));
  dose.max = Math.max(d.dMax || 6000, ...rates.map(rate => rate * weight.max));
  const attack = document.getElementById('ld');
  attack.max = Math.max(d.dMax || 6000, ...loading);
  dose.step = attack.step = rates.length ? 0.25 : 1;
  renderButtons('dose', (d.doses || []).map(v => ({ v, l: formatDose(v) })));
  renderButtons('int', (d.ints || [d.int]).map(v => ({ v, l: v + 'h' })));
  renderButtons('inf', d.infP || []);

  // Filter scenarios
  let hasScenarios = false;
  scEl.querySelectorAll('.sc-btn').forEach(function (btn) {
    const show = btn.dataset.drug === k;
    btn.hidden = !show;
    btn.classList.remove('active');
    if (show) hasScenarios = true;
  });
  document.getElementById('panel-scenarios').hidden = !hasScenarios;
  document.getElementById('ch-t').textContent = d.l;
  document.querySelectorAll('#dg .db').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.k === k));
  });
}

const searchAliases = {
  amphoB_lipo: 'Anfotericina B lipossomal',
  piptazo: 'Piperacilina/Tazobactam',
  ampicSulb: 'Ampicilina/Sulbactam'
};

function normalizeSearch(text) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\b[\s/+–-]+\b/g, ' ');
}

function updateDrugFilter() {
  const query = normalizeSearch(activeDrugSearch);
  document.querySelectorAll('.db').forEach(function (b) {
    const dk = b.dataset.k;
    const d = D[dk];
    const matchesClass = activeClassFilter === 'all' || d.cat === activeClassFilter;
    const names = [d.l, d.cat, dk, d.activeName, d.avibactam?.activeName, searchAliases[dk]];
    const haystack = normalizeSearch(names.filter(Boolean).join(' '));
    const matchesSearch = !query || haystack.includes(query);
    b.parentElement.hidden = !(matchesClass && matchesSearch);
  });
  document.getElementById('empty-search').hidden = !!document.querySelector('#dg > :not([hidden])');
}

// ─── Shared chart reference ───
const chartRef = { chart: null };
export function getChartRef() { return chartRef; }

// ─── Main update ───
let displayedSimulation;
function update(state = displayedSimulation.state) {
  refreshScales();
  const { sel } = state;
  const { dose, int: intv, inf: infn, mic: micv, gfr, wt, ld, ldc, ldi } = state;
  const drug = D[sel];

  showRenalEffect(drug, gfr);
  const r = simulate(dose, intv, infn, drug, gfr, micv, wt, ld, ldc, ldi, sel, state.ldInf);
  const metric = primaryMetric(sel, drug, r);
  if (displayedSimulation?.state.sel !== sel) updateClinicalTabs(sel, drug, metric);
  displayedSimulation = { state, result: r };
  const summary = renderMetrics(drug, state, r, metric);
  document.getElementById('mic').setAttribute('aria-valuetext', micv + ' mg/L');

  // PK Info card
  const pkInfoViewModel = buildPkInfoViewModel(drug, r, wt, modelLimit(sel));
  document.getElementById('pk-info').innerHTML = renderPkInfoHtml(pkInfoViewModel);

  updateClinicalCards(sel, drug, r, gfr, state, summary);

  // Chart
  document.getElementById('lg-cmp-item').hidden = !cmpData;
  updateChart(chartRef, sel, drug, r, micv, intv, cmpData, metric);
}

// Confirmed states are immutable. A gesture can render many previews but
// contributes at most one previous state to history.
const undoStack = [];
const MAX_UNDO = 30;
const undoBtn = document.getElementById('btn-undo');

function commit(next) {
  conflict.textContent = infusionConflict(next);
  if (conflict.textContent) {
    clearMessage();
    renderState(confirmed);
    undoBtn.disabled = !undoStack.length;
    return;
  }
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
  conflict.textContent = '';
  clearMessage();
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

  // Focus and hover can belong to different cards. The latest interaction wins.
  function positionTip() {
    const card = document.querySelector('#ms .tip-open');
    if (!card) return;
    const box = card.getBoundingClientRect();
    const header = document.querySelector('.hd').getBoundingClientRect();
    const above = box.top - Math.max(0, header.bottom);
    const below = window.innerHeight - box.bottom;
    card.classList.toggle('tip-below', above < card.querySelector('.tip').offsetHeight && below > above);
  }
  window.addEventListener('scroll', positionTip);
  window.addEventListener('resize', positionTip);
  function showTip(card) {
    document.querySelector('#ms .tip-open')?.classList.remove('tip-open');
    card?.classList.add('tip-open');
    if (card) positionTip();
  }
  for (const card of document.querySelectorAll('.mc')) {
    card.addEventListener('mouseenter', () => showTip(card));
    card.addEventListener('mouseleave', () => {
      if (document.activeElement !== card) card.classList.remove('tip-open');
    });
    card.addEventListener('click', () => showTip(card));
    card.addEventListener('blur', () => card.classList.remove('tip-open'));
    card.addEventListener('focus', () => {
      showTip(card);
      card.querySelector('.tip').scrollIntoView({ block: 'nearest' });
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') showTip(null);
  });

  // Scenarios
  SCENARIOS.forEach(function (s, index) {
    const b = document.createElement('button');
    b.className = 'sc-btn';
    b.textContent = s.l;
    b.title = s.desc; b.dataset.drug = s.d;
    b.addEventListener('click', function () {
      finishEditing();
      const base = defaults(s.d);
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
  const sidebar = document.getElementById('sidebar');
  // A shortcut may cause blur before its click. Clear the previous notice at
  // the start of the next interaction, not when rendering that same click.
  sidebar.addEventListener('pointerdown', clearMessage);
  sidebar.addEventListener('input', clearMessage, true);
  sidebar.addEventListener('keydown', event => {
    if (event.key !== 'Tab' && event.key !== 'Shift') clearMessage();
  }, true);
  for (const field of sidebar.querySelectorAll('input.ci')) {
    const message = document.createElement('span');
    message.id = field.id + '-message';
    message.className = 'parameter-message';
    message.setAttribute('role', 'status');
    field.closest('.ch').querySelector('.cl').append(message);
  }
  finishEditing = bindParameterInputs({
    preview(id, value, field) {
      const next = editParameter(confirmed, D[confirmed.sel], id, value);
      conflict.textContent = infusionConflict(next);
      if (conflict.textContent) {
        renderState(confirmed, field);
        undoBtn.disabled = !undoStack.length;
        return;
      }
      undoBtn.disabled = !undoStack.length && next === confirmed;
      renderState(next, field);
    },
    confirm: confirmParameter,
    onMessage(field, text) {
      if (conflict.textContent) return;
      const message = document.getElementById(field.id + '-message');
      messageField = field;
      field.setAttribute('aria-describedby', message.id);
      message.textContent = text;
      if (document.activeElement === field) message.scrollIntoView?.({ block: 'nearest' });
    },
    cancel(field) {
      conflict.textContent = '';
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
      ? `ataque de ${ldc} × ${ld} mg em ${state.ldInf} min` + (ldc > 1 ? ` a cada ${ldi} h` : '')
      : 'sem ataque';
    const label = `${D[state.sel].l} ${dose} mg a cada ${interval} h · infusão de ${inf} min · ${wt} kg · função renal ${gfr} mL/min · ${loading} · MIC ${state.mic} mg/L`;
    const component = D[state.sel].activeName;
    cmpData = { pts: result.pts, cmax: result.raw.cmax, label: component ? label + ' · curva de ' + component : label };
    document.getElementById('cmp-tag').hidden = false;
    document.getElementById('cmp-tag').textContent = cmpData.label;
    document.getElementById('btn-clear').disabled = false;
    this.classList.add('on');
    update();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    cmpData = null;
    document.getElementById('cmp-tag').hidden = true;
    document.getElementById('cmp-tag').textContent = '';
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
      const firstScenario = scEl.querySelector('.sc-btn:not([hidden])');
      // With no scenarios, avoid opening the numeric keyboard on the weight field.
      (firstScenario || sidebar).focus({ preventScroll: true });
    } else if (window.innerWidth <= 768) fabBtn.focus();
  }
  function closeDrawer() { setDrawer(false); }
  fabBtn.addEventListener('click', () => setDrawer(!sidebar.classList.contains('drawer-open')));
  overlay.addEventListener('click', closeDrawer);

  let swipeStart;
  sidebar.addEventListener('touchstart', function (e) {
    // Scrolling back to the top must not dismiss the drawer in the same swipe.
    swipeStart = sidebar.classList.contains('drawer-open') && sidebar.scrollTop <= 0
      && e.touches.length === 1 && !e.target.closest('input, select, button, .track')
      ? e.touches[0] : null;
  }, { passive: true });
  sidebar.addEventListener('touchmove', function (e) {
    if (!swipeStart) return;
    const { clientX, clientY } = e.touches[0];
    const dy = clientY - swipeStart.clientY;
    if (sidebar.scrollTop > 0) swipeStart = null;
    else if (dy > 60 && dy > Math.abs(clientX - swipeStart.clientX)) {
      swipeStart = null;
      closeDrawer();
    }
  }, { passive: true });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sidebar.classList.contains('drawer-open')) closeDrawer();
  });

  function checkViewport() {
    if (window.innerWidth > 768 && sidebar.classList.contains('drawer-open')) closeDrawer();
  }
  window.addEventListener('resize', function () { checkViewport(); if (chartRef.chart) chartRef.chart.resize(); });

  // Drug selection toggle
  const btnSelectDrug = document.getElementById('btn-select-drug');
  const drugList = document.getElementById('drug-selection-content');
  function setDrugListOpen(open) {
    drugList.hidden = !open;
    btnSelectDrug.setAttribute('aria-expanded', String(open));
    if (open) {
      activeDrugSearch = drugSearch.value = '';
      activeClassFilter = filter.value = 'all';
      updateDrugFilter();
      dg.scrollTop = 0;
      drugSearch.focus();
    }
  }
  btnSelectDrug.addEventListener('click', () => setDrugListOpen(drugList.hidden));

  const picker = btnSelectDrug.closest('.drug-picker');
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !drugList.hidden) {
      event.preventDefault();
      setDrugListOpen(false);
      btnSelectDrug.focus();
    }
  });
  function dismissDrugList(event) {
    if (!drugList.hidden && !picker.contains(event.target)) setDrugListOpen(false);
  }
  document.addEventListener('pointerdown', dismissDrugList);
  document.addEventListener('focusin', dismissDrugList);

  // Initial drug selection
  renderState(confirmed);
}

export function getSel() { return confirmed.sel; }

