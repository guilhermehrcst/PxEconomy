/**
 * Small, dependency-free SVG charts. All points come from the supplied series.
 * Price series use [epoch milliseconds, currency units], never integer cents.
 * The returned function disconnects observers/listeners when a host is removed.
 */
const SVG = 'http://www.w3.org/2000/svg';
const GREEN = '#089981';
const RED = '#f23645';
const BLUE = '#2962ff';
const TEXT = '#131722';
const MUTED = '#707070';
const mounts = new WeakMap();
let sequence = 0;

const finite = value => typeof value === 'number' && Number.isFinite(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const timestamp = value => finite(value) && value > 0
  ? value < 1e12 ? value * 1000 : value
  : NaN;

function node(tag, attributes = {}, text = null) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (text !== null) element.textContent = String(text);
  return element;
}

function html(tag, className, text = null) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== null) element.textContent = String(text);
  return element;
}

function safeColor(value, fallback) {
  return typeof value === 'string' && /^(#[\da-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/+-]+\)|var\(--[a-z\d_-]+\)|red|green|blue|teal|currentColor)$/i.test(value)
    ? value : fallback;
}

function cleanSeries(series, allowNegative = false) {
  const byTime = new Map();
  for (const item of Array.isArray(series) ? series : []) {
    if (!Array.isArray(item) || item.length < 2) continue;
    const time = timestamp(item[0]);
    const value = item[1];
    if (Number.isFinite(time) && time <= 8.64e15 && finite(value) && (allowNegative || value > 0)) byTime.set(time, value);
  }
  return [...byTime].sort((a, b) => a[0] - b[0]);
}

function cleanCandles(ohlc) {
  const byTime = new Map();
  for (const item of Array.isArray(ohlc) ? ohlc : []) {
    if (!item || typeof item !== 'object') continue;
    const time = timestamp(item.time);
    const { open, high, low, close } = item;
    if (!Number.isFinite(time) || time > 8.64e15 || ![open, high, low, close].every(value => finite(value) && value > 0)) continue;
    if (high < Math.max(open, close) || low > Math.min(open, close) || high < low) continue;
    byTime.set(time, { time, open, high, low, close, volume: finite(item.volume) && item.volume >= 0 ? item.volume : null });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

function mount(host, interactive = false) {
  if (!host || typeof host.replaceChildren !== 'function') throw new TypeError('O gráfico precisa de um elemento host.');
  mounts.get(host)?.dispose();
  const controller = new AbortController();
  const id = `px-chart-${++sequence}`;
  const svg = node('svg', {
    class: 'px-chart-svg',
    xmlns: SVG,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label': 'Gráfico de mercado',
    ...(interactive ? { tabindex: '0' } : {})
  });
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.style.display = 'block';
  svg.style.overflow = 'hidden';
  host.classList.add('px-chart-host');
  // Essential positioning only. The application owns chart height and styling.
  if (!host.style.position) host.style.position = 'relative';
  host.replaceChildren(svg);
  const tip = interactive ? html('div', 'px-chart-tip') : null;
  const announcement = interactive ? html('span', 'px-chart-announcement') : null;
  if (tip) {
    tip.id = `${id}-tip`;
    tip.hidden = true;
    tip.setAttribute('role', 'tooltip');
    tip.style.position = 'absolute';
    tip.style.pointerEvents = 'none';
    tip.style.zIndex = '3';
    host.append(tip);
    svg.setAttribute('aria-describedby', tip.id);
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    announcement.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0';
    host.append(announcement);
  }
  let observer = null;
  let frame = 0;
  let previousWidth = -1;
  let previousHeight = -1;
  let disposed = false;
  const state = {
    host, svg, tip, announcement, id, signal: controller.signal, width: 0, height: 0, draw: null,
    resize() {
      if (disposed) return;
      const box = host.getBoundingClientRect();
      // Delay hidden hosts until ResizeObserver reports a useful width.
      if (box.width <= 0) return;
      const width = Math.max(1, Math.round(box.width));
      const height = Math.max(40, Math.round(box.height || (interactive ? 320 : 100)));
      if (width === previousWidth && height === previousHeight) return;
      previousWidth = state.width = width;
      previousHeight = state.height = height;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      state.draw?.();
    },
    start(draw) {
      state.draw = draw;
      state.resize();
      const schedule = () => {
        if (frame || disposed) return;
        frame = requestAnimationFrame(() => { frame = 0; state.resize(); });
      };
      if (typeof ResizeObserver === 'function') {
        observer = new ResizeObserver(schedule);
        observer.observe(host);
      } else window.addEventListener('resize', schedule, { signal: controller.signal, passive: true });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      controller.abort();
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (mounts.get(host) === state) mounts.delete(host);
    }
  };
  mounts.set(host, state);
  return state;
}

function numericFormatter(values, unit) {
  const largest = Math.max(...values.map(value => Math.abs(value)), 0);
  const decimals = largest > 0 && largest < 0.01 ? 6 : largest > 0 && largest < 1 ? 4 : 2;
  const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: decimals });
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: unit === 'USD' ? 'USD' : 'BRL', maximumFractionDigits: decimals });
  return {
    axis: value => `${number.format(value)}${unit === '%' ? '%' : ''}`,
    full: value => unit === '%' ? `${number.format(value)}%` : unit === 'number' ? number.format(value) : currency.format(value)
  };
}

function bounds(values, includeZero = false) {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (includeZero) { min = Math.min(0, min); max = Math.max(0, max); }
  const padding = max === min ? Math.max(Math.abs(max) * 0.025, 0.01) : (max - min) * 0.08;
  return [min - padding, max + padding];
}

function emptyChart(state, message = 'Histórico indisponível', compact = false) {
  const { svg, width, height, tip } = state;
  if (tip) tip.hidden = true;
  svg.replaceChildren(node('title', {}, message));
  svg.setAttribute('aria-label', message);
  svg.setAttribute('role', 'img');
  svg.removeAttribute('tabindex');
  svg.append(node('text', {
    x: width / 2, y: height / 2 - (compact ? 0 : 5),
    fill: MUTED, 'font-size': compact ? 12 : 14,
    'text-anchor': 'middle', 'font-family': 'inherit'
  }, message));
  if (!compact && height > 150) svg.append(node('text', {
    x: width / 2, y: height / 2 + 18,
    fill: MUTED, 'font-size': 12, 'text-anchor': 'middle', 'font-family': 'inherit'
  }, 'O gráfico aparece quando há dados da fonte.'));
}

function linePath(points) {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function gradient(svg, id, color, opacity = 0.3) {
  const defs = node('defs');
  const fill = node('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  fill.append(node('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': opacity }));
  fill.append(node('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': 0.015 }));
  defs.append(fill);
  svg.append(defs);
  return `url(#${id})`;
}

function dateFormats(series) {
  const duration = series.length > 1 ? series.at(-1)[0] - series[0][0] : 0;
  const intraday = duration < 86_400_000 && series.length > 1;
  const timeZone = intraday ? 'America/Sao_Paulo' : 'UTC';
  const short = new Intl.DateTimeFormat('pt-BR', intraday
    ? { hour: '2-digit', minute: '2-digit', timeZone }
    : { day: '2-digit', month: 'short', timeZone });
  const full = new Intl.DateTimeFormat('pt-BR', intraday
    ? { dateStyle: 'medium', timeStyle: 'short', timeZone }
    : { dateStyle: 'medium', timeZone });
  return { short: value => short.format(value), full: value => full.format(value) };
}

function movingAverages(series, period = 20) {
  const values = new Map();
  let sum = 0;
  for (let index = 0; index < series.length; index++) {
    sum += series[index][1];
    if (index >= period) sum -= series[index - period][1];
    if (index >= period - 1) values.set(series[index][0], sum / period);
  }
  return values;
}

function renderCartesian(host, options) {
  const state = mount(host, true);
  const { series, candles = [], unit, label, macro = false, bar = false, movingAverage = false, averageSeries = [] } = options;
  const useCandles = options.mode === 'candles' && candles.length > 0;
  const rows = useCandles ? candles.map(item => [item.time, item.close]) : series;
  // Warm up on the complete close history, then associate only visible dates.
  // No future observations participate in the average at any historical date.
  const averages = movingAverage ? movingAverages(averageSeries.length ? averageSeries : rows) : new Map();
  const visibleAverages = rows.map(([time]) => averages.get(time));
  const allValues = useCandles ? candles.flatMap(item => [item.low, item.high]) : rows.map(item => item[1]);
  allValues.push(...visibleAverages.filter(finite));
  const format = numericFormatter(allValues, unit);
  const dates = dateFormats(rows);
  const color = macro ? BLUE : rows.length && rows.at(-1)[1] < rows[0][1] ? RED : GREEN;
  const volumeFormat = new Intl.NumberFormat('pt-BR');
  let geometry = null;
  let activeIndex = null;
  let crosshair = null;

  function hide() {
    activeIndex = null;
    state.tip.hidden = true;
    if (crosshair) crosshair.group.setAttribute('visibility', 'hidden');
  }

  function show(index, announce = false) {
    if (!geometry || !rows.length) return;
    activeIndex = clamp(Math.round(index), 0, rows.length - 1);
    const point = rows[activeIndex];
    const x = geometry.x(activeIndex);
    const y = geometry.y(point[1]);
    const { group, vertical, horizontal, dot } = crosshair;
    group.setAttribute('visibility', 'visible');
    vertical.setAttribute('x1', x); vertical.setAttribute('x2', x);
    horizontal.setAttribute('y1', y); horizontal.setAttribute('y2', y);
    dot.setAttribute('cx', x); dot.setAttribute('cy', y);
    const heading = html('div', 'px-chart-tip-heading');
    heading.append(html('strong', '', label), html('span', '', dates.full(point[0])));
    const values = html('div', 'px-chart-tip-values');
    if (useCandles) {
      const candle = candles[activeIndex];
      for (const [name, value] of [['Abertura', candle.open], ['Máxima', candle.high], ['Mínima', candle.low], ['Fechamento', candle.close]]) {
        const row = html('div', 'px-chart-tip-row');
        row.append(html('span', '', name), html('strong', '', format.full(value)));
        values.append(row);
      }
      if (candle.volume !== null) {
        const volume = html('div', 'px-chart-tip-row');
        volume.append(html('span', '', 'Volume'), html('strong', '', volumeFormat.format(candle.volume)));
        values.append(volume);
      }
    } else values.append(html('strong', 'px-chart-tip-price', format.full(point[1])));
    const average = visibleAverages[activeIndex];
    if (finite(average)) {
      const row = html('div', 'px-chart-tip-row');
      row.append(html('span', '', 'MM 20'), html('strong', '', format.full(average)));
      values.append(row);
    }
    state.tip.replaceChildren(heading, values);
    if (announce) state.announcement.textContent = `${label}, ${dates.full(point[0])}. ${values.textContent}`;
    state.tip.hidden = false;
    const tipBox = state.tip.getBoundingClientRect();
    const tipWidth = tipBox.width || 190;
    const tipHeight = tipBox.height || 80;
    const left = x + 16 + tipWidth < state.width ? x + 16 : x - tipWidth - 16;
    state.tip.style.left = `${clamp(left, 4, Math.max(4, state.width - tipWidth - 4))}px`;
    state.tip.style.top = `${clamp(y - tipHeight - 14, 4, Math.max(4, state.height - tipHeight - 4))}px`;
  }

  state.start(() => {
    const { svg, width, height, id } = state;
    if (!rows.length) { geometry = null; emptyChart(state, 'Histórico indisponível', macro); return; }
    const title = `${label}. ${useCandles ? 'Gráfico de candles' : bar ? 'Gráfico de barras' : 'Gráfico de preços'}, ${rows.length} observações. Use as setas esquerda e direita para consultar os valores.`;
    svg.replaceChildren(node('title', {}, title));
    svg.setAttribute('aria-label', title);
    svg.setAttribute('tabindex', '0');
    const right = Math.min(macro ? 68 : 88, Math.max(48, width * 0.21));
    const plot = { left: 6, right: Math.max(18, width - right), top: macro ? 10 : 18, bottom: Math.max(30, height - 30) };
    const [min, max] = bounds(allValues, bar);
    const plotWidth = Math.max(1, plot.right - plot.left);
    const plotHeight = Math.max(1, plot.bottom - plot.top);
    const discrete = useCandles || bar;
    const x = index => discrete
      ? plot.left + (index + 0.5) / rows.length * plotWidth
      : rows.length === 1 ? plot.left + plotWidth / 2 : plot.left + index / (rows.length - 1) * plotWidth;
    const y = value => plot.bottom - (value - min) / (max - min) * plotHeight;
    geometry = { x, y, plot, plotWidth, discrete };
    const ticks = macro && height < 200 ? 3 : 4;
    for (let i = 0; i < ticks; i++) {
      const value = min + (max - min) * i / (ticks - 1);
      const at = y(value);
      svg.append(node('line', { x1: plot.left, y1: at, x2: plot.right, y2: at, stroke: '#f4f5f6', 'stroke-width': 1 }));
      svg.append(node('text', {
        x: plot.right + 10, y: at + 4, fill: macro ? MUTED : TEXT,
        'font-size': macro ? 11 : 12, 'font-family': 'inherit', 'font-weight': macro ? 400 : 500
      }, format.axis(value)));
    }
    const labelCount = Math.min(rows.length, width < 380 ? 3 : 5);
    const indices = [...new Set(Array.from({ length: labelCount }, (_, i) => labelCount === 1 ? 0 : Math.round(i * (rows.length - 1) / (labelCount - 1))))];
    for (const [position, index] of indices.entries()) svg.append(node('text', {
      x: x(index), y: height - 9, fill: macro ? MUTED : TEXT,
      'font-size': macro ? 10 : 11, 'font-family': 'inherit', 'font-weight': macro ? 400 : 600,
      'text-anchor': position === 0 ? 'start' : position === indices.length - 1 ? 'end' : 'middle'
    }, dates.short(rows[index][0])));

    if (useCandles) {
      const candleWidth = clamp(plotWidth / Math.max(rows.length, 1) * 0.58, 1, 14);
      candles.forEach((item, index) => {
        const at = x(index);
        const tone = item.close >= item.open ? GREEN : RED;
        svg.append(node('line', { x1: at, y1: y(item.high), x2: at, y2: y(item.low), stroke: tone, 'stroke-width': 1 }));
        svg.append(node('rect', {
          x: at - candleWidth / 2, y: Math.min(y(item.open), y(item.close)), width: candleWidth,
          height: Math.max(1.1, Math.abs(y(item.open) - y(item.close))), fill: tone, rx: 0.3
        }));
      });
    } else if (bar) {
      const barWidth = clamp(plotWidth / Math.max(rows.length, 1) * 0.64, 2, 28);
      const zero = y(0);
      rows.forEach((item, index) => svg.append(node('rect', {
        x: x(index) - barWidth / 2, y: Math.min(zero, y(item[1])), width: barWidth,
        height: Math.max(1, Math.abs(zero - y(item[1]))), fill: item[1] < 0 ? RED : BLUE, rx: 1.5
      })));
    } else if (rows.length === 1) {
      svg.append(node('circle', { cx: x(0), cy: y(rows[0][1]), r: 3, fill: color }));
    } else {
      const points = rows.map((item, index) => [x(index), y(item[1])]);
      const path = linePath(points);
      const fill = gradient(svg, `${id}-area`, color, macro ? 0.16 : 0.32);
      svg.append(node('path', { d: `${path} L${plot.right},${plot.bottom} L${plot.left},${plot.bottom} Z`, fill }));
      svg.append(node('path', { d: path, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }
    if (visibleAverages.some(finite)) {
      let segment = [];
      const drawSegment = () => {
        if (segment.length === 1) svg.append(node('circle', {
          class: 'px-moving-average-point', cx: segment[0][0], cy: segment[0][1], r: 2.5, fill: BLUE
        }));
        else if (segment.length > 1) svg.append(node('path', {
          class: 'px-moving-average', d: linePath(segment), fill: 'none', stroke: BLUE,
          'stroke-width': 1.5, 'stroke-linejoin': 'round'
        }));
        segment = [];
      };
      visibleAverages.forEach((value, index) => {
        if (finite(value)) segment.push([x(index), y(value)]);
        else drawSegment();
      });
      drawSegment();
      svg.append(node('text', { x: plot.left + 5, y: plot.top + 12, fill: BLUE, 'font-size': 11, 'font-family': 'inherit' }, 'MM 20'));
    }
    const group = node('g', { visibility: 'hidden', 'pointer-events': 'none', 'aria-hidden': 'true' });
    const vertical = node('line', { y1: plot.top, y2: plot.bottom, stroke: '#aeb4bc', 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    const horizontal = node('line', { x1: plot.left, x2: plot.right, stroke: '#c5cad1', 'stroke-width': 1, 'stroke-dasharray': '3 3' });
    const dot = node('circle', { r: 4, fill: '#ffffff', stroke: color, 'stroke-width': 2 });
    group.append(vertical, horizontal, dot);
    svg.append(group);
    crosshair = { group, vertical, horizontal, dot };
    if (activeIndex !== null) show(activeIndex);
  });

  const pointer = event => {
    if (!geometry) return;
    const box = state.svg.getBoundingClientRect();
    const localX = (event.clientX - box.left) / (box.width || 1) * state.width;
    const fraction = (localX - geometry.plot.left) / geometry.plotWidth;
    show(geometry.discrete ? fraction * rows.length - 0.5 : fraction * (rows.length - 1));
  };
  state.svg.addEventListener('pointermove', pointer, { signal: state.signal, passive: true });
  state.svg.addEventListener('pointerdown', pointer, { signal: state.signal, passive: true });
  state.svg.addEventListener('pointerleave', () => {
    if (document.activeElement !== state.svg) hide();
  }, { signal: state.signal });
  state.svg.addEventListener('focus', () => show(rows.length - 1, true), { signal: state.signal });
  state.svg.addEventListener('blur', hide, { signal: state.signal });
  state.svg.addEventListener('keydown', event => {
    const current = activeIndex ?? rows.length - 1;
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(current - 1, true); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); show(current + 1, true); }
    else if (event.key === 'Home') { event.preventDefault(); show(0, true); }
    else if (event.key === 'End') { event.preventDefault(); show(rows.length - 1, true); }
    // Consume Escape only while dismissing our tooltip. The next Escape remains
    // available to a containing native dialog, including the expanded chart.
    else if (event.key === 'Escape' && activeIndex !== null) { event.preventDefault(); hide(); }
  }, { signal: state.signal });
  return state.dispose;
}

/**
 * Main quote chart; candles fall back to the supplied close series if absent.
 * Optional averageSeries uses the same units as series and may include earlier
 * dates for SMA20 warm-up. Only averages at visible dates are drawn or quoted.
 */
export function renderPriceChart(host, { series = [], ohlc = [], mode = 'area', currency = 'BRL', symbol = '', movingAverage = false, averageSeries = [] } = {}) {
  const candles = cleanCandles(ohlc);
  const closeSeries = cleanSeries(series);
  return renderCartesian(host, {
    series: closeSeries.length ? closeSeries : candles.map(item => [item.time, item.close]),
    candles, mode, unit: currency === 'USD' ? 'USD' : 'BRL',
    label: typeof symbol === 'string' && symbol ? symbol : 'Ativo', movingAverage,
    averageSeries: cleanSeries(averageSeries)
  });
}

/** Compact, honest mini chart. Values have no implied timestamps. */
export function renderSparkline(host, { values = [], color, label = 'Evolução de preços', area = true, bar = false } = {}) {
  const rows = (Array.isArray(values) ? values : []).filter(finite);
  const state = mount(host);
  const tone = safeColor(color, rows.length && rows.at(-1) < rows[0] ? RED : GREEN);
  state.start(() => {
    const { svg, width, height, id } = state;
    if (!rows.length) { emptyChart(state, 'Sem histórico', true); return; }
    const format = numericFormatter(rows, 'number');
    const title = `${label}. ${rows.length} observações. Primeiro valor: ${format.full(rows[0])}. Último valor: ${format.full(rows.at(-1))}.`;
    svg.replaceChildren(node('title', {}, title));
    svg.setAttribute('aria-label', title);
    const [min, max] = bounds(rows, bar);
    const padding = 3;
    const x = index => bar
      ? padding + (index + 0.5) / rows.length * (width - padding * 2)
      : rows.length === 1 ? width / 2 : padding + index / (rows.length - 1) * (width - padding * 2);
    const y = value => height - padding - (value - min) / (max - min) * (height - padding * 2);
    if (bar) {
      const barWidth = clamp((width - padding * 2) / rows.length * 0.7, 1, 20);
      const zero = y(0);
      rows.forEach((value, index) => svg.append(node('rect', {
        x: x(index) - barWidth / 2, y: Math.min(zero, y(value)), width: barWidth,
        height: Math.max(1, Math.abs(zero - y(value))), fill: tone, rx: 1
      })));
    } else if (rows.length === 1) svg.append(node('circle', { cx: x(0), cy: y(rows[0]), r: 2.5, fill: tone }));
    else {
      const points = rows.map((value, index) => [x(index), y(value)]);
      const path = linePath(points);
      if (area) svg.append(node('path', {
        d: `${path} L${width - padding},${height} L${padding},${height} Z`,
        fill: gradient(svg, `${id}-area`, tone, 0.24)
      }));
      svg.append(node('path', { d: path, fill: 'none', stroke: tone, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      svg.append(node('circle', { cx: x(rows.length - 1), cy: y(rows.at(-1)), r: 2.4, fill: tone }));
    }
  });
  return state.dispose;
}

/** Dated macro series; negative rates are valid and remain visible. */
export function renderMacroChart(host, { series = [], unit = '%', label = 'Indicador econômico', bar = false } = {}) {
  return renderCartesian(host, {
    series: cleanSeries(series, true), unit: unit === 'BRL' ? 'BRL' : '%',
    label: typeof label === 'string' ? label : 'Indicador econômico', macro: true, bar
  });
}
