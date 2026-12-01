import { COMPANIES, SYMBOLS, INITIAL, STORAGE_KEY, isInt, validSymbol, replay, usable, calculateValuation } from './paper-core.js';
import { fetchB3List, fetchPaperQuotes, fetchMacroSeries, fetchCrypto } from './market-data.js';
import { renderSparkline, renderMacroChart } from './charts.js';
import { renderFinancialChart } from './financial-chart.js';
import { ARTICLES } from './learning.js';
import { initWidgets } from './widgets.js';
import { usesMarketGateway } from './gateway-client.js';
import { b3ListLimit } from './stock-coverage.mjs';

const $ = id => document.getElementById(id);
const $$ = selector => [...document.querySelectorAll(selector)];
const brl = new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'});
const usd = new Intl.NumberFormat('pt-BR', {style:'currency',currency:'USD'});
const numeric = new Intl.NumberFormat('pt-BR', {minimumFractionDigits:2,maximumFractionDigits:2});
const integer = new Intl.NumberFormat('pt-BR', {maximumFractionDigits:0});
const compact = new Intl.NumberFormat('pt-BR', {notation:'compact',maximumFractionDigits:2});
const dateTime = new Intl.DateTimeFormat('pt-BR', {day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const fullDateTime = new Intl.DateTimeFormat('pt-BR', {dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const onlyDate = new Intl.DateTimeFormat('pt-BR', {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'});
const money = cents => brl.format(cents / 100);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const number = value => finite(value) ? numeric.format(value) : '—';
const percentage = value => finite(value) ? `${value > 0 ? '+' : ''}${numeric.format(value)}%` : '—';
const price = (value, currency='BRL') => finite(value) ? (currency === 'USD' ? usd : brl).format(value) : '—';
const short = value => finite(value) ? compact.format(value) : '—';
const direction = value => !finite(value) || value === 0 ? '' : value > 0 ? 'up' : 'down';
const WATCH_KEY = 'pxeconomy.watchlist.v1';
const FRIENDLY_NAMES={...COMPANIES,B3SA3:'B3',BBDC4:'Bradesco',BBDC3:'Bradesco',ABEV3:'Ambev',BBAS3:'Banco do Brasil',ITSA4:'Itaúsa'};
const displayName=item=>FRIENDLY_NAMES[item.symbol]||item.name||item.symbol;
const PAGE_SIZE = 15;
const state = {
  b3:[], crypto:[], quotes:new Map(), macro:new Map(),
  chartSymbol:'PETR4', chartPeriod:'3mo', chartMode:'candles', chartExpanded:false, movingAverage:false, slowAverage:false, volume:true, bands:false, oscillator:'none',
  filter:'all', sector:'', sortKey:'volume', sortDirection:-1, page:0,
  watchlist:new Set(), orders:[], portfolio:null, storageOK:false, storageError:'',
  tradeBusy:false, refreshBusy:false, refreshAt:0,
  sources:{
    quotes:{label:'Cotações do simulador',status:'loading',url:'https://brapi.dev/docs/acoes'},
    b3:{label:'Ações brasileiras · brapi',status:'loading',url:'https://brapi.dev/docs/acoes/list'},
    crypto:{label:'Criptomoedas · CoinGecko',status:'loading',url:'https://www.coingecko.com/en/api'},
    macro:{label:'Economia · Banco Central',status:'loading',url:'https://dadosabertos.bcb.gov.br/'}
  }
};
let toastTimer, confirmCallback, lastFilteredStocks=[], mainChartController=null;
const smallCharts = new Map();

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function icon(name, className='icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class',className); svg.setAttribute('aria-hidden','true');
  const use = document.createElementNS('http://www.w3.org/2000/svg','use');
  use.setAttribute('href',`#i-${name}`); svg.append(use); return svg;
}
function action(label, callback, className='button secondary') {
  const button = el('button',className,label); button.type='button'; button.addEventListener('click',callback); return button;
}
function changeNode(value, className='change') { return el('span',`${className} ${direction(value)}`,percentage(value)); }
function setChange(id, value, suffix='') { const node=$(id); node.textContent=percentage(value)+suffix; node.className=`change ${direction(value)}`; }
function setMoney(id, cents, signedColor=false) { const node=$(id); node.textContent=cents===null?'—':money(cents); if(signedColor) node.className=cents===null?'':direction(cents); }
function showToast(message) {
  clearTimeout(toastTimer); $('toast').textContent=message; $('toast').hidden=false;
  toastTimer=setTimeout(()=>{$('toast').hidden=true;},4200);
}
function showDialog(id) { const dialog=$(id); if(!dialog.open) dialog.showModal(); }
function closeDialog(element) { const dialog=element.closest('dialog'); if(dialog?.open) dialog.close(); }
function confirmAction(title,message,callback,label='Confirmar') {
  confirmCallback=callback; $('confirm-title').textContent=title; $('confirm-message').textContent=message; $('confirm-action').textContent=label; showDialog('confirm-dialog');
}
function empty(target,title,description,buttonLabel,callback) {
  const box=el('div','empty-state'); box.append(el('strong','',title));
  if(description) box.append(el('p','',description));
  if(buttonLabel&&callback) box.append(action(buttonLabel,callback)); target.replaceChildren(box);
}
function logo(item, size='') {
  const box=el('span',`asset-logo ${size}`); box.setAttribute('aria-hidden','true');
  if(item?.logo) {
    const image=el('img'); image.src=item.logo; image.alt=''; image.loading='lazy'; image.referrerPolicy='no-referrer';
    image.addEventListener('error',()=>{box.textContent=(item.symbol||'').slice(0,5);},{once:true}); box.append(image);
  } else box.textContent=(item?.symbol||'').slice(0,5);
  return box;
}
function paperAsset(symbol) {
  const q=state.quotes.get(symbol), listed=state.b3.find(item=>item.symbol===symbol);
  return {symbol,name:COMPANIES[symbol],price:q?q.price/100:null,change:q?.change??null,logo:q?.logo||listed?.logo||null,volume:q?.volume??listed?.volume??null,marketCap:q?.marketCap??listed?.marketCap??null,sector:listed?.sector||'',kind:'b3'};
}
function findAsset(symbol,kind='b3') { return kind==='crypto' ? state.crypto.find(item=>item.symbol===symbol) : validSymbol(symbol)?paperAsset(symbol):state.b3.find(item=>item.symbol===symbol); }
function quoteRow(item,{kind='b3',rank=false,subtext=null}={}) {
  const row=el('button','quote-row quote-row-button'); row.type='button';
  row.setAttribute('aria-label',`${item.name||item.symbol}, ${item.symbol}, ${price(item.price,kind==='crypto'?'USD':'BRL')}, ${percentage(item.change)}. Abrir detalhes.`);
  const identity=el('span','quote-identity'); identity.append(el('span','quote-name',displayName(item)),el('span','ticker-tag',item.symbol));
  const values=el('span','quote-values'); const p=el('span','quote-price',number(item.price)); p.append(el('span','currency-unit',kind==='crypto'?'USD':'BRL')); values.append(p);
  if(subtext) values.append(el('span','quiet',subtext)); else if(!rank) values.append(changeNode(item.change));
  row.append(logo(item),identity,values);
  if(rank) row.append(el('span',`rank-badge ${!finite(item.change)?'neutral':item.change<0?'negative':''}`,percentage(item.change)));
  row.addEventListener('click',()=>openAsset(item.symbol,kind)); return row;
}
function miniChart(host,values,options={}) {
  if(!host) return;
  smallCharts.get(host)?.();
  if(values.length<2&&host.classList.contains('trend-spark')) { host.replaceChildren(); return; }
  const cleanup=renderSparkline(host,{values,label:options.label||'Histórico de preços',area:true,...options}); smallCharts.set(host,cleanup);
}
function clearChartChildren(target) {
  for(const [host,dispose] of smallCharts) { if(target.contains(host)){dispose();smallCharts.delete(host);} }
  target.replaceChildren();
}
function loadWatchlist() {
  try { const raw=localStorage.getItem(WATCH_KEY); const list=raw===null?['PETR4','VALE3','ITUB4']:JSON.parse(raw); if(!Array.isArray(list)||list.length>500||list.some(x=>typeof x!=='string'||!/^[A-Z0-9]{2,15}$/.test(x))) throw Error(); state.watchlist=new Set(list); }
  catch { state.watchlist=new Set(); }
}
function toggleFavorite(symbol) {
  const next=new Set(state.watchlist); next.has(symbol)?next.delete(symbol):next.add(symbol);
  try {localStorage.setItem(WATCH_KEY,JSON.stringify([...next]));state.watchlist=next;renderScreener();renderWatchlist();showToast(next.has(symbol)?`${symbol} adicionado à sua lista.`:`${symbol} removido da sua lista.`);}
  catch {showToast('Não foi possível salvar sua lista neste navegador.');}
}
function starButton(symbol) {
  const button=el('button','star-button');button.type='button';button.append(icon('star'));
  const active=state.watchlist.has(symbol);button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',`${active?'Remover':'Adicionar'} ${symbol} ${active?'dos':'aos'} favoritos`);
  button.addEventListener('click',()=>toggleFavorite(symbol));return button;
}
function renderWatchlist() {
  const target=$('watchlist-items');target.replaceChildren();
  const list=[...state.watchlist].map(s=>findAsset(s)||state.crypto.find(c=>c.symbol===s)).filter(Boolean);
  if(!list.length){empty(target,'Seu mercado, do seu jeito','Marque uma estrela no rastreador de ações para começar.');return;}
  for(const item of list){const row=el('div','watchlist-row');row.append(quoteRow(item,{kind:item.id?'crypto':'b3'}),starButton(item.symbol));target.append(row);}
}
function readLedger() {
  try {
    const raw=localStorage.getItem(STORAGE_KEY),orders=raw===null?[]:JSON.parse(raw),portfolio=replay(orders);
    state.orders=orders;state.portfolio=portfolio;state.storageOK=true;state.storageError='';
  } catch {
    state.orders=[];state.portfolio=null;state.storageOK=false;state.storageError='Não foi possível ler sua carteira local. Importe uma cópia válida ou reinicie a simulação para restaurar o acesso. Nenhuma operação será registrada.';
  }
}
function persistLedger(orders) {
  const portfolio=replay(orders);localStorage.setItem(STORAGE_KEY,JSON.stringify(orders));
  state.orders=orders;state.portfolio=portfolio;state.storageOK=true;state.storageError='';
}
async function withLedgerLock(callback) {
  if(navigator.locks?.request) return navigator.locks.request('pxeconomy-paper-ledger',callback);
  return callback();
}
function emptyTable(target,columns,title,description='') {
  const row=el('tr'),cell=el('td','table-empty');cell.colSpan=columns;cell.append(el('strong','',title));if(description)cell.append(el('span','',description));row.append(cell);target.replaceChildren(row);
}
function portfolioRow(target,values) {
  const row=el('tr');for(const [index,value] of values.entries()){const cell=el('td',index>0?'numeric':'');if(value instanceof Node)cell.append(value);else cell.textContent=String(value);row.append(cell);}target.append(row);
}
function renderPortfolio() {
  const p=state.portfolio,positions=$('positions'),history=$('orders');positions.replaceChildren();history.replaceChildren();
  if(!state.storageOK||!p) {
    for(const id of ['equity','cash','total-pnl','total-return','position-count','positions-value','realized-pnl','unrealized-pnl','hero-equity','hero-return','hero-positions','hero-orders']) $(id).textContent='—';
    $('equity-note').textContent='Carteira indisponível';emptyTable(positions,6,'Carteira local indisponível',state.storageError);emptyTable(history,7,'Histórico indisponível','Seu armazenamento não foi alterado.');updateTrade();return;
  }
  setMoney('cash',p.cash);setMoney('realized-pnl',p.realized,true);$('position-count').textContent=Object.keys(p.positions).length;
  let value=0,cost=0,complete=true;
  for(const [symbol,position] of Object.entries(p.positions)) {
    const q=state.quotes.get(symbol),valid=usable(q),amount=valid?q.price*position.qty:null;cost+=position.cost;if(amount===null)complete=false;else value+=amount;
    const assetButton=action(symbol,()=>openAsset(symbol),'text-link');
    portfolioRow(positions,[assetButton,integer.format(position.qty),brl.format(position.cost/position.qty/100),valid?money(q.price):'—',amount===null?'—':money(amount),el('span',amount===null?'':direction(amount-position.cost),amount===null?'—':money(amount-position.cost))]);
  }
  if(!Object.keys(p.positions).length)emptyTable(positions,6,'Seu primeiro movimento começa aqui','Escolha um ativo e registre uma compra com dinheiro virtual.');
  const equity=complete?p.cash+value:null,total=complete?equity-INITIAL:null;
  setMoney('positions-value',complete?value:null);setMoney('unrealized-pnl',complete?value-cost:null,true);setMoney('equity',equity);setMoney('total-pnl',total,true);
  $('total-return').textContent=complete?percentage(total/INITIAL*100):'—';$('total-return').className=direction(total);
  $('equity-note').textContent=complete?(state.orders.length?'Ao último preço consultado':'Saldo inicial da simulação'):'Atualize as cotações das posições';
  $('hero-equity').replaceChildren();
  if(equity===null)$('hero-equity').textContent='—';else{const formatted=money(equity),comma=formatted.lastIndexOf(',');$('hero-equity').append(document.createTextNode(formatted.slice(0,comma)),el('span','',formatted.slice(comma)));}
  $('hero-return').textContent=complete?percentage(total/INITIAL*100):'—';$('hero-positions').textContent=Object.keys(p.positions).length;$('hero-orders').textContent=state.orders.length;
  for(const order of [...state.orders].reverse()) {
    const row=el('tr');const values=[fullDateTime.format(order.at),order.symbol,el('span',order.side==='buy'?'up':'down',order.side==='buy'?'Compra':'Venda'),integer.format(order.qty),money(order.price),money(order.qty*order.price),fullDateTime.format(order.quoteAt)];
    values.forEach((value,index)=>{const cell=el('td',index>=3&&index<=5?'numeric':'');if(value instanceof Node)cell.append(value);else cell.textContent=value;row.append(cell);});history.append(row);
  }
  if(!state.orders.length)emptyTable(history,7,'Nenhuma operação por enquanto','As suas compras e vendas simuladas aparecerão aqui.');
  $('market-state').textContent=`${[...state.quotes.values()].filter(q=>usable(q)).length} de 4 cotações utilizáveis`;
  updateTrade();
}
function updateTrade() {
  const symbol=$('trade-symbol').value,side=$('trade-side').value,qty=Number($('trade-qty').value),q=state.quotes.get(symbol),button=$('trade-submit');
  button.disabled=true;button.textContent=side==='sell'?'Simular venda':'Simular compra';button.classList.toggle('sell',side==='sell');$('trade-total').textContent='—';$('trade-price').textContent='Sem cotação válida';
  if(!state.storageOK){$('trade-status').textContent=state.storageError;return;}
  if(state.tradeBusy){$('trade-status').textContent='Registrando operação simulada…';return;}
  if(!usable(q)){$('trade-status').textContent='Consulte uma cotação recente antes de simular.';return;}
  $('trade-price').textContent=`${money(q.price)} por ação · cotação de ${fullDateTime.format(q.at)}`;
  if(!isInt(qty,1,1000000)){$('trade-status').textContent='Informe uma quantidade inteira entre 1 e 1.000.000.';return;}
  $('trade-total').textContent=money(qty*q.price);
  try {replay([...state.orders,{symbol,side,qty,price:q.price,at:Date.now(),quoteAt:q.at}]);button.disabled=false;$('trade-status').textContent=side==='buy'?`Disponível para simular: ${money(state.portfolio.cash)}.`:`Você possui ${integer.format(state.portfolio.positions[symbol]?.qty||0)} ações deste ativo.`;}
  catch(error){$('trade-status').textContent=error.message;}
}
async function submitTrade(event) {
  event.preventDefault();if(state.tradeBusy)return;state.tradeBusy=true;updateTrade();
  const symbol=$('trade-symbol').value,side=$('trade-side').value,qty=Number($('trade-qty').value);
  try {
    await withLedgerLock(()=>{readLedger();if(!state.storageOK)throw Error(state.storageError);const q=state.quotes.get(symbol),now=Date.now();if(!usable(q,now))throw Error('A cotação expirou. Consulte novamente antes de operar.');persistLedger([...state.orders,{symbol,side,qty,price:q.price,at:now,quoteAt:q.at}]);});
    showToast(`${side==='buy'?'Compra':'Venda'} simulada de ${integer.format(qty)} ${symbol} registrada.`);
  } catch(error){showToast(error.message);}
  finally{state.tradeBusy=false;renderPortfolio();}
}
function openPaper(symbol) {if(!validSymbol(symbol))return;for(const dialog of $$('dialog[open]'))dialog.close();$('trade-symbol').value=symbol;updateTrade();location.hash='portfolio';$('trade-qty').focus({preventScroll:true});}

function renderChartReadout(data) {
  $('chart-readout-date').textContent=data?.time?onlyDate.format(data.time):'Aguardando histórico';
  for(const [id,key] of [['chart-open','open'],['chart-high','high'],['chart-low','low'],['chart-close','close']]) $(id).textContent=number(data?.[key]);
  setChange('chart-readout-change',data?.change);
  $('chart-volume-value').textContent=finite(data?.volume)?short(data.volume):'—';
  $('chart-volume-value').title=finite(data?.volume)?integer.format(data.volume):'Volume indisponível';
  $('chart-average-value').textContent=number(data?.average20);
  $('chart-slow-value').textContent=number(data?.average50);
  $('chart-bb-value').textContent=finite(data?.bbUpper)?`${number(data.bbLower)} / ${number(data.bbMiddle)} / ${number(data.bbUpper)}`:'—';
  $('chart-rsi-value').textContent=number(data?.rsi14);
  $('chart-macd-value').textContent=finite(data?.macd)?`${number(data.macd)} / ${number(data.macdSignal)} / ${number(data.macdHistogram)}`:'—';
}
function clearChartPreset() {for(const button of $$('[data-period]'))button.setAttribute('aria-pressed','false');}
function renderChart({preserveView=false}={}) {
  const visibleRange=preserveView?mainChartController?.getVisibleRange?.():null;
  mainChartController?.dispose();mainChartController=null;
  const q=state.quotes.get(state.chartSymbol),asset=paperAsset(state.chartSymbol),logoHost=$('chart-logo');logoHost.replaceWith(Object.assign(logo(asset,'large'),{id:'chart-logo'}));
  $('chart-name').textContent=COMPANIES[state.chartSymbol];$('chart-price').textContent=q?number(q.price/100):'—';setChange('chart-change',q?.change);$('chart-symbol').value=state.chartSymbol;
  $('chart-time').textContent=q?`Cotação de ${fullDateTime.format(q.at)} · brapi · pode haver atraso${usable(q)?'':' · indisponível para simular'}`:'Cotação indisponível · consulte novamente nas fontes.';
  const series=(q?.history||[]).map(([t,p])=>[t,p/100]),ohlc=q?.ohlc||[],hasCandles=ohlc.length>1,hasVolume=ohlc.some(p=>finite(p.volume)&&p.volume>=0);
  const detail=state.chartExpanded;
  const mode=!detail?'area':state.chartMode==='candles'&&!hasCandles&&q?'area':state.chartMode;
  const movingAverage=detail&&state.movingAverage&&series.length>=20,slowAverage=detail&&state.slowAverage&&series.length>=50,volume=detail&&state.volume&&hasVolume;
  const bands=detail&&state.bands&&series.length>=20;
  const oscillator=detail&&state.oscillator==='rsi'&&series.length>=15?'rsi':detail&&state.oscillator==='macd'&&series.length>=34?'macd':'none';
  const studyCount=[movingAverage,slowAverage,volume,bands,oscillator!=='none'].filter(Boolean).length;
  $('chart-card').dataset.detail=String(detail);
  $('chart-caption').textContent=series.length?`${series.length} observações diárias`:'Histórico indisponível';
  function syncChartControls(status) {
    const ready=status==='ready';
    $('chart-candles').disabled=!ready||!hasCandles;
    $('chart-line').disabled=!ready||series.length<2;$('chart-area').disabled=!ready||series.length<2;
    $('toggle-average').disabled=!ready||series.length<20;$('toggle-slow-average').disabled=!ready||series.length<50;$('toggle-volume').disabled=!ready||!hasVolume;
    $('toggle-bands').disabled=!ready||series.length<20;$('toggle-rsi').disabled=!ready||series.length<15;$('toggle-macd').disabled=!ready||series.length<34;
    $('chart-study-count').textContent=ready&&studyCount?`${studyCount} ativo${studyCount===1?'':'s'}`:'';
    for(const button of $$('[data-period]'))button.disabled=!ready||series.length<2;
    for(const id of ['chart-zoom-in','chart-zoom-out','chart-fit','chart-latest'])$(id).disabled=!ready||series.length<2;
    for(const [id,active] of [['toggle-average',movingAverage],['toggle-slow-average',slowAverage],['toggle-volume',volume],['toggle-bands',bands],['toggle-rsi',oscillator==='rsi'],['toggle-macd',oscillator==='macd']])$(id).setAttribute('aria-pressed',String(ready&&active));
    $('chart-volume-readout').hidden=!ready||!volume;$('chart-average-readout').hidden=!ready||!movingAverage;$('chart-slow-readout').hidden=!ready||!slowAverage;
    $('chart-ohlc-values').hidden=!ready||!detail;$('chart-bb-readout').hidden=!ready||!bands;$('chart-rsi-readout').hidden=!ready||oscillator!=='rsi';$('chart-macd-readout').hidden=!ready||oscillator!=='macd';
  }
  try {
    mainChartController=renderFinancialChart($('main-chart'),{series,ohlc,mode,currency:'BRL',symbol:state.chartSymbol,period:state.chartPeriod,movingAverage,slowAverage,volume,bands,oscillator,detail,visibleRange,onReadout:renderChartReadout,onViewportChange:clearChartPreset,onStateChange:syncChartControls});
  } catch {
    const message=el('div','financial-chart-empty');message.setAttribute('role','status');message.append(el('strong','','Gráfico indisponível'),el('p','','Não foi possível iniciar o gráfico. Os preços e sua carteira continuam disponíveis nos demais painéis.'));
    $('main-chart').replaceChildren(message);$('main-chart').dataset.chartState='error';renderChartReadout(null);
  }
  syncChartControls($('main-chart').dataset.chartState);
  for(const button of $$('[data-period]'))button.setAttribute('aria-pressed',String(!preserveView&&button.dataset.period===state.chartPeriod));
  for(const candidate of ['area','candles','line']){$(`chart-${candidate}`).setAttribute('aria-pressed',String(candidate===mode));$(`chart-${candidate}`).classList.toggle('active',candidate===mode);}
  renderAveragePreview();
}
function openSymbol(symbol) {
  for(const dialog of $$('dialog[open]'))dialog.close();
  if(!validSymbol(symbol)){openAsset(symbol);return;}
  state.chartSymbol=symbol;renderChart();location.hash='mercado';
}
function renderAveragePreview() {
  $('average-symbol').textContent=state.chartSymbol;
  const series=(state.quotes.get(state.chartSymbol)?.history||[]).map(p=>p[1]/100),host=$('average-preview');host.replaceChildren();
  if(series.length<20){host.append(el('span','px-chart-empty','Histórico insuficiente para MM20'));return;}
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 360 130');svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${state.chartSymbol}: preços diários e média móvel de 20 observações.`);
  const min=Math.min(...series),max=Math.max(...series),span=Math.max(max-min,.01),x=i=>5+i*350/(series.length-1),y=v=>120-(v-min)*110/span;
  for(const line of [{values:series.map((v,i)=>[i,v]),color:'#089981'},{values:series.map((_,i)=>i<19?null:[i,series.slice(i-19,i+1).reduce((s,v)=>s+v,0)/20]).filter(Boolean),color:'#2962ff'}]){const path=document.createElementNS(ns,'polyline');path.setAttribute('points',line.values.map(([i,v])=>`${x(i)},${y(v)}`).join(' '));path.setAttribute('fill','none');path.setAttribute('stroke',line.color);path.setAttribute('stroke-width','1.8');svg.append(path);}host.append(svg);
}
function renderMarketLeaders() {
  const target=$('market-leaders');target.replaceChildren();const list=state.b3.length?state.b3.slice(0,6):SYMBOLS.map(paperAsset).filter(x=>x.price!==null);
  if(!list.length){empty(target,'A fonte ainda não respondeu','Atualize para consultar as ações.');return;}
  for(const item of list)target.append(quoteRow(item));
}
function renderHighlights() {
  const target=$('market-highlights');target.replaceChildren();const list=state.b3.filter(item=>item.price!==null);
  if(!list.length){empty(target,'Destaques indisponíveis','Aguardando dados da lista de ações.');return;}
  const by=(field,direction=1)=>[...list].filter(x=>finite(x[field])).sort((a,b)=>(b[field]-a[field])*direction)[0];
  const highlights=[{title:'Maior volume consultado',item:by('volume'),metric:i=>`${short(i.volume)} ações`,label:'Volume informado'},{title:'Maior valor de mercado',item:by('marketCap'),metric:i=>`R$ ${short(i.marketCap)}`,label:'Capitalização'},{title:'Maior alta consultada',item:by('change'),metric:i=>percentage(i.change),label:'Variação diária'}];
  for(const entry of highlights){if(!entry.item)continue;const item=entry.item,card=el('button','highlight-card'),top=el('div','highlight-top'),text=el('div');card.type='button';text.append(el('span','highlight-name',item.symbol),el('span','highlight-subtitle',entry.title));top.append(logo(item),text);const metrics=el('div','highlight-metrics');metrics.append(el('strong',entry.label==='Variação diária'?direction(item.change):'',entry.metric(item)),el('span','',entry.label));card.append(top,metrics);card.addEventListener('click',()=>openAsset(item.symbol));target.append(card);}
}
function renderStockTrends() {
  const target=$('stock-trends');clearChartChildren(target);
  for(const symbol of SYMBOLS){const item=paperAsset(symbol),q=state.quotes.get(symbol),card=trendCard(item,()=>openSymbol(symbol));target.append(card);miniChart(card.querySelector('.trend-spark'),(q?.history||[]).map(p=>p[1]/100),{label:`${symbol}, fechamentos diários`});}
}
function trendCard(item,callback) {
  const card=el('button','trend-card');card.type='button';const top=el('div','trend-heading'),text=el('span','trend-title');text.append(el('strong','',item.symbol),el('span','',item.name));top.append(logo(item),text);card.append(top,el('span','trend-price',number(item.price)),changeNode(item.change,'trend-change'),el('div','trend-spark'));card.addEventListener('click',callback);return card;
}
function renderRankings() {
  $('most-traded').replaceChildren();for(const item of state.b3.slice(0,6))$('most-traded').append(quoteRow(item,{subtext:`${short(item.volume)} ações` }));
  for(const [id,sign] of [['gainers',1],['losers',-1]]) {
    const target=$(id);target.replaceChildren();const list=state.b3.filter(item=>finite(item.change)&&item.change*sign>0).sort((a,b)=>(b.change-a.change)*sign).slice(0,6);
    if(!list.length)empty(target,'Sem resultados neste recorte','Aguarde a consulta ou atualize as fontes.');else for(const item of list)target.append(quoteRow(item,{rank:true}));
  }
  const result=state.sources.b3.data;$('ranking-universe').textContent=`Recorte: ${state.b3.length} ações${result?.totalCount?` de ${integer.format(result.totalCount)} registros disponíveis na fonte`:''}, selecionadas por volume. Rankings calculados apenas sobre este recorte.`;
}
const SECTORS={Finance:'Financeiro','Financial Services':'Serviços financeiros','Retail Trade':'Varejo','Energy Minerals':'Energia e petróleo','Non-Energy Minerals':'Mineração e metais','Utilities':'Utilidades públicas','Process Industries':'Indústria de transformação','Consumer Non-Durables':'Consumo não durável','Producer Manufacturing':'Indústria de bens','Electronic Technology':'Tecnologia eletrônica','Technology Services':'Tecnologia','Health Services':'Saúde','Health Technology':'Tecnologia em saúde','Transportation':'Transportes','Communications':'Comunicações','Consumer Services':'Serviços ao consumidor','Commercial Services':'Serviços comerciais','Distribution Services':'Distribuição','Consumer Durables':'Bens duráveis','Miscellaneous':'Outros','Industrial Services':'Serviços industriais'};
function sectorName(value) {return SECTORS[value]||value||'—';}
function populateSectors() {
  const select=$('sector-filter');select.replaceChildren(new Option('Todos os setores',''));
  for(const sector of [...new Set(state.b3.map(item=>item.sector).filter(Boolean))].sort((a,b)=>sectorName(a).localeCompare(sectorName(b),'pt-BR'))) select.append(new Option(sectorName(sector),sector));select.value=state.sector;
}
function filteredStocks() {
  const term=$('search').value.trim().toLocaleLowerCase('pt-BR');let list=state.b3.length?[...state.b3]:SYMBOLS.map(paperAsset);
  if(state.filter==='favorites')list=list.filter(item=>state.watchlist.has(item.symbol));if(state.filter==='paper')list=list.filter(item=>validSymbol(item.symbol));
  if(state.sector)list=list.filter(item=>item.sector===state.sector);if(term)list=list.filter(item=>`${item.symbol} ${item.name}`.toLocaleLowerCase('pt-BR').includes(term));
  list.sort((a,b)=>{const x=a[state.sortKey],y=b[state.sortKey];if(x===null||x===undefined)return 1;if(y===null||y===undefined)return -1;if(typeof x==='string')return x.localeCompare(y,'pt-BR')*state.sortDirection;return(x-y)*state.sortDirection;});return list;
}
function renderScreener() {
  const list=filteredStocks();lastFilteredStocks=list;const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));state.page=Math.min(state.page,pages-1);const target=$('assets');target.replaceChildren();
  for(const item of list.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE)) {
    const row=el('tr'),favorite=el('td','favorite-cell');favorite.append(starButton(item.symbol));const assetCell=el('td'),asset=el('button','table-asset'),label=el('span');asset.type='button';label.append(el('strong','',item.symbol),el('span','company-name',item.name));asset.append(logo(item),label);asset.addEventListener('click',()=>openAsset(item.symbol));assetCell.append(asset);row.append(favorite,assetCell);
    for(const [value,className] of [[number(item.price),'numeric'],[percentage(item.change),`numeric ${direction(item.change)}`],[short(item.volume),'numeric'],[item.marketCap===null?'—':`R$ ${short(item.marketCap)}`,'numeric'],[sectorName(item.sector),'sector-cell']])row.append(el('td',className,value));
    const controls=el('td');controls.append(action(validSymbol(item.symbol)?'Simular':'Detalhes',()=>validSymbol(item.symbol)?openPaper(item.symbol):openAsset(item.symbol),'table-action'));row.append(controls);target.append(row);
  }
  if(!list.length)emptyTable(target,8,'Nenhum ativo encontrado','Tente outro termo, setor ou filtro.');
  $('search-status').textContent=list.length?`${state.page*PAGE_SIZE+1}–${Math.min((state.page+1)*PAGE_SIZE,list.length)} de ${integer.format(list.length)} ações${state.b3.length?'':' · aguardando a fonte'}`:'Nenhum ativo corresponde aos filtros.';
  $('page-label').textContent=`${state.page+1} / ${pages}`;$('previous-page').disabled=state.page===0;$('next-page').disabled=state.page===pages-1;
  for(const button of $$('[data-sort]')){const cell=button.closest('th'),active=button.dataset.sort===state.sortKey;cell.removeAttribute('aria-sort');if(active)cell.setAttribute('aria-sort',state.sortDirection===1?'ascending':'descending');button.querySelector('.sort-indicator').textContent=active?(state.sortDirection===1?'↑':'↓'):'';}
  for(const button of $$('[data-stock-filter]')){const active=button.dataset.stockFilter===state.filter;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));}
}
function renderB3() {renderMarketLeaders();renderHighlights();renderStockTrends();renderRankings();populateSectors();renderScreener();renderWatchlist();renderGlobalSearch();}
function renderCrypto() {
  const btc=state.crypto.find(item=>item.id==='bitcoin'),eth=state.crypto.find(item=>item.id==='ethereum');$('btc-price').textContent=number(btc?.price);setChange('btc-change',btc?.change);miniChart($('btc-summary-chart'),btc?.sparkline||[],{label:'Bitcoin, preços em USD nos últimos 7 dias'});
  const total=state.crypto.reduce((sum,item)=>sum+(item.marketCap||0),0),shares=total>0?[(btc?.marketCap||0)/total*100,(eth?.marketCap||0)/total*100,Math.max(0,100-((btc?.marketCap||0)+(eth?.marketCap||0))/total*100)]:null;
  const labels=$('crypto-distribution-labels');labels.replaceChildren();const bar=$('crypto-distribution');bar.replaceChildren();
  ['Bitcoin','Ethereum','Outras'].forEach((label,index)=>{const node=el('span','',label);node.append(el('strong','',shares?`${number(shares[index])}%`:'—'));labels.append(node);if(shares){const segment=el('span');segment.style.width=`${shares[index]}%`;bar.append(segment);}});
  $('crypto-summary-list').replaceChildren();for(const item of [btc,eth].filter(Boolean))$('crypto-summary-list').append(quoteRow(item,{kind:'crypto'}));
  const trends=$('crypto-trends');clearChartChildren(trends);const unstable=state.crypto.filter(item=>!['tether','usd-coin','dai','ethena-usde'].includes(item.id)).slice(0,4);
  if(!unstable.length)empty(trends,'Criptomoedas indisponíveis','A fonte não retornou preços. Você pode tentar atualizar os dados.');
  for(const item of unstable){const card=trendCard(item,()=>openAsset(item.symbol,'crypto'));trends.append(card);miniChart(card.querySelector('.trend-spark'),item.sparkline,{label:`${item.name}, últimos 7 dias em USD`});}
  const rank=$('crypto-ranking');rank.replaceChildren();for(const item of [...state.crypto].sort((a,b)=>(b.marketCap||0)-(a.marketCap||0)))rank.append(quoteRow(item,{kind:'crypto',subtext:`US$ ${short(item.marketCap)}`}));
  const performance=$('crypto-performance');performance.replaceChildren();const max=Math.max(1,...state.crypto.map(item=>Math.abs(item.change||0)));
  for(const item of state.crypto){const row=el('div','performance-row'),track=el('div','performance-track');if(finite(item.change)){const span=el('span',`performance-bar ${item.change<0?'negative':''}`),width=Math.abs(item.change)/max*48;span.style.width=`${width}%`;span.style.left=`${item.change<0?50-width:50}%`;track.append(span);}row.append(el('strong','',item.symbol),track,changeNode(item.change,'performance-value'));performance.append(row);}
  const result=state.sources.crypto;$('crypto-status').textContent=result.status==='error'?`CoinGecko indisponível: ${result.error}`:`Fonte: CoinGecko · ${state.crypto.length} ativos${result.data?` · consulta em ${dateTime.format(result.data.fetchedAt)}`:''}. Preços em USD; minigráficos de 7 dias. Sem simulação de ordens em cripto.`;
  renderGlobalSearch();renderWatchlist();
}
function macroChange(item) {const values=item?.history||[];return values.length>=2&&values[0][1]!==0?(values.at(-1)[1]/values[0][1]-1)*100:null;}
function macroValue(item) {return !item?'—':item.id==='usd'?price(item.value):`${number(item.value)}%`;}
function renderMacro() {
  const dollar=state.macro.get('usd'),selic=state.macro.get('selic'),ipca=state.macro.get('ipca');$('usd-summary-price').textContent=number(dollar?.value);setChange('usd-summary-change',macroChange(dollar),' no período');
  miniChart($('usd-summary-chart'),dollar?.history.map(p=>p[1])||[],{label:'Dólar comercial venda em reais, histórico do Banco Central'});
  $('selic-summary-price').textContent=number(selic?.value);renderMacroChart($('selic-summary-chart'),{series:selic?.history||[],unit:'%',label:'Meta Selic, percentual anual'});
  $('ipca-summary-price').textContent=macroValue(ipca);$('ipca-summary-date').textContent=ipca?`Referência ${ipca.date}`:'Aguardando dados';renderMacroChart($('ipca-summary-chart'),{series:ipca?.history||[],unit:'%',label:'IPCA mensal, percentual',bar:true});
  const summary=$('macro-summary-list');summary.replaceChildren();
  for(const [id,name] of [['selic','Meta Selic'],['ipca','IPCA mensal'],['usd','Dólar · venda']]){const item=state.macro.get(id),row=el('div','quote-row'),identity=el('span','quote-identity'),values=el('span','quote-values');identity.append(el('span','quote-name',name),el('span','ticker-tag',id==='usd'?'SGS 1':id==='selic'?'SGS 432':'SGS 433'));values.append(el('span','quote-price',macroValue(item)),el('span','quiet',item?`${item.date} · ${id==='selic'?'% a.a.':id==='ipca'?'% no mês':'BRL'}`:'Indisponível'));row.append(identity,values);summary.append(row);}
  const cards=$('economy-cards');clearChartChildren(cards);
  for(const [id,name,unit] of [['selic','Meta Selic','Percentual ao ano'],['ipca','Inflação · IPCA','Variação percentual no mês'],['usd','Dólar comercial','Cotação de venda em reais']]) {
    const item=state.macro.get(id),card=el('article','economy-card'),heading=el('div','economy-card-header');heading.append(el('h3','',name),el('span','ticker-tag',`SGS ${item?.code||(id==='selic'?432:id==='ipca'?433:1)}`));
    const chart=el('div','economy-chart');card.append(heading,el('strong','economy-value',macroValue(item)),el('span','economy-unit',unit),chart,el('span','economy-reference',item?`Referência: ${item.date} · Banco Central`:'Fonte indisponível. Atualize para tentar novamente.'));cards.append(card);smallCharts.set(chart,renderMacroChart(chart,{series:item?.history||[],unit:id==='usd'?'BRL':'%',label:name,bar:id==='ipca'}));
  }
  const status=state.sources.macro;$('macro-status').textContent=status.status==='error'?`Banco Central indisponível: ${status.error}`:`Fonte: Banco Central do Brasil · SGS · ${state.macro.size} séries carregadas${status.data?` · consulta ${dateTime.format(status.data.fetchedAt)}`:''}. A data de referência pode diferir entre indicadores.`;
}
function renderGlobalSearch() {
  const term=$('global-search').value.trim().toLocaleLowerCase('pt-BR'),target=$('global-search-results');target.replaceChildren();
  const assets=[...(state.b3.length?state.b3:SYMBOLS.map(paperAsset)).map(item=>({...item,kind:'b3'})),...state.crypto.map(item=>({...item,kind:'crypto'}))];
  const found=assets.filter(item=>!term||`${item.symbol} ${item.name}`.toLocaleLowerCase('pt-BR').includes(term)),list=found.slice(0,20);
  $('global-search-count').textContent=term?`${found.length} resultado${found.length===1?'':'s'}${found.length>20?' · primeiros 20 exibidos':''}`:'Mais negociadas e ativos disponíveis';
  if(!list.length){empty(target,'Nenhum ativo encontrado','Busque por um código como PETR4 ou pelo nome da empresa.');return;}
  for(const item of list){const row=quoteRow(item,{kind:item.kind});row.addEventListener('click',()=>{$('search-dialog').close();});row.querySelector('.quote-identity').append(el('span','search-result-type',item.kind==='crypto'?'Criptomoeda · USD':'Ação · Brasil'));target.append(row);}
}
function openAsset(symbol,kind='b3') {
  const item=findAsset(symbol,kind);if(!item)return;
  if($('watchlist-dialog').open)$('watchlist-dialog').close();
  const heading=$('asset-dialog-heading');heading.replaceChildren();const title=el('div','asset-heading'),text=el('div');text.append(el('h2','',item.name||symbol),el('p','quiet',`${symbol} · ${kind==='crypto'?'Criptomoeda · USD':'B3 · BRL'}`));title.append(logo(item,'large'),text);heading.append(title);
  const target=$('asset-dialog-content');clearChartChildren(target);const main=el('div','asset-detail-price',price(item.price,kind==='crypto'?'USD':'BRL'));main.append(changeNode(item.change));target.append(main);
  if(kind==='crypto'){const chart=el('div','asset-detail-chart');target.append(chart);miniChart(chart,item.sparkline||[],{label:`${item.name} nos últimos 7 dias`});}
  const q=state.quotes.get(symbol),grid=el('div','asset-detail-grid');let fields;
  if(kind==='crypto')fields=[['Valor de mercado',`US$ ${short(item.marketCap)}`],['Volume 24h',`US$ ${short(item.volume)}`],['Variação 7 dias',percentage(item.change7d)],['Atualização da fonte',item.at?dateTime.format(item.at):'Não informada']];
  else fields=[['Valor de mercado',item.marketCap===null?'—':`R$ ${short(item.marketCap)}`],['Volume informado',short(item.volume)],['Setor',sectorName(item.sector)],['Horário da cotação',q?fullDateTime.format(q.at):'Não informado na lista']];
  for(const [label,value] of fields){const row=el('div');row.append(el('span','',label),el('strong','',value));grid.append(row);}target.append(grid);
  const controls=el('div','asset-detail-actions');controls.append(action(state.watchlist.has(symbol)?'Remover da minha lista':'Acompanhar ativo',()=>{toggleFavorite(symbol);openAsset(symbol,kind);}));
  if(validSymbol(symbol)&&kind==='b3'){controls.append(action('Analisar gráfico',()=>{$('asset-dialog').close();openSymbol(symbol);}));controls.append(action('Simular operação',()=>{$('asset-dialog').close();openPaper(symbol);},'button primary'));}
  target.append(controls,el('p','data-footnote',kind==='crypto'?'Dados do CoinGecko. O gráfico representa a sequência de preços fornecida para os últimos 7 dias. As amostras não trazem horário individual.':validSymbol(symbol)?'O gráfico usa fechamentos diários da brapi. A simulação depende de uma cotação com horário válido.':'Informações do rastreador brapi. O horário individual do preço não é informado. Este ativo ainda não está disponível no simulador.'));
  showDialog('asset-dialog');
}
function renderLearning() {
  const target=$('learning-cards');for(const article of ARTICLES){const card=el('button','editorial-card');card.type='button';const thumb=el('div','editorial-thumbnail');thumb.innerHTML=article.thumbnail;const footer=el('div','editorial-footer'),author=el('span','author'),mark=el('span','author-mark');mark.append(icon('px',''));author.append(mark,document.createTextNode('PxEconomy Lab'));footer.append(author,el('span','',`${article.readTime} de leitura`));card.append(thumb,el('div','card-category',article.category.toLocaleUpperCase('pt-BR')),el('h3','',article.title),el('p','',article.description),footer);card.addEventListener('click',()=>openArticle(article));target.append(card);}
}
function openArticle(article) {
  $('article-category').textContent=`${article.category} · ${article.readTime}`;const target=$('article-content');target.replaceChildren();target.append(el('h1','',article.title));const hero=el('div','article-hero');hero.innerHTML=article.thumbnail;target.append(hero);const body=el('div','article-body');for(const section of article.body){body.append(el('h3','',section.heading),el('p','',section.text));}const sources=el('div','article-sources');sources.append(el('h3','','Continue nas fontes'));for(const source of article.sourceLinks){const link=el('a','',source.label);link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';sources.append(link);}target.append(body,sources);showDialog('article-dialog');
}
function calculate() {
  const form=$('valuation-form'),out=$('valuation-result');if(!form.checkValidity())return;
  try {const result=calculateValuation({fcfe:Number($('fcfe').value),price:Number($('price').value),growth:Number($('growth').value),discount:Number($('discount').value)});out.replaceChildren(el('small','','Valor intrínseco estimado por ação'),el('strong','',brl.format(result.value)),el('p',direction(result.margin),`Margem de segurança: ${number(result.margin)}%`));const bar=el('div','margin-bar'),fill=el('span');fill.style.width=`${Math.max(0,Math.min(100,result.margin))}%`;bar.append(fill);out.append(bar,el('p','result-note','Estimativa calculada a partir das suas premissas. Ela não prevê o preço futuro da ação.'));}
  catch(error){out.replaceChildren(el('strong','','Revise as premissas'),el('p','',error.message));}
}
function calculateCompound() {
  if(!$('compound-form').checkValidity())return;
  const initial=Number($('compound-initial').value),monthly=Number($('compound-monthly').value),rate=Number($('compound-rate').value),years=Number($('compound-years').value),months=years*12;
  if(![initial,monthly,rate,years].every(finite)||initial<0||monthly<0||rate<=-100||!Number.isInteger(years)||years<1||years>60)return;
  const monthlyRate=Math.expm1(Math.log1p(rate/100)/12);let total=initial;for(let i=0;i<months;i++)total=total*(1+monthlyRate)+monthly;
  const invested=initial+monthly*months,target=$('compound-result');target.replaceChildren();if(!Number.isFinite(total)){target.textContent='Os valores excedem o limite deste cálculo.';return;}
  const details=el('div','compound-details'),deposit=el('span','','Capital aportado'),returns=el('span','','Juros hipotéticos');deposit.append(el('strong','',brl.format(invested)));returns.append(el('strong',direction(total-invested),brl.format(total-invested)));details.append(deposit,returns);target.append(el('span','',`Valor final hipotético em ${years} anos`),el('strong','',brl.format(total)),details);
}
function renderSources() {
  const sources=Object.values(state.sources),loading=sources.some(item=>item.status==='loading'),ok=sources.filter(item=>['ok','partial'].includes(item.status)).length;
  $('connection-label').textContent=loading?'Conectando fontes':`${ok} de ${sources.length} fontes disponíveis`;
  const newest=Math.max(0,...sources.map(s=>s.data?.fetchedAt||0));$('updated-label').textContent=loading?'Consultando dados públicos…':newest?`Última consulta · ${dateTime.format(newest)} BRT`:'Fontes indisponíveis · tente atualizar';
  $('data-transport').textContent=usesMarketGateway?'API PxEconomy · cache compartilhado':'Conexão direta · fontes públicas';
  $('data-transport-detail').textContent=usesMarketGateway?'As respostas passam pelo servidor. A data exibida continua sendo a da consulta original à fonte.':'O site consulta os fornecedores no próprio navegador. A API PxEconomy não está ativada.';
  const target=$('source-status-list');target.replaceChildren();
  for(const source of sources){const row=el('div','source-status-row'),heading=el('h3','',source.label),status=source.status==='loading'?'Consultando':source.status==='ok'?'Disponível':source.status==='partial'?'Parcial':'Indisponível';heading.append(el('span','',status));row.append(heading,el('p','',source.status==='error'?source.error:source.data?.message||'Solicitando dados à fonte pública.'));if(source.data){const transport=source.data.transport;const via=transport?.mode==='gateway'?(transport.cache==='hit'?' · resposta do cache do servidor':' · consulta ao fornecedor via servidor'):' · consulta direta';row.append(el('p','',`Consulta à fonte: ${fullDateTime.format(source.data.fetchedAt)} · ${source.data.items.length} registros${via}.`));}if(source.retryAt>Date.now())row.append(el('p','',`Nova tentativa após ${fullDateTime.format(source.retryAt)}.`));const link=el('a','','Sobre esta fonte');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);target.append(row);}
  const failed=sources.filter(item=>item.status==='error');$('market-status').textContent=loading?'Conectando as fontes de dados. Os painéis serão preenchidos à medida que as respostas chegarem.':failed.length?`${failed.map(s=>s.label).join('; ')} indisponível. Os campos sem resposta permanecem vazios. Veja os detalhes em “Fontes de dados”.`:'Fontes identificadas e consultas concluídas. Preços podem estar atrasados; a hora da consulta não é a hora da cotação.';
}
async function loadProvider(key,loader,onSuccess,onFailure) {
  const source=state.sources[key];source.status='loading';renderSources();
  try {const data=await loader();source.data=data;source.status=data.errors.length?'partial':'ok';source.error='';source.retryAt=0;onSuccess(data);}
  catch(error){source.status='error';source.data=null;source.error=error.message||'Falha de conexão.';source.retryAt=Number.isFinite(error.retryAt)?error.retryAt:0;onFailure?.();}
  finally{renderSources();}
}
async function refreshQuotes(force=true) {
  const button=$('refresh-quotes');button.disabled=true;
  await loadProvider('quotes',()=>fetchPaperQuotes({force}),data=>{state.quotes=new Map(data.items.map(q=>[q.symbol,q]));$('quote-status').textContent=`${data.items.length} cotações consultadas · ${fullDateTime.format(data.fetchedAt)}.${data.errors.length?' Parte dos ativos está indisponível.':''}`;},()=>{state.quotes.clear();$('quote-status').textContent='Cotações indisponíveis. Nenhuma operação poderá ser executada sem um preço validado.';});
  renderChart();renderStockTrends();renderPortfolio();renderMarketLeaders();renderScreener();setTimeout(()=>button.disabled=false,60000);
}
async function refreshMacro(force=true) {
  $('refresh-macro').disabled=true;await loadProvider('macro',()=>fetchMacroSeries({force}),data=>{state.macro=new Map(data.items.map(item=>[item.id,item]));renderMacro();},()=>{state.macro.clear();renderMacro();});setTimeout(()=>$('refresh-macro').disabled=false,60000);
}
async function refreshAll(force=false) {
  if(state.refreshBusy||force&&Date.now()-state.refreshAt<60000)return;state.refreshBusy=true;state.refreshAt=Date.now();$('refresh-all').disabled=true;
  await Promise.allSettled([
    refreshQuotes(force),
    loadProvider('b3',()=>fetchB3List({limit:b3ListLimit(usesMarketGateway),force}),data=>{state.b3=data.items;renderB3();},()=>{state.b3=[];renderB3();}),
    loadProvider('crypto',()=>fetchCrypto({force}),data=>{state.crypto=data.items;renderCrypto();},()=>{state.crypto=[];renderCrypto();}),
    refreshMacro(force)
  ]);
  state.refreshBusy=false;setTimeout(()=>$('refresh-all').disabled=false,Math.max(0,60000-(Date.now()-state.refreshAt)));
}
function download(filename,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type})),anchor=el('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function csvCell(value) {let str=String(value??'');if(typeof value==='string'&&/^[=+\-@\t\r]/.test(str))str=`'${str}`;return `"${str.replaceAll('"','""')}"`;}
function bindUI() {
  for(const trigger of $$('[data-open-search]'))trigger.addEventListener('click',()=>{showDialog('search-dialog');renderGlobalSearch();$('global-search').focus();});
  $('global-search').addEventListener('input',renderGlobalSearch);$('global-search').addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();$('global-search-results').querySelector('button')?.focus();}});
  $('global-search-results').addEventListener('keydown',event=>{if(!['ArrowDown','ArrowUp'].includes(event.key))return;const buttons=[...$('global-search-results').querySelectorAll('button')],index=buttons.indexOf(document.activeElement);event.preventDefault();if(index===0&&event.key==='ArrowUp')$('global-search').focus();else buttons[Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1)))]?.focus();});
  document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();showDialog('search-dialog');renderGlobalSearch();$('global-search').focus();}if(event.key==='Escape')closeMenus();});
  for(const button of $$('[data-close-dialog]'))button.addEventListener('click',()=>closeDialog(button));
  for(const dialog of $$('dialog'))dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();});
  for(const button of $$('[data-open-sources]'))button.addEventListener('click',()=>{renderSources();showDialog('sources-dialog');});
  for(const button of $$('[data-open-watchlist]'))button.addEventListener('click',()=>{renderWatchlist();showDialog('watchlist-dialog');closeMenus();});
  for(const trigger of $$('.nav-trigger'))trigger.addEventListener('click',()=>{const open=trigger.getAttribute('aria-expanded')==='true';closeMenus();if(!open){trigger.setAttribute('aria-expanded','true');$(trigger.getAttribute('aria-controls')).hidden=false;}});
  document.addEventListener('click',event=>{if(!event.target.closest('.nav-group')&&!event.target.closest('.mobile-menu')&&!event.target.closest('#mobile-menu-button'))closeMenus();});
  $('mobile-menu-button').addEventListener('click',()=>{const open=$('mobile-menu-button').getAttribute('aria-expanded')==='true';$('mobile-menu-button').setAttribute('aria-expanded',String(!open));$('mobile-menu').hidden=open;});
  for(const link of $$('.nav-menu a,.mobile-menu a'))link.addEventListener('click',closeMenus);
  $('refresh-all').addEventListener('click',()=>refreshAll(true));$('refresh-quotes').addEventListener('click',()=>refreshQuotes(true));$('refresh-macro').addEventListener('click',()=>refreshMacro(true));
  $('chart-symbol').addEventListener('change',()=>{state.chartSymbol=$('chart-symbol').value;renderChart();});
  for(const button of $$('[data-period]'))button.addEventListener('click',()=>{state.chartPeriod=button.dataset.period;renderChart();});
  for(const mode of ['area','candles','line'])$(`chart-${mode}`).addEventListener('click',()=>{state.chartMode=mode;renderChart({preserveView:true});});
  $('toggle-average').addEventListener('click',()=>{state.movingAverage=!state.movingAverage;renderChart({preserveView:true});});
  $('toggle-slow-average').addEventListener('click',()=>{state.slowAverage=!state.slowAverage;renderChart({preserveView:true});});
  $('toggle-volume').addEventListener('click',()=>{state.volume=!state.volume;renderChart({preserveView:true});});
  $('open-indicators').addEventListener('click',()=>showDialog('indicator-dialog'));
  $('toggle-bands').addEventListener('click',()=>{state.bands=!state.bands;renderChart({preserveView:true});});
  for(const mode of ['rsi','macd'])$(`toggle-${mode}`).addEventListener('click',()=>{state.oscillator=state.oscillator===mode?'none':mode;renderChart({preserveView:true});});
  $('indicator-dialog').addEventListener('close',()=>{$('open-indicators').focus({preventScroll:true});});
  for(const [id,method] of [['chart-zoom-in','zoomIn'],['chart-zoom-out','zoomOut'],['chart-fit','fitContent'],['chart-latest','scrollToLatest']])$(id).addEventListener('click',()=>{mainChartController?.[method]?.();clearChartPreset();});
  $('expand-chart').addEventListener('click',()=>{state.chartExpanded=true;$('chart-dialog-body').append($('chart-card'));showDialog('chart-dialog');renderChart({preserveView:true});});
  $('close-expanded-chart').addEventListener('click',()=>$('chart-dialog').close());$('chart-dialog').addEventListener('close',()=>{state.chartExpanded=false;$('chart-home').append($('chart-card'));renderChart({preserveView:true});$('expand-chart').focus({preventScroll:true});});
  $('open-averages').addEventListener('click',()=>{state.movingAverage=true;renderChart();location.hash='mercado';});
  $('search').addEventListener('input',()=>{state.page=0;renderScreener();});$('sector-filter').addEventListener('change',()=>{state.sector=$('sector-filter').value;state.page=0;renderScreener();});
  for(const button of $$('[data-stock-filter]'))button.addEventListener('click',()=>{state.filter=button.dataset.stockFilter;state.page=0;renderScreener();});
  for(const button of $$('[data-sort]'))button.addEventListener('click',()=>{const key=button.dataset.sort;if(state.sortKey===key)state.sortDirection*=-1;else{state.sortKey=key;state.sortDirection=key==='symbol'?1:-1;}state.page=0;renderScreener();});
  $('previous-page').addEventListener('click',()=>{if(state.page>0)state.page--;renderScreener();});$('next-page').addEventListener('click',()=>{state.page++;renderScreener();});
  $('export-screener').addEventListener('click',()=>{if(!state.b3.length){showToast('Consulte as ações antes de exportar.');return;}const header=['Ativo','Empresa','Preço BRL','Variação %','Volume','Valor de mercado BRL','Setor','Consulta BRT'],when=state.sources.b3.data?fullDateTime.format(state.sources.b3.data.fetchedAt):'';const rows=lastFilteredStocks.map(item=>[item.symbol,item.name,item.price,item.change,item.volume,item.marketCap,sectorName(item.sector),when]);download('pxeconomy-acoes.csv','\uFEFF'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8');showToast(`${rows.length} ativos exportados.`);});
  $('trade-form').addEventListener('submit',submitTrade);$('trade-symbol').addEventListener('change',updateTrade);$('trade-qty').addEventListener('input',updateTrade);
  for(const button of $$('[data-trade-side]'))button.addEventListener('click',()=>{$('trade-side').value=button.dataset.tradeSide;for(const item of $$('[data-trade-side]')){const active=item===button;item.classList.toggle('selected',active);item.setAttribute('aria-pressed',String(active));}updateTrade();});
  for(const [id,increment] of [['qty-minus',-1],['qty-plus',1]])$(id).addEventListener('click',()=>{$('trade-qty').value=Math.max(1,Math.min(1000000,(Number($('trade-qty').value)||1)+increment));updateTrade();});
  for(const tab of $$('[data-portfolio-tab]')){tab.addEventListener('click',()=>selectPortfolioTab(tab));tab.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const tabs=$$('[data-portfolio-tab]'),next=tabs[0]===tab?tabs[1]:tabs[0];selectPortfolioTab(next);next.focus();}});}
  $('export-portfolio').addEventListener('click',()=>{readLedger();if(!state.storageOK){showToast('A carteira local não pode ser lida.');return;}download('pxeconomy-carteira.json',JSON.stringify({version:1,app:'PxEconomy',currency:'BRL',exportedAt:new Date().toISOString(),orders:state.orders},null,2),'application/json');showToast('Cópia da carteira exportada.');});
  $('import-portfolio').addEventListener('click',()=>$('portfolio-file').click());$('portfolio-file').addEventListener('change',async()=>{const file=$('portfolio-file').files[0];$('portfolio-file').value='';if(!file)return;try{if(file.size>2000000)throw Error('O arquivo deve ter no máximo 2 MB.');const data=JSON.parse(await file.text()),orders=Array.isArray(data)?data:data?.version===1&&data.app==='PxEconomy'&&data.currency==='BRL'?data.orders:null;replay(orders);confirmAction('Importar esta carteira?',`O arquivo contém ${orders.length} operações. A importação substituirá a carteira salva neste navegador. Exporte a carteira atual se quiser guardá-la.`,async()=>{try{await withLedgerLock(()=>persistLedger(orders));renderPortfolio();showToast('Carteira importada.');}catch(error){showToast(`Falha ao importar: ${error.message}`);}},'Substituir carteira');}catch(error){showToast(`Arquivo inválido: ${error.message}`);}});
  $('reset-portfolio').addEventListener('click',()=>confirmAction('Recomeçar a simulação?','Isso apaga as operações deste navegador e restaura os R$ 100.000 virtuais. Exporte sua carteira antes se quiser preservar o histórico.',async()=>{try{await withLedgerLock(()=>persistLedger([]));renderPortfolio();showToast('Simulação reiniciada.');}catch{showToast('Não foi possível reiniciar a carteira.');}},'Reiniciar carteira'));
  $('confirm-action').addEventListener('click',async()=>{const callback=confirmCallback;confirmCallback=null;$('confirm-dialog').close();await callback?.();});$('confirm-dialog').addEventListener('close',()=>{confirmCallback=null;});
  window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY||event.key===null){readLedger();renderPortfolio();}if(event.key===WATCH_KEY||event.key===null){loadWatchlist();renderWatchlist();renderScreener();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){readLedger();renderPortfolio();}});setInterval(()=>{renderPortfolio();},60000);
  $('valuation-form').addEventListener('submit',event=>{event.preventDefault();calculate();});$('compound-form').addEventListener('submit',event=>{event.preventDefault();calculateCompound();});
  for(const button of $$('[data-open-calculator]'))button.addEventListener('click',()=>{closeMenus();if(button.dataset.openCalculator==='valuation'){location.hash='valuation';$('fcfe').focus({preventScroll:true});}else{calculateCompound();showDialog('compound-dialog');}});
}
function selectPortfolioTab(tab) {for(const item of $$('[data-portfolio-tab]')){const active=item===tab;item.setAttribute('aria-selected',String(active));item.tabIndex=active?0:-1;$(item.getAttribute('aria-controls')).hidden=!active;}}
function closeMenus() {for(const button of $$('.nav-trigger')){button.setAttribute('aria-expanded','false');$(button.getAttribute('aria-controls')).hidden=true;}$('mobile-menu-button').setAttribute('aria-expanded','false');$('mobile-menu').hidden=true;}

loadWatchlist();readLedger();bindUI();renderLearning();renderPortfolio();renderChart();renderB3();renderCrypto();renderMacro();calculate();initWidgets();refreshAll();
