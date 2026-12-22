/**
 * Chart module — Chart.js integration, datasets, and custom plugin.
 */
import { displayTrough, primaryMetric, formatMetricValue } from '../engine/pkpdTargets.js';
import Chart from './chartRuntime.js';
import { colorSeries, readThemeTokens } from './theme.js';

// Use the same reference and concentration fraction as the metric cards.
export function buildDatasets(sel, drug, r, micv, intv, cmpData, viewMaxH, context) {
  const theme = readThemeTokens();
  const maxT = Math.min(viewMaxH || r.totalH, r.totalH);
  const metric = primaryMetric(sel, drug, r, context);
  const threshold = micv * (metric.multiplier || 1);
  const ds = [
    { label: 'Total', data: r.pts, borderWidth: 2.5, pointRadius: 0, tension: 0.15, fill: false, order: 1 }
  ];
  if (!drug.noFree) {
    ds.push({ label: 'Livre', data: r.fpts, borderWidth: 1.5, borderDash: [5, 3], pointRadius: 0, tension: 0.15, fill: false, order: 2 });
  }
  if (r.avibactam && (!context || context === 'joint')) {
    ds.push({ label: 'Avibactam livre', data: r.avibactam.fpts, borderWidth: 1.75, borderDash: [2, 3], pointRadius: 0, fill: false, order: 2 });
  }
  const line = (label, y) => ({
    label, data: [{ x: 0, y }, { x: maxT, y }], borderWidth: 1.5,
    borderDash: [6, 4], pointRadius: 0, fill: false, order: 4
  });
  ds.push(line(metric.multiplier === 4 ? '4 × MIC' : 'MIC', threshold));
  if (metric.card === 'tmic') {
    const data = r.fpts.filter(p => p.x >= r.ssStart && p.x <= r.cminTime)
      .map(p => ({ x: p.x, y: Math.max(p.y, threshold) }));
    ds.push({ label: 'Fill', data, borderWidth: 0, pointRadius: 0,
      fill: { target: { value: threshold }, below: 'transparent' }, order: 6 });
  }

  if (metric.card === 'auc' && metric.field !== 'aucSS24') {
    const data = (metric.free ? r.fpts : r.pts).filter(p => p.x >= r.totalH - 24);
    ds.push({ label: 'AUC24', data, borderWidth: 0, pointRadius: 0, fill: { target: 'origin' }, order: 7 });
  }

  if (metric.range) {
    ds.push(line('Lo', metric.range.lo), line('Hi', metric.range.hi));
  }
  const yMax = Math.max(r.cmax, cmpData?.cmax || 0, threshold, metric.range?.hi || 0, 5) * 1.2;
  const cmaxPt = { x: r.cmaxTime, y: r.cmax };
  const cminPt = { x: r.cminTime, y: r.cmin };
  ds.push({ label: 'Cmax/Cmin', data: [cmaxPt, cminPt], borderWidth: 0, pointRadius: 5, pointBorderWidth: 1.5, showLine: false, order: 0 });

  if (cmpData) {
    ds.push({ label: 'Comparação', data: cmpData.pts, borderWidth: 2, borderDash: [10, 4, 2, 4], pointRadius: 0, tension: 0.15, fill: false, order: 10 });
  }
  colorSeries(ds, theme);
  return { ds, yMax, cmaxPt, cminPt, metric };
}

/**
 * Draw a small dose marker (filled circle on top of the chart with a short
 * vertical drop-line). One per scheduled dose, drug-coloured.
 */
function drawDoseMarkers(ctx, chart, schedule, maxT, color) {
  const xScale = chart.scales.x;
  const top = chart.chartArea.top;
  const scale = (chart.captionSize || 12) / 12;
  const left = chart.chartArea.left;
  const right = chart.chartArea.right;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25 * scale;
  const seen = new Set();
  for (let i = 0; i < schedule.length; i++) {
    const t = schedule[i].t;
    if (t > maxT) break;
    if (seen.has(t)) continue;
    seen.add(t);
    const px = xScale.getPixelForValue(t);
    if (px < left - 1 || px > right + 1) continue;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(px, top + 5 * scale, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(px, top + 9 * scale);
    ctx.lineTo(px, top + 16 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Custom Chart.js plugin for PK labels and banners.
 */
export const pkLabelPlugin = {
  id: 'pkLabels',
  beforeUpdate(chart) {
    chart.captionSize = parseFloat(getComputedStyle(document.querySelector('.clg')).fontSize) || 12;
  },
  afterDraw: function (chart) {
    const a = chart._pkAnnotations;
    if (!a) return;

    const theme = readThemeTokens();
    const ctx = chart.ctx;
    const size = chart.captionSize || 12;
    const xScale = chart.scales.x;
    const yScale = chart.scales.y;
    ctx.save();

    if (a.schedule) drawDoseMarkers(ctx, chart, a.schedule, a.maxT, theme.accent);

    // Keep labels legible over curves and MIC thresholds.
    const compact = chart.chartArea.right - chart.chartArea.left < 480;
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.themeColor;
    function label(text, x, y) {
      ctx.strokeText?.(text, x, y);
      ctx.fillText(text, x, y);
    }

    const cxMax = xScale.getPixelForValue(a.cmax.x);
    const cyMax = yScale.getPixelForValue(a.cmax.y);
    ctx.font = `500 ${size}px system-ui`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'left';
    const cmaxLabel = compact ? 'Cmax' : 'Cmax ' + a.cmax.y;
    let labelX = cxMax + 10;
    let labelY = cyMax - 8;
    if (labelX + ctx.measureText(cmaxLabel).width > chart.chartArea.right) { ctx.textAlign = 'right'; labelX = cxMax - 10; }
    if (labelY < chart.chartArea.top + size + 2) labelY = cyMax + size + 2;
    if (cxMax <= chart.chartArea.right) label(cmaxLabel, labelX, labelY);

    const cxMin = xScale.getPixelForValue(a.cmin.x);
    const cyMin = yScale.getPixelForValue(a.cmin.y);
    ctx.fillStyle = theme.axisColor;
    ctx.textAlign = 'left';
    const cminLabel = compact ? 'Cmin' : 'Cmin ' + displayTrough(a.sel, a.drug, a.r, a.context);
    let cminLX = cxMin + 10;
    let cminLY = cyMin + size + 4;
    if (cminLX + ctx.measureText(cminLabel).width > chart.chartArea.right) { ctx.textAlign = 'right'; cminLX = cxMin - 10; }
    if (cminLY > chart.chartArea.bottom - 4) cminLY = cyMin - size - 4;
    if (cxMin <= chart.chartArea.right) label(cminLabel, cminLX, cminLY);

    const metric = a.metric || primaryMetric(a.sel, a.drug, a.r, a.context);
    const narr = (a.context === 'joint' ? 'Ceftazidima ' : '') + metric.label + ' = ' + formatMetricValue(metric);
    const narrColor = { ok: theme.success, warn: theme.warning, danger: theme.error, info: theme.tooltipTitle }[metric.status.level];
    ctx.font = `600 ${size}px system-ui`;
    ctx.textAlign = 'right';
    ctx.fillStyle = narrColor;
    ctx.fillText(narr, chart.chartArea.right - 8, chart.chartArea.top - size);

    ctx.restore();
  }
};

const tooltipSeries = new Set(['Total', 'Livre', 'Avibactam livre', 'MIC', '4 × MIC', 'Comparação']);
const pointLabel = (label, y) => label + ': ' + y.toFixed(1) + ' mg/L';

function bindChartTime(chart, slider) {
  function inspect() {
    const index = slider.valueAsNumber;
    const x = chart.data.datasets[0].data[index].x;
    const active = [];
    const labels = [x + ' h'];
    chart.data.datasets.forEach(({ label, data }, datasetIndex) => {
      if (!tooltipSeries.has(label)) return;
      // The comparison may have a different sampling grid.
      const i = data[index]?.x === x ? index : data.findIndex(point => point.x === x);
      if (i < 0) return;
      active.push({ datasetIndex, index: i });
      labels.push(pointLabel(label, data[i].y));
    });
    slider.setAttribute('aria-valuetext', labels.join(', '));
    chart.tooltip.setActiveElements(active, { x: chart.scales.x.getPixelForValue(x), y: chart.chartArea.top });
    chart.draw();
  }
  function dismiss() {
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    chart.draw();
  }
  slider.addEventListener('focus', inspect);
  slider.addEventListener('input', inspect);
  slider.addEventListener('blur', dismiss);
  slider.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
  });
  return inspect;
}

export function updateChart(chartRef, sel, drug, r, micv, intv, cmpData, viewMaxH, context) {
  const theme = readThemeTokens();
  const { ds, yMax, cmaxPt, cminPt, metric } = buildDatasets(sel, drug, r, micv, intv, cmpData, viewMaxH, context);
  const maxT = Math.min(viewMaxH || r.totalH, r.totalH);

  const annotations = {
    cmax: cmaxPt, cmin: cminPt, drug, r, micv, intv, maxT, yMax, metric, context,
    sel, schedule: r.schedule
  };
  const joint = r.avibactam && (!context || context === 'joint');
  document.getElementById('lg-avi').hidden = !joint;
  document.getElementById('lg-total').textContent = joint ? 'Ceftazidima total' : 'Total';
  document.getElementById('lg-free').lastChild.textContent = joint ? 'Ceftazidima livre' : 'Livre';
  document.getElementById('lg-free').hidden = !!drug.noFree;
  document.getElementById('lg-target').hidden = !metric.range;
  document.getElementById('lg-fill').hidden = !['tmic','auc'].includes(metric.card) || metric.field === 'aucSS24';
  document.getElementById('lg-fill-text').textContent = metric.card === 'auc'
    ? (metric.free ? 'AUC livre' : 'AUC total') : metric.label;
  document.getElementById('lg-mic').textContent = metric.multiplier === 4 ? '4 × MIC' : 'MIC';

  const captionSize = ({ chart }) => chart.captionSize || 12;
  const tickStep = maxT > 96 ? 24 : maxT > 48 ? 12 : maxT > 24 ? 8 : 4;

  const slider = document.getElementById('chart-time');
  slider.max = ds[0].data.findLastIndex(point => point.x <= maxT);
  if (chartRef.chart) {
    chartRef.chart.data.datasets = ds;
    chartRef.chart._pkAnnotations = annotations;
    chartRef.chart.options.scales.x.max = maxT;
    chartRef.chart.options.scales.x.ticks.stepSize = tickStep;
    chartRef.chart.options.scales.y.max = Math.ceil(yMax);
    chartRef.chart.update('none');
    if (document.activeElement === slider) chartRef.inspectTime();
  } else {
    chartRef.chart = new Chart(document.getElementById('pkC'), {
      type: 'line', data: { datasets: ds },
      plugins: [pkLabelPlugin],
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: ctx => captionSize(ctx) * 2 + 4 } },
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: theme.tooltipBackground, borderColor: theme.tooltipBorder, borderWidth: 1,
            titleFont: { family: 'system-ui', size: captionSize, weight: '500' }, bodyFont: { family: 'system-ui', size: captionSize },
            titleColor: theme.tooltipTitle, bodyColor: theme.tooltipBody, padding: 8, cornerRadius: 8,
            filter: i => tooltipSeries.has(i.dataset.label),
            callbacks: {
              title: function (c) { return c.length ? 't = ' + c[0].parsed.x + 'h' : ''; },
              label: function (c) { return '  ' + pointLabel(c.dataset.label, c.parsed.y); }
            }
          }
        },
        scales: {
          x: {
            type: 'linear', min: 0, max: maxT,
            title: { display: true, text: 'Tempo (horas)', color: theme.axisColor, font: { family: 'system-ui', size: captionSize, weight: '500' } },
            ticks: { stepSize: tickStep, color: theme.axisColor, font: { family: 'system-ui', size: captionSize }, padding: 4 },
            grid: { color: theme.gridColor }, border: { color: theme.borderColor }
          },
          y: {
            min: 0, max: Math.ceil(yMax),
            title: { display: true, text: 'Concentração (mg/L)', color: theme.axisColor, font: { family: 'system-ui', size: captionSize, weight: '500' } },
            ticks: { color: theme.axisColor, font: { family: 'system-ui', size: captionSize }, padding: 4, callback: function (v) { return v % 1 === 0 ? v : ''; } },
            grid: { color: theme.gridColor }, border: { color: theme.borderColor }
          }
        }
      }
    });
    chartRef.chart._pkAnnotations = annotations;
    chartRef.inspectTime = bindChartTime(chartRef.chart, slider);
    chartRef.chart.update('none');
  }
}

