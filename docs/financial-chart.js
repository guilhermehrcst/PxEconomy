/** Native financial chart backed by the locally vendored Lightweight Charts. */
import {
  createChart, AreaSeries, CandlestickSeries, LineSeries, HistogramSeries,
  ColorType, CrosshairMode, LineStyle, TrackingModeExitMode
} from './vendor/lightweight-charts-5.3.0.mjs';
import {
  prepareFinancialData, financialReadout, chartTimeToBusinessDay,
  initialLogicalRange, validLogicalRange, periodReturn
} from './chart-data.js';

const GREEN = '#089981';
const RED = '#f23645';
const BLUE = '#2962ff';
const AVERAGE_BLUE = '#1e40af';
const ORANGE = '#ef8b24';
const activeCharts = new WeakMap();
const finite = value => typeof value === 'number' && Number.isFinite(value);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function element(tag, className, text) {
  const result = document.createElement(tag);
  result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function sameRange(a, b) {
  return a === null && b === null || a && b && Math.abs(a.from - b.from) < 1e-6 && Math.abs(a.to - b.to) < 1e-6;
}

/**
 * @param {HTMLElement} host A host with a CSS-controlled, nonzero height.
 * @param {object} options Complete daily history, prices in currency units.
 * onReadout receives UTC business-day milliseconds; format its date in UTC.
 * onStateChange reports waiting, ready, empty, unsupported or error.
 * Period selects the initial window, without removing any historical data.
 * visibleRange restores a previously returned logical range on the same asset.
 */
export function renderFinancialChart(host, options = {}) {
  if (!host || typeof host.replaceChildren !== 'function') throw new TypeError('O gráfico precisa de um elemento host.');
  activeCharts.get(host)?.dispose();

  const data = prepareFinancialData(options);
  const mode = ['candles', 'area', 'line'].includes(options.mode) ? options.mode : 'candles';
  const symbol = typeof options.symbol === 'string' && options.symbol ? options.symbol : 'Ativo';
  const currency = options.currency === 'USD' ? 'USD' : 'BRL';
  const onReadout = typeof options.onReadout === 'function' ? options.onReadout : () => {};
  const onViewportChange = typeof options.onViewportChange === 'function' ? options.onViewportChange : () => {};
  const onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : () => {};
  let lastState = null;
  function setState(state) {
    if (state === lastState) return;
    lastState = state;
    host.dataset.chartState = state;
    onStateChange(state);
  }
  const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency });
  const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const dayFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
  const dayIndices = new Map(data.rows.map((row, index) => [row.day, index]));
  const latest = data.rows.at(-1) || null;
  const hasVolume=Boolean(options.volume&&data.hasVolume);
  const oscillator=options.oscillator==='rsi'&&data.studies.rsi.length?'rsi':options.oscillator==='macd'&&data.studies.signal.length?'macd':'none';
  const trend=periodReturn(data.rows,options.period);
  const trendColor=trend===null||trend===0?BLUE:trend>0?GREEN:RED;
  const fillColor=trend===null||trend===0?'rgba(41,98,255,0.14)':trend>0?'rgba(8,153,129,0.21)':'rgba(242,54,69,0.18)';
  const detail=Boolean(options.detail);
  const paneHeight=height=>Math.max(28,Math.min(140,Math.round(height*0.28)));
  const initialRange = validLogicalRange(options.visibleRange) || initialLogicalRange(data.rows, options.period);
  const cleanup = [];
  const stage = element('div', 'financial-chart-canvas');
  const announcement = element('span', 'financial-chart-announcement');
  stage.style.cssText = 'position:relative;width:100%;height:100%;min-width:0';
  stage.setAttribute('role', 'group');
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', `${symbol}. Gráfico financeiro em ${currency}. Use as setas para consultar os pregões, Home e End para o início e fim, mais e menos para zoom, e zero para todo o histórico.`);
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', 'polite');
  announcement.setAttribute('aria-atomic', 'true');
  announcement.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0';
  if (!host.style.position) host.style.position = 'relative';
  host.replaceChildren(stage, announcement);
  setState('waiting');

  let chart = null;
  let priceSeries = null;
  let resizeObserver = null;
  let resizeFrame = 0;
  let disposed = false;
  let failed = false;
  let activeIndex = null;
  let settingCrosshair = false;
  let pointerFocus = false;
  let resizing = false;
  let lastRange = null;
  let previousWidth = 0;
  let previousHeight = 0;
  let crosshairHandler = null;
  let rangeHandler = null;

  function listen(target, type, handler, config) {
    target.addEventListener(type, handler, config);
    cleanup.push(() => target.removeEventListener(type, handler, config));
  }

  function readout(row, announce = false) {
    onReadout(financialReadout(row));
    if (!announce || !row) return;
    const parts = [`${symbol}, ${dayFormat.format(row.time)}. Fechamento: ${money.format(row.close)}.`];
    if (row.open !== null) parts.push(`Abertura: ${money.format(row.open)}. Máxima: ${money.format(row.high)}. Mínima: ${money.format(row.low)}.`);
    if (row.volume !== null) parts.push(`Volume: ${integer.format(row.volume)}.`);
    if (options.movingAverage && row.average20 !== null) parts.push(`Média de 20 pregões: ${money.format(row.average20)}.`);
    if (options.slowAverage && row.average50 !== null) parts.push(`Média de 50 pregões: ${money.format(row.average50)}.`);
    if(options.bands&&row.bbUpper!==null)parts.push(`Bollinger: inferior ${money.format(row.bbLower)}, média ${money.format(row.bbMiddle)}, superior ${money.format(row.bbUpper)}.`);
    if(oscillator==='rsi'&&row.rsi14!==null)parts.push(`RSI: ${number.format(row.rsi14)}.`);
    if(oscillator==='macd'&&row.macd!==null)parts.push(`MACD: ${number.format(row.macd)}.`);
    if(oscillator==='macd'&&row.macdSignal!==null)parts.push(`Sinal: ${number.format(row.macdSignal)}. Histograma: ${number.format(row.macdHistogram)}.`);
    announcement.textContent = parts.join(' ');
  }

  function showMessage(title, description, state) {
    const message = element('div', 'financial-chart-empty');
    message.setAttribute('role', 'status');
    message.append(element('strong', '', title), element('p', '', description));
    stage.replaceChildren(message);
    stage.removeAttribute('tabindex');
    setState(state);
    readout(null);
  }

  function currentRange() {
    if (!chart || disposed) return null;
    return validLogicalRange(chart.timeScale().getVisibleLogicalRange());
  }

  function clearCursor(announce = false) {
    activeIndex = null;
    if (chart) {
      settingCrosshair = true;
      chart.clearCrosshairPosition();
      settingCrosshair = false;
    }
    readout(latest, announce);
  }

  function ensureVisible(row, index) {
    const scale = chart.timeScale();
    const range = currentRange();
    if (!range) return;
    const logical = scale.timeToIndex(row.day, false) ?? index;
    const span = Math.max(4, range.to - range.from);
    if (logical < range.from + 0.5) scale.setVisibleLogicalRange({ from: logical - 1, to: logical - 1 + span });
    else if (logical > range.to - 0.5) scale.setVisibleLogicalRange({ from: logical + 1 - span, to: logical + 1 });
  }

  function selectObservation(index, announce = true) {
    if (!chart || !data.rows.length || disposed) return;
    activeIndex = clamp(Math.round(index), 0, data.rows.length - 1);
    const row = data.rows[activeIndex];
    ensureVisible(row, activeIndex);
    settingCrosshair = true;
    chart.setCrosshairPosition(row.close, row.day, priceSeries);
    settingCrosshair = false;
    readout(row, announce);
  }

  function changeZoom(factor) {
    if (!chart || disposed) return;
    const range = currentRange();
    if (!range) return;
    const span = range.to - range.from;
    const nextSpan = clamp(span * factor, Math.min(5, data.rows.length + 1), Math.max(20, data.rows.length * 2));
    const center = activeIndex !== null && activeIndex >= range.from && activeIndex <= range.to
      ? activeIndex : (range.from + range.to) / 2;
    const ratio = span > 0 ? (center - range.from) / span : 0.5;
    chart.timeScale().setVisibleLogicalRange({ from: center - nextSpan * ratio, to: center + nextSpan * (1 - ratio) });
  }

  const controller = {
    dispose() {
      if (disposed) return;
      disposed = true;
      resizeObserver?.disconnect();
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      for (const remove of cleanup.splice(0)) remove();
      if (chart) {
        if (crosshairHandler) chart.unsubscribeCrosshairMove(crosshairHandler);
        if (rangeHandler) chart.timeScale().unsubscribeVisibleLogicalRangeChange(rangeHandler);
        chart.remove();
        chart = null;
      }
      if (activeCharts.get(host) === controller) activeCharts.delete(host);
    },
    zoomIn() { changeZoom(0.75); },
    zoomOut() { changeZoom(1 / 0.75); },
    fitContent() {
      if (!chart || disposed) return;
      priceSeries.priceScale().applyOptions({ autoScale: true });
      chart.timeScale().fitContent();
    },
    scrollToLatest() {
      if (!chart || disposed) return;
      chart.timeScale().scrollToPosition(2, false);
      clearCursor();
    },
    getVisibleRange: currentRange
  };
  activeCharts.set(host, controller);

  if (!data.rows.length) {
    showMessage('Histórico indisponível', 'Consulte a fonte para carregar os preços.', 'empty');
    return controller;
  }
  if (mode === 'candles' && !data.hasCandles) {
    showMessage('Candles indisponíveis', 'A fonte não retornou abertura, máxima e mínima válidas. Use o gráfico de área ou de linha.', 'empty');
    return controller;
  }
  let supported = false;
  try {
    supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && typeof ResizeObserver === 'function' && typeof requestAnimationFrame === 'function'
      && Boolean(document.createElement('canvas').getContext('2d'));
  } catch { supported = false; }
  if (!supported) {
    showMessage('Gráfico não suportado neste navegador', 'Atualize o navegador para usar o gráfico interativo. Os dados continuam disponíveis nos demais painéis.', 'unsupported');
    return controller;
  }

  const priceFormat = { type: 'custom', minMove: 0.01, formatter: value => number.format(value) };
  function initialize(width, height) {
    try {
      stage.replaceChildren();
      chart = createChart(stage, {
        width, height, autoSize: false,
        layout: {
          background: { type: ColorType.Solid, color: '#ffffff' }, textColor: '#30343c',
          fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif', fontSize: 11,
          attributionLogo: true,
          panes: { enableResize: true, separatorColor: '#e7eaf0', separatorHoverColor: '#dce5ff' }
        },
        rightPriceScale: {
          autoScale: true, borderVisible: false, minimumWidth: 64,
          scaleMargins: { top: 0.06, bottom: hasVolume?0.18:0.05 }, alignLabels: true,
          ticksVisible: false, entireTextOnly: true
        },
        leftPriceScale: { visible: false },
        timeScale: {
          borderVisible: detail, borderColor: '#eceef2', timeVisible: false, secondsVisible: false,
          rightOffset: 2, minBarSpacing: 2, barSpacing: 9, lockVisibleTimeRangeOnResize: true,
          fixLeftEdge: false, fixRightEdge: false, allowBoldLabels: true,
          minimumHeight: 28, shiftVisibleRangeOnNewBar: false
        },
        grid: {
          vertLines: { color: '#f4f5f7', visible: detail },
          horzLines: { color: '#eef0f3', visible: detail }
        },
        crosshair: {
          mode: CrosshairMode.Normal,
          vertLine: { color: '#9da6b4', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#263247' },
          horzLine: { color: '#9da6b4', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#263247' }
        },
        localization: {
          locale: 'pt-BR', dateFormat: 'dd MMM yyyy',
          timeFormatter: time => {
            const day = chartTimeToBusinessDay(time);
            return day ? dayFormat.format(Date.parse(`${day}T00:00:00.000Z`)) : '';
          }
        },
        handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
        handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true },
        kineticScroll: { mouse: true, touch: true },
        trackingMode: { exitMode: TrackingModeExitMode.OnNextTap }
      });
      const common = {
        priceScaleId: 'right', priceFormat, lastValueVisible: detail,
        priceLineVisible: detail&&mode==='candles', priceLineWidth: 1, priceLineStyle: LineStyle.Dashed
      };
      if (mode === 'candles') {
        priceSeries = chart.addSeries(CandlestickSeries, {
          ...common, upColor: GREEN, downColor: RED, borderVisible: false,
          wickUpColor: GREEN, wickDownColor: RED
        });
        priceSeries.setData(data.candles);
      } else if (mode === 'line') {
        priceSeries = chart.addSeries(LineSeries, { ...common, color: trendColor, lineWidth: 2, crosshairMarkerRadius: 3 });
        priceSeries.setData(data.prices);
      } else {
        priceSeries = chart.addSeries(AreaSeries, {
          ...common, lineColor: trendColor, lineWidth: 2, topColor: fillColor,
          bottomColor: 'rgba(255,255,255,0)', crosshairMarkerRadius: 3
        });
        priceSeries.setData(data.prices);
      }
      for (const [enabled, history, color, lineStyle] of [
        [options.movingAverage, data.average20, AVERAGE_BLUE, LineStyle.Dashed],
        [options.slowAverage, data.average50, ORANGE, LineStyle.Solid]
      ]) {
        if (!enabled || !history.length) continue;
        chart.addSeries(LineSeries, {
          priceScaleId: 'right', color, lineStyle, lineWidth: 2, priceFormat,
          lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false
        }).setData(history);
      }
      if(options.bands&&data.studies.upper.length){
        for(const [points,color,style] of [[data.studies.upper,'#8b68c5',LineStyle.Solid],[data.studies.middle,'#a89aba',LineStyle.Dashed],[data.studies.lower,'#8b68c5',LineStyle.Solid]])
          chart.addSeries(LineSeries,{priceScaleId:'right',priceFormat,color,lineStyle:style,lineWidth:1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false}).setData(points);
      }
      // Volume uses a separate overlay scale, preserving room for price candles.
      if(hasVolume){
        const v=chart.addSeries(HistogramSeries,{priceFormat:{type:'volume'},priceScaleId:'volume',lastValueVisible:false,priceLineVisible:false,base:0});
        v.setData(data.volumes);
        v.priceScale().applyOptions({autoScale:true,scaleMargins:{top:0.83,bottom:0.015}});
      }
      if(oscillator!=='none'){
        const opts={priceScaleId:'right',priceFormat:{type:'price',precision:2,minMove:0.01},lastValueVisible:true,priceLineVisible:false};
        if(oscillator==='rsi'){
          const s=chart.addSeries(LineSeries,{...opts,color:'#8464c4',lineWidth:2,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>({priceRange:{minValue:0,maxValue:100}})},1);
          s.setData(data.studies.rsi);
          for(const level of [30,70])s.createPriceLine({price:level,color:'#a3a7b1',lineWidth:1,lineStyle:LineStyle.Dashed,axisLabelVisible:false,title:''});
          s.priceScale().applyOptions({autoScale:true,scaleMargins:{top:0.08,bottom:0.08}});
        }else{
          chart.addSeries(HistogramSeries,{...opts,lastValueVisible:false,base:0},1).setData(data.studies.histogram);
          chart.addSeries(LineSeries,{...opts,color:'#2962ff',lineWidth:1,crosshairMarkerVisible:false},1).setData(data.studies.macd);
          const s=chart.addSeries(LineSeries,{...opts,color:'#e18a32',lineWidth:1,crosshairMarkerVisible:false},1);
          s.setData(data.studies.signal);
          s.createPriceLine({price:0,color:'#a3a7b1',lineWidth:1,lineStyle:LineStyle.Dashed,axisLabelVisible:false,title:''});
          s.priceScale().applyOptions({autoScale:true,scaleMargins:{top:0.12,bottom:0.10}});
        }
        chart.panes()[1].setHeight(paneHeight(height));
      }
      const notices = [];
      if (options.volume && !data.hasVolume) notices.push('Volume histórico indisponível na fonte.');
      if (options.movingAverage && !data.average20.length) notices.push('MM20 requer 20 fechamentos.');
      if (options.slowAverage && !data.average50.length) notices.push('MM50 requer 50 fechamentos.');
      if (notices.length) {
        const notice = element('div', 'financial-chart-notice', notices.join(' '));
        notice.style.cssText = 'position:absolute;top:8px;left:12px;z-index:3;pointer-events:none';
        stage.append(notice);
      }
      for (const canvas of stage.querySelectorAll('canvas')) canvas.setAttribute('aria-hidden', 'true');
      if (initialRange) chart.timeScale().setVisibleLogicalRange(initialRange);
      lastRange = currentRange();
      crosshairHandler = event => {
        if (settingCrosshair || disposed) return;
        const day = chartTimeToBusinessDay(event.time);
        const row = day && event.point ? data.byDay.get(day) : null;
        activeIndex = row ? dayIndices.get(day) : null;
        readout(row || latest);
      };
      rangeHandler = range => {
        const next = validLogicalRange(range);
        if (sameRange(next, lastRange)) return;
        lastRange = next;
        if (!resizing && !disposed) onViewportChange(next);
      };
      chart.subscribeCrosshairMove(crosshairHandler);
      chart.timeScale().subscribeVisibleLogicalRangeChange(rangeHandler);
      setState('ready');
      readout(latest);
    } catch {
      failed = true;
      if (chart) { chart.remove(); chart = null; }
      showMessage('Não foi possível iniciar o gráfico', 'Atualize a página ou use outro navegador.', 'error');
    }
  }

  function resize() {
    if (disposed || failed) return;
    const box = host.getBoundingClientRect();
    const width = Math.floor(box.width);
    const height = Math.floor(box.height);
    if (width <= 0 || height <= 0 || width === previousWidth && height === previousHeight) return;
    const oldHeight = previousHeight;
    previousWidth = width;
    previousHeight = height;
    if (!chart) { initialize(width, height); return; }
    const range = currentRange();
    resizing = true;
    chart.resize(width, height);
    if(oscillator!=='none'&&height!==oldHeight)chart.panes()[1].setHeight(paneHeight(height));
    if (range) chart.timeScale().setVisibleLogicalRange(range);
    lastRange = currentRange();
    resizing = false;
  }

  listen(stage, 'pointerdown', event => {
    if (event.pointerType === 'touch' || event.target.closest?.('a,button,input')) return;
    pointerFocus = true;
    stage.focus({ preventScroll: true });
    pointerFocus = false;
  }, { passive: true });
  listen(stage, 'focus', () => { if (!pointerFocus) selectObservation(data.rows.length - 1); });
  listen(stage, 'blur', () => { if (chart) clearCursor(); });
  listen(stage, 'keydown', event => {
    if (event.target !== stage || !chart || disposed) return;
    const current = activeIndex ?? data.rows.length - 1;
    if (event.key === 'ArrowLeft') { event.preventDefault(); selectObservation(current - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); selectObservation(current + 1); }
    else if (event.key === 'Home') { event.preventDefault(); selectObservation(0); }
    else if (event.key === 'End') { event.preventDefault(); selectObservation(data.rows.length - 1); }
    else if (event.key === '+' || event.key === '=') { event.preventDefault(); controller.zoomIn(); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); controller.zoomOut(); }
    else if (event.key === '0') { event.preventDefault(); controller.fitContent(); }
    else if (event.key === 'Escape' && activeIndex !== null) { event.preventDefault(); event.stopPropagation(); clearCursor(true); }
  });
  resizeObserver = new ResizeObserver(() => {
    if (resizeFrame || disposed) return;
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; resize(); });
  });
  resizeObserver.observe(host);
  resize();
  return controller;
}
