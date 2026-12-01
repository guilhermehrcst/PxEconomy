// Exchange-qualified symbol metadata only. The embedded provider supplies prices.
// Keep the optional gateway's existing 200-item contract unchanged.
export function b3ListLimit(gatewayEnabled) {
  return gatewayEnabled ? 200 : 1000;
}

const tabs = [
  ['Brasil', [
    ['BMFBOVESPA:PETR4','Petrobras'], ['BMFBOVESPA:VALE3','Vale'],
    ['BMFBOVESPA:ITUB4','Itaú Unibanco'], ['BMFBOVESPA:WEGE3','WEG'],
    ['BMFBOVESPA:BBAS3','Banco do Brasil'], ['BMFBOVESPA:BBDC4','Bradesco'],
    ['BMFBOVESPA:ABEV3','Ambev'], ['BMFBOVESPA:ITSA4','Itaúsa'],
    ['BMFBOVESPA:B3SA3','B3'], ['BMFBOVESPA:PRIO3','PRIO'],
    ['BMFBOVESPA:SUZB3','Suzano'], ['BMFBOVESPA:RENT3','Localiza'],
    ['BMFBOVESPA:RADL3','RD Saúde'], ['BMFBOVESPA:VIVT3','Telefônica Brasil'],
    ['BMFBOVESPA:TIMS3','TIM'], ['BMFBOVESPA:SBSP3','Sabesp']
  ]],
  ['EUA · Tecnologia', [
    ['NASDAQ:AAPL','Apple'], ['NASDAQ:MSFT','Microsoft'],
    ['NASDAQ:NVDA','Nvidia'], ['NASDAQ:GOOGL','Alphabet'],
    ['NASDAQ:AMZN','Amazon'], ['NASDAQ:META','Meta'],
    ['NASDAQ:TSLA','Tesla'], ['NASDAQ:AVGO','Broadcom'],
    ['NASDAQ:AMD','AMD'], ['NASDAQ:NFLX','Netflix'],
    ['NASDAQ:INTC','Intel'], ['NASDAQ:QCOM','Qualcomm']
  ]],
  ['EUA · Outros setores', [
    ['NYSE:JPM','JPMorgan Chase'], ['NYSE:V','Visa'],
    ['NYSE:MA','Mastercard'], ['NYSE:PG','Procter & Gamble'],
    ['NYSE:KO','Coca-Cola'], ['NYSE:XOM','Exxon Mobil'],
    ['NYSE:CVX','Chevron'], ['NYSE:CAT','Caterpillar'],
    ['NYSE:DIS','Disney'], ['NYSE:JNJ','Johnson & Johnson'],
    ['NYSE:MCD','McDonald’s'], ['NYSE:HD','Home Depot']
  ]],
  ['Europa', [
    ['XETR:SAP','SAP'], ['XETR:SIE','Siemens'],
    ['XETR:ALV','Allianz'], ['XETR:DTE','Deutsche Telekom'],
    ['XETR:BMW','BMW'], ['XETR:MBG','Mercedes-Benz'],
    ['XETR:ADS','Adidas'], ['SIX:NESN','Nestlé'],
    ['SIX:NOVN','Novartis'], ['SIX:ROG','Roche']
  ]],
  ['Ásia-Pacífico', [
    ['ASX:BHP','BHP'], ['ASX:CBA','Commonwealth Bank'],
    ['ASX:CSL','CSL'], ['ASX:WES','Wesfarmers'],
    ['ASX:RIO','Rio Tinto'], ['SSE:600519','Kweichow Moutai'],
    ['SSE:601318','Ping An'], ['SSE:600036','China Merchants Bank'],
    ['SZSE:002594','BYD'], ['SZSE:300750','CATL']
  ]]
];

export function stockWidgetConfig() {
  return {
    script: 'https://s3.tradingview.com/external-embedding/embed-widget-market-overview.js',
    title: 'Ações brasileiras e internacionais — TradingView',
    sourceURL: 'https://www.tradingview.com/markets/',
    docsURL: 'https://www.tradingview.com/widget-docs/widgets/watchlists/market-overview/',
    credit: 'Ações brasileiras e internacionais',
    notice: 'Cotações e gráficos fornecidos pelo TradingView. Disponibilidade e atraso dependem da bolsa; valores na moeda de negociação, sem conversão automática para BRL. Não alimentam o simulador ou o Research Lab.',
    settings: {
      locale: 'br', dateRange: '1M', showChart: true, showSymbolLogo: true,
      showFloatingTooltip: true,
      tabs: tabs.map(([title, entries]) => ({title, symbols: entries.map(([s,d]) => ({s,d}))}))
    }
  };
}
