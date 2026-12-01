/** Official TradingView embeds, loaded once when requested or near the viewport. */
import { stockWidgetConfig } from './stock-coverage.mjs';
export const WIDGET_CONFIG = Object.freeze({
  stocks: stockWidgetConfig(),
  news: {
    script: 'https://s3.tradingview.com/external-embedding/embed-widget-timeline.js',
    title: 'Notícias internacionais em inglês — TradingView',
    sourceURL: 'https://www.tradingview.com/news/top-providers/tradingview/',
    docsURL: 'https://www.tradingview.com/widget-docs/widgets/news/legacy-top-stories/',
    credit: 'Top stories',
    settings: { feedMode: 'all_symbols', displayMode: 'regular', locale: 'en' }
  },
  markets: {
    script: 'https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js',
    title: 'Índices, moedas e commodities — TradingView',
    sourceURL: 'https://www.tradingview.com/markets/',
    docsURL: 'https://www.tradingview.com/widget-docs/widgets/watchlists/market-overview/',
    credit: 'World markets',
    notice: 'Índices via CFDs. Atrasos e disponibilidade variam conforme a fonte.',
    settings: {
      locale: 'br', dateRange: '1M', showChart: true, showSymbolLogo: true,
      showFloatingTooltip: true, plotLineColorGrowing: '#079b87',
      plotLineColorFalling: '#ef4352',
      belowLineFillColorGrowing: 'rgba(7,155,135,0.18)',
      belowLineFillColorGrowingBottom: 'rgba(7,155,135,0)',
      belowLineFillColorFalling: 'rgba(239,67,82,0.18)',
      belowLineFillColorFallingBottom: 'rgba(239,67,82,0)',
      tabs: [
        { title: 'Índices', symbols: [
          { s: 'FOREXCOM:SPXUSD', d: 'S&P 500 · CFD' },
          { s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100 · CFD' },
          { s: 'FOREXCOM:DJI', d: 'Dow Jones · CFD' },
          { s: 'FOREXCOM:UKXGBP', d: 'FTSE 100 · CFD' }
        ] },
        { title: 'Moedas', symbols: [
          { s: 'FX:EURUSD', d: 'Euro / Dólar' },
          { s: 'FX:GBPUSD', d: 'Libra / Dólar' },
          { s: 'FX:USDJPY', d: 'Dólar / Iene' },
          { s: 'FX:USDCHF', d: 'Dólar / Franco suíço' }
        ] },
        { title: 'Commodities', symbols: [
          { s: 'CMCMARKETS:GOLD', d: 'Ouro · CFD' },
          { s: 'PYTH:WTI3!', d: 'Petróleo WTI · PYTH' },
          { s: 'BMFBOVESPA:CCM1!', d: 'Milho · futuro B3' }
        ] }
      ]
    }
  },
  calendar: {
    script: 'https://s3.tradingview.com/external-embedding/embed-widget-events.js',
    title: 'Calendário econômico internacional — TradingView',
    sourceURL: 'https://www.tradingview.com/economic-calendar/',
    docsURL: 'https://www.tradingview.com/widget-docs/widgets/calendars/economic-calendar/',
    credit: 'Economic calendar',
    settings: { locale: 'br' }
  }
});

const states = new WeakMap();

function externalLink(text, url) {
  const link = document.createElement('a');
  link.textContent = text;
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener nofollow';
  return link;
}

function setHeight(state) {
  const height = state.type === 'news'
    ? (window.matchMedia('(max-width:650px)').matches ? 480 : 420) : 560;
  state.host.style.height = `${height}px`;
  state.host.style.minHeight = `${height}px`;
}

function prepare(host) {
  if (states.has(host)) return states.get(host);
  const type = host.dataset.widget;
  const config = WIDGET_CONFIG[type];
  if (!config) throw new Error('Painel de mercado não reconhecido.');
  const state = { host, type, config, phase: 'idle', promise: null, cleanup: [], disposed: false };
  states.set(host, state);

  host.style.display = 'flex';
  host.style.flexDirection = 'column';
  host.dataset.widgetState = 'idle';
  const mount = document.createElement('div');
  mount.className = 'tradingview-widget-container';
  Object.assign(mount.style, { width: '100%', height: '100%', flex: '1 1 0', minHeight: '0', background: '#fff' });
  const placeholder = host.querySelector('.widget-placeholder') || document.createElement('div');
  placeholder.classList.add('widget-placeholder');
  placeholder.style.height = 'calc(100% - 32px)';
  placeholder.style.minHeight = '0';

  const credit = document.createElement('div');
  credit.className = 'tradingview-widget-copyright widget-credit';
  Object.assign(credit.style, { height: '32px', padding: '0 8px', lineHeight: '32px', fontSize: '13px', textAlign: 'center' });
  const link = externalLink(config.credit, config.sourceURL);
  link.className = 'blue-text';
  const trademark = document.createElement('span');
  trademark.className = 'trademark';
  trademark.textContent = ' by TradingView';
  credit.append(link, trademark);
  mount.append(placeholder, credit);
  host.replaceChildren(mount);

  const notice = document.createElement('p');
  notice.className = 'widget-load-notice';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  Object.assign(notice.style, { flex: '0 0 auto', margin: '0', padding: '10px 14px', fontSize: '13px', lineHeight: '1.5', color: '#606774', background: '#f7f8fa' });
  host.append(notice);
  if (config.notice) {
    const detail = document.createElement('p');
    detail.className = 'widget-provider-note';
    detail.textContent = config.notice;
    Object.assign(detail.style, { flex: '0 0 auto', margin: '0', padding: '9px 12px', fontSize: '12px', lineHeight: '1.5', color: '#606774', borderTop: '1px solid #eceef2', background: '#fff' });
    host.append(detail);
  }
  Object.assign(state, { mount, placeholder, credit, notice });
  setHeight(state);
  return state;
}

function showNotice(state, text) {
  state.notice.replaceChildren(document.createTextNode(`${text} `), externalLink('Abrir na fonte', state.config.sourceURL));
  state.notice.hidden = false;
}

function dispose(state) {
  if (state.disposed) return;
  state.disposed = true;
  state.phase = 'removed';
  state.host.dataset.widgetState = 'removed';
  for (const cleanup of state.cleanup.splice(0)) cleanup();
  // Removing iframe documents closes their live data connections.
  state.mount.querySelectorAll('iframe').forEach(frame => frame.remove());
  state.settle?.({ status: 'removed', type: state.type });
}

/**
 * Returns {status:'loaded'|'slow'|'error'|'removed',type}. A slow result does not
 * destroy the frame: a late iframe load still clears the nonblocking notice.
 */
export function loadWidget(host) {
  const state = prepare(host);
  if (!host.isConnected || state.disposed) return Promise.resolve({ status: 'removed', type: state.type });
  if (state.promise) return state.promise;
  state.phase = 'loading';
  host.dataset.widgetState = 'loading';
  host.setAttribute('aria-busy', 'true');
  state.promise = new Promise(resolve => { state.settle = resolve; });

  const target = document.createElement('div');
  target.className = 'tradingview-widget-container__widget';
  Object.assign(target.style, { height: 'calc(100% - 32px)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', padding: '24px', textAlign: 'center' });
  const loading = document.createElement('p');
  loading.textContent = 'Carregando painel do TradingView…';
  loading.style.fontSize = '14px';
  target.append(loading);
  state.placeholder.replaceWith(target);

  const frameListeners = new Map();
  const loaded = () => {
    if (state.disposed || !host.isConnected) return;
    state.phase = 'loaded';
    host.dataset.widgetState = 'loaded';
    host.setAttribute('aria-busy', 'false');
    state.notice.hidden = true;
    clearTimeout(timer);
    state.settle({ status: 'loaded', type: state.type });
  };
  const watchFrames = () => {
    for (const frame of state.mount.querySelectorAll('iframe')) {
      frame.title = state.config.title;
      if (!frameListeners.has(frame)) {
        frame.addEventListener('load', loaded);
        frameListeners.set(frame, loaded);
      }
    }
  };
  const mutation = new MutationObserver(watchFrames);
  mutation.observe(state.mount, { childList: true, subtree: true });
  state.cleanup.push(() => mutation.disconnect(), () => {
    for (const [frame, listener] of frameListeners) frame.removeEventListener('load', listener);
  });

  const timer = setTimeout(() => {
    if (state.disposed || !host.isConnected || state.phase === 'loaded' || state.phase === 'error') return;
    state.phase = 'slow';
    host.dataset.widgetState = 'slow';
    host.setAttribute('aria-busy', 'false');
    showNotice(state, 'O painel está demorando para responder.');
    state.settle({ status: 'slow', type: state.type });
  }, 12_000);
  state.cleanup.push(() => clearTimeout(timer));

  const script = document.createElement('script');
  script.src = state.config.script;
  script.async = true;
  script.type = 'text/javascript';
  script.textContent = JSON.stringify({
    width: '100%', height: '100%', colorTheme: 'light', isTransparent: true,
    ...state.config.settings
  });
  const failed = () => {
    if (state.disposed || !host.isConnected) return;
    clearTimeout(timer);
    state.phase = 'error';
    host.dataset.widgetState = 'error';
    host.setAttribute('aria-busy', 'false');
    loading.textContent = 'Não foi possível carregar este painel agora.';
    target.append(externalLink('Abrir painel na fonte', state.config.sourceURL),
      externalLink('Sobre a integração', state.config.docsURL));
    showNotice(state, 'A fonte pode estar indisponível ou bloqueada neste navegador.');
    state.settle({ status: 'error', type: state.type });
  };
  script.addEventListener('error', failed, { once: true });
  state.cleanup.push(() => script.removeEventListener('error', failed));
  // Never interpret script load as data readiness; wait for its iframe.
  state.mount.append(script);
  watchFrames();
  return state.promise;
}

/** Initialize recognized static hosts. Returns an optional teardown function. */
export function initWidgets(root = document) {
  const hosts = [...root.querySelectorAll('[data-widget]')].filter(host => WIDGET_CONFIG[host.dataset.widget]);
  const owned = hosts.map(prepare);
  let stopped = false;
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      void loadWidget(entry.target);
    }
  }, { rootMargin: '200px 0px', threshold: 0.01 }) : null;
  hosts.forEach(host => observer?.observe(host));

  const click = event => {
    const button = event.target.closest?.('[data-load-widget]');
    const host = button?.closest('[data-widget]');
    if (!host || !hosts.includes(host)) return;
    event.preventDefault();
    observer?.unobserve(host);
    void loadWidget(host);
  };
  root.addEventListener('click', click);
  const media = window.matchMedia('(max-width:650px)');
  const resize = () => owned.filter(state => !state.disposed).forEach(setHeight);
  media.addEventListener('change', resize);

  const removal = new MutationObserver(() => {
    for (const state of owned) {
      if (!state.host.isConnected) {
        observer?.unobserve(state.host);
        dispose(state);
      }
    }
  });
  removal.observe(document.documentElement, { childList: true, subtree: true });

  return () => {
    if (stopped) return;
    stopped = true;
    observer?.disconnect();
    removal.disconnect();
    root.removeEventListener('click', click);
    media.removeEventListener('change', resize);
    owned.forEach(dispose);
  };
}
