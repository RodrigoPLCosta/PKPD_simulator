/**
 * Chart module — Chart.js integration, datasets, and custom plugin.
 */
import { displayConcentration, displayTrough, primaryMetric, formatMetricValue, avibactamPercent } from '../engine/pkpdTargets.js';
import Chart from './chartRuntime.js';
import { colorSeries, readThemeTokens } from './theme.js';

// Use the same reference and concentration fraction as the metric cards.
export function buildDatasets(sel, drug, r, micv, intv, cmpData, metric = primaryMetric(sel, drug, r)) {
  const theme = readThemeTokens();
  const maxT = r.totalH;
  const threshold = micv;
  const ds = [
    { label: 'Total', data: r.pts, borderWidth: 2.5, pointRadius: 0, tension: 0, fill: false, order: 1 }
  ];
  if (!drug.noFree) {
    ds.push({ label: 'Livre', data: r.fpts, borderWidth: 1.5, borderDash: [5, 3], pointRadius: 0, tension: 0, fill: false, order: 2 });
  }
  if (r.avibactam) {
    ds.push({ label: 'Avibactam livre', data: r.avibactam.fpts, borderWidth: 1.75, borderDash: [2, 3], pointRadius: 0, fill: false, order: 2 });
  }
  const line = (label, y) => ({
    label, data: [{ x: 0, y }, { x: maxT, y }], borderWidth: 1.5,
    borderDash: [6, 4], pointRadius: 0, fill: false, order: 4
  });
  ds.push(line('MIC', threshold));
  if (r.avibactam) ds.push(line('Limiar do avibactam', 1));
  if (metric.card === 'tmic') {
    const data = r.fpts.filter(p => p.x >= r.ssStart && p.x <= r.cminTime)
      .map(p => ({ x: p.x, y: Math.max(p.y, threshold) }));
    ds.push({ label: 'Fill', data, borderWidth: 0, pointRadius: 0,
      fill: { target: { value: threshold }, below: 'transparent' }, order: 6 });
  }

  if (metric.card === 'auc' && metric.field !== 'aucSS24' && r.aucStart != null) {
    const data = (metric.free ? r.fpts : r.pts).filter(p => p.x >= r.aucStart && p.x <= r.aucStart + 24);
    ds.push({ label: 'AUC24', data, borderWidth: 0, pointRadius: 0, fill: { target: 'origin' }, order: 7 });
  }

  if (metric.range) {
    ds.push(line('Lo', metric.range.lo), line('Hi', metric.range.hi));
  }
  const yMax = Math.max(r.raw.cmax, cmpData?.cmax || 0, threshold, metric.range?.hi || 0, 5) * 1.2;
  const cmaxPt = { x: r.cmaxTime, y: r.raw.cmax };
  const day4 = metric.field === 'day4Trough';
  const cminPt = day4 ? (r.day4Time == null ? null : { x: r.day4Time, y: r.raw.day4Trough })
    : { x: r.cminTime, y: r.raw.cmin };
  const samplePt = metric.field === 'sampleMic' && r.sampleTime != null
    ? { x: r.sampleTime, y: r.raw.sample } : null;
  ds.push({ label: 'Cmax/Cmin', data: [cmaxPt, cminPt, samplePt].filter(Boolean), borderWidth: 0, pointRadius: 5, pointBorderWidth: 1.5, showLine: false, order: 0 });

  if (cmpData) {
    ds.push({ label: 'Comparação', data: cmpData.pts, borderWidth: 2, borderDash: [10, 4, 2, 4], pointRadius: 0, tension: 0, fill: false, order: 10 });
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
 * Custom Chart.js plugin for PK labels and dose markers.
 */
export const pkLabelPlugin = {
  id: 'pkLabels',
  beforeUpdate(chart) {
    chart.captionSize = parseFloat(getComputedStyle(document.querySelector('.clg')).fontSize) || 12;
  },
  afterDatasetsDraw(chart) {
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
    const cmaxLabel = compact ? 'Cmax' : 'Cmax ' + a.r.cmax;
    let labelX = cxMax + 10;
    let labelY = cyMax - 8;
    if (labelX + ctx.measureText(cmaxLabel).width > chart.chartArea.right) { ctx.textAlign = 'right'; labelX = cxMax - 10; }
    if (labelY < chart.chartArea.top + size + 2) labelY = cyMax + size + 2;
    if (cxMax <= chart.chartArea.right) label(cmaxLabel, labelX, labelY);

    const metric = a.metric;
    const caption = metric.field === 'day4Trough' ? 'Vale D4' : a.r.continuous ? 'Fim' : 'Vale';
    if (a.cmin && a.cmin.x !== a.cmax.x) {
      const x = xScale.getPixelForValue(a.cmin.x);
      const y = yScale.getPixelForValue(a.cmin.y);
      ctx.fillStyle = theme.axisColor;
      const text = compact ? caption : caption + ' ' + displayTrough(a.sel, a.drug, a.r);
      const flip = x + 10 + ctx.measureText(text).width > chart.chartArea.right;
      ctx.textAlign = flip ? 'right' : 'left';
      label(text, x + (flip ? -10 : 10), y + size + 8 > chart.chartArea.bottom ? y - size - 4 : y + size + 4);
    }

    const narr = metric.joint
      ? `Ceftazidima ${formatMetricValue(metric)} · Avibactam ${avibactamPercent(a.r)}%`
      : metric.label + ' = ' + formatMetricValue(metric);
    const narrColor = { ok: theme.success, warn: theme.warning, danger: theme.error, info: theme.tooltipTitle }[metric.status.level];
    ctx.font = `600 ${size}px system-ui`;
    ctx.textAlign = 'right';
    ctx.fillStyle = metric.joint ? theme.tooltipTitle : narrColor;
    ctx.fillText(narr, chart.chartArea.right - 8, chart.chartArea.top - size, chart.chartArea.right - chart.chartArea.left);

    ctx.restore();
  }
};

const tooltipSeries = new Set(['Total', 'Livre', 'Avibactam livre', 'MIC', 'Limiar do avibactam', 'Comparação']);
function lowerBound(data, x) {
  let lo = 0, hi = data.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (data[mid].x < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Inspect the straight segments drawn by Chart.js. Interpolated readings
// are visual estimates only, never inputs to an exposure or classification.
function readingAt(data, x) {
  const lo = lowerBound(data, x);
  const a = data[lo - 1], b = data[lo];
  if (b?.x === x) return { y: b.y };
  if (!a || !b) return { outside: true };
  if (!Number.isFinite(a.y) || !Number.isFinite(b.y)) return {};
  return { y: a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x), estimated: true };
}

function labelsAt(chart, x) {
  const { metric, micv } = chart._pkAnnotations;
  const lines = [];
  for (const { label, data } of chart.data.datasets) {
    if (!tooltipSeries.has(label)) continue;
    const name = label === 'Comparação' ? 'Comparação total'
      : metric.joint && label === 'MIC' ? 'MIC da associação'
      : metric.joint && ['Total', 'Livre'].includes(label) ? 'Ceftazidima ' + label.toLowerCase() : label;
    const constant = label === 'MIC' || label === 'Limiar do avibactam';
    const { y, estimated, outside } = constant ? data[0] : readingAt(data, x);
    if (!Number.isFinite(y)) {
      lines.push(outside && label === 'Comparação' ? 'Comparação fora da curva salva' : name + ': indisponível');
      continue;
    }
    const threshold = label === 'Avibactam livre' ? 1 : label === 'Livre' ? micv : undefined;
    const value = constant ? y : displayConcentration(y, threshold);
    lines.push(name + ': ' + (estimated ? '≈ ' : '') + value + ' mg/L');
  }
  return lines;
}

function bindChartTime(chart, slider) {
  function inspect(showTooltip) {
    const index = slider.valueAsNumber;
    const x = chart.data.datasets[0].data[index].x;
    const labels = [Number(x.toFixed(5)) + ' h', ...labelsAt(chart, x)];
    slider.setAttribute('aria-valuetext', labels.join(', '));
    if (!showTooltip) return;
    const active = [{ datasetIndex: 0, index }];
    chart.tooltip.setActiveElements(active, { x: chart.scales.x.getPixelForValue(x), y: chart.chartArea.top });
    chart.draw();
  }
  function dismiss() {
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    chart.draw();
  }
  slider.addEventListener('focus', () => inspect(true));
  slider.addEventListener('input', () => inspect(true));
  slider.addEventListener('blur', dismiss);
  slider.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
  });
  return inspect;
}

export function updateChart(chartRef, sel, drug, r, micv, intv, cmpData, summary) {
  const theme = readThemeTokens();
  const { ds, yMax, cmaxPt, cminPt, metric } = buildDatasets(sel, drug, r, micv, intv, cmpData, summary);
  const maxT = r.totalH;

  const annotations = {
    cmax: cmaxPt, cmin: cminPt, drug, r, micv, intv, maxT, yMax, metric,
    sel, schedule: r.schedule
  };
  const joint = !!r.avibactam;
  document.getElementById('lg-avi').hidden = !joint;
  document.getElementById('lg-total').textContent = joint ? 'Ceftazidima total' : 'Total';
  document.getElementById('lg-free').lastChild.textContent = joint ? 'Ceftazidima livre' : 'Livre';
  document.getElementById('lg-free').hidden = !!drug.noFree;
  document.getElementById('lg-target').hidden = !metric.range;
  document.getElementById('lg-fill').hidden = !ds.some(d => d.label === 'Fill' || d.label === 'AUC24');
  document.getElementById('lg-fill-text').textContent = metric.card === 'auc'
    ? (metric.free ? 'AUC livre' : 'AUC total') : joint ? 'Ceftazidima · fT>MIC' : metric.label;
  document.getElementById('lg-mic').textContent = joint ? 'MIC da associação' : 'MIC';

  const captionSize = ({ chart }) => chart.captionSize || 12;
  const tickStep = maxT > 96 ? 24 : maxT > 48 ? 12 : maxT > 24 ? 8 : 4;

  const slider = document.getElementById('chart-time');
  const previousTime = chartRef.chart?.data.datasets[0].data[slider.valueAsNumber]?.x;
  const points = ds[0].data;
  slider.max = points.length - 1;
  // The same slider index may represent a different hour after a drug change.
  if (previousTime != null) {
    const i = Math.min(lowerBound(points, previousTime), points.length - 1);
    slider.value = i && previousTime - points[i - 1].x < points[i].x - previousTime ? i - 1 : i;
  }
  if (chartRef.chart) {
    chartRef.chart.data.datasets = ds;
    chartRef.chart._pkAnnotations = annotations;
    chartRef.chart.options.scales.x.max = maxT;
    chartRef.chart.options.scales.x.ticks.stepSize = tickStep;
    chartRef.chart.options.scales.y.max = Math.ceil(yMax);
    chartRef.chart.update('none');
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
            // One time anchor for all lines, even when the closest point
            // belongs to the saved grid or several datasets tie.
            displayColors: false,
            filter: (_, index) => index === 0,
            callbacks: {
              title: items => items.length ? 't = ' + Number(items[0].parsed.x.toFixed(5)) + ' h' : '',
              label: item => labelsAt(item.chart, item.parsed.x)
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
  chartRef.inspectTime(document.activeElement === slider);
}
