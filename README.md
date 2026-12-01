# PxEconomy

Um laboratório de código aberto para explorar mercados, estudar investimentos e testar decisões com dinheiro fictício.

**[Abrir o PxEconomy](https://guilhermehrcst.github.io/PxEconomy/)**

## v0.17 — Platform Consolidation

O painel de mercados e os seis laboratórios passam a compartilhar uma navegação estática com sete destinos, seleção da página ativa, atalho de teclado para o conteúdo e um conjunto de tokens visuais comuns. As rotas e os motores financeiros permanecem independentes; os controles de tema já existentes continuam disponíveis. Corrigido o transbordamento do cabeçalho principal em telas estreitas. O gerador `node scripts/sync-platform.mjs` mantém o HTML sincronizado e o modo `--check` detecta divergências. Não há dependência de JavaScript para a navegação nem etapa adicional de build. Consulte [arquitetura e limites](docs/platform/README.md).

Validação local: 125/125 testes disponíveis (8 novos); inicialização e navegação das sete telas em quatro resoluções (28 combinações) no Chromium offline, com ES modules, armazenamento em memória e rede externa bloqueada; links estáticos presentes com JavaScript desativado. Sete arquivos de teste anteriores não foram recuperados localmente. HTTP real, WebKit, provedores externos e produção ainda precisam de verificação. Nenhum novo serviço, dependência ou recurso da Vercel.

## v0.16 — Economic Intelligence

O [painel macroeconômico](https://guilhermehrcst.github.io/PxEconomy/economy/) apresenta um recorte de 40 observações oficiais, arredondadas e identificadas por ano e país, consultadas em 01/12/2026 nas páginas do World Development Indicators. Oito economias; seis indicadores anuais consultáveis na API v2 (PIB nominal, crescimento real, PIB per capita, inflação, desemprego e dívida do governo central); três séries independentes do BCB (Meta Selic, IPCA mensal e PTAX venda). Comparações no mesmo ano, lacunas explícitas, importação JSON local e consulta voluntária sem chave, cache de sessão e intervalo mínimo de consulta. A dívida não integra o recorte inicial. Nenhuma alteração no ledger, Alpha Vantage ou infraestrutura. Consulte [fontes, metodologia e limites](docs/economy/README.md).

Validação: 16 novos testes e 86 regressões recuperadas localmente, 102/102 aprovados; Chromium offline em quatro resoluções com respostas controladas. A integração real WDI/SGS, CORS, WebKit, suíte completa e execução em produção ainda precisam de validação. Sem novas dependências.

## v0.15 — Risk Engine

O [laboratório de risco](https://guilhermehrcst.github.io/PxEconomy/risk/) calcula VaR e Expected Shortfall históricos, volatilidade, drawdown, Sharpe, Sortino, matriz de correlação de até oito ativos e testes de estresse ponderados. Monte Carlo por bootstrap empírico com semente reproduzível, 1.000 ou 5.000 trajetórias e horizontes de 1, 5, 21 ou 63 intervalos observados. Alinhamento por datas comuns, pesos não negativos e caixa residual sem rendimento. Amostras insuficientes não produzem estimativas históricas de cauda; valores negativos de perda representam ganhos. O cenário presume pesos constantes e não simula a evolução da carteira real. Demonstração fictícia explícita, CSV autorizado local ou consulta voluntária ao provedor histórico existente da B3. Nenhuma alteração na carteira, nenhuma integração com Alpha Vantage ou novo serviço. Consulte [metodologia e limitações](docs/risk/README.md).

Validação: 17 novos testes e 102 anteriores disponíveis localmente (119/119). Chromium offline em quatro resoluções, com falha e sucesso controlados do provedor; nenhum envio de arquivo ou substituição fictícia de dados reais. WebKit, suíte integral do repositório, entrega HTTP e dados do provedor real permanecem pendentes. Nenhuma nova dependência ou infraestrutura.

## v0.14 — Quantitative Lab

O [laboratório quantitativo](https://guilhermehrcst.github.io/PxEconomy/quant/) executa backtests de um ativo com médias móveis, momentum e RSI de Wilder, exposição integral ou caixa, custos proporcionais em pontos-base e benchmark buy-and-hold na mesma janela. Sinal de um fechamento só altera a posição no fechamento da observação seguinte; o retorno intermediário pertence à posição anterior. Curvas de índice base 100, drawdown, volatilidade anualizada, excesso de retorno, exposição e registro de execuções. O módulo começa em demonstração explicitamente fictícia, aceita CSV diário autorizado pelo importador existente e consulta o provedor histórico B3 somente por ação do usuário. Falhas não usam preços fictícios como substitutos. Não é uma estratégia validada fora da amostra, nem simulação de ordens executáveis ou previsão. Nenhum acesso ao ledger, arquivo enviado ao servidor ou uso da Alpha Vantage. Consulte [metodologia e limites](docs/quant/README.md).

Validação local: 16 testes novos e 86 anteriores disponíveis, 102/102; Chromium offline em quatro resoluções com respostas controladas do provedor. Os arquivos testados foram conferidos por hashes Git. A suíte integral do repositório, WebKit, entrega HTTP e provedor real permanecem pendentes de validação. Nenhuma dependência ou infraestrutura adicional.

## v0.13 — Portfolio Intelligence

O [painel de inteligência de carteira](https://guilhermehrcst.github.io/PxEconomy/portfolio/) lê o ledger virtual existente em modo somente leitura, reutilizando o motor contábil e a validação de preços. Calcula patrimônio marcado a mercado, retorno sobre o capital inicial, resultado realizado e não realizado, alocação com caixa, exposição setorial e concentração HHI sem caixa. A comparação histórica usa uma cesta fixa das posições atuais em datas comuns à referência; não reconstrói a rentabilidade real do histórico da conta. O cenário de rebalanceamento distribui valores monetários por metas percentuais, sem gerar ordens. Cotações ausentes ou expiradas bloqueiam os totais. As classificações setoriais são descritivas. Consulte [metodologia e limites](docs/portfolio/README.md).

Validação local: 15 testes novos e 71 anteriores disponíveis (86/86); Chromium em quatro resoluções, com cotações e armazenamento controlados, sem rede e sem escritas. O núcleo contábil original foi preservado. A entrega HTTP, a integração real com provedores e armazenamento, WebKit e a suíte integral não foram validados. Nenhuma dependência, infraestrutura ou alteração na Alpha Vantage.

## v0.12 — Fundamental Research

O [painel de fundamentos](https://guilhermehrcst.github.io/PxEconomy/fundamentals/) apresenta recortes anuais consolidados, transcritos dos documentos públicos de Apple (FY2024–2026), Microsoft (FY2024–2026) e Petrobras (FY2023–2025, em USD). Identifica moeda, norma contábil, data fiscal e documento de origem. Permite explorar demonstrações de resultados, balanços, fluxos de caixa, margens, ROE, ROA, liquidez corrente e passivo sobre ativo. Múltiplos P/L, P/VP e P/S são cenários manuais a partir de um valor de mercado hipotético, não cotações. Importação local de demonstrações anuais JSON normalizadas (até 10 exercícios e 8 empresas adicionais), sem transmissão ou persistência. Ausências de dados não viram zero. Veja [contrato e metodologia](docs/fundamentals/FORMAT.md). Os dados não são atualizados automaticamente, não alimentam ordens e não usam a Alpha Vantage. A CVM e a SEC são referências de documentos, não novos conectores automáticos.

Validação local: 14 testes novos e 57 anteriores do Research Lab/cobertura aprovados; Chromium offline em quatro resoluções, com seleção de períodos, indicadores, cenário, importação, rejeição de duplicatas e conteúdo tratado como texto. Suíte integral e entrega HTTP em produção ainda não verificadas. Nenhuma nova dependência ou infraestrutura.

## v0.11 — Advanced Charting

O [Research Lab](https://guilhermehrcst.github.io/PxEconomy/research/) acrescenta navegação pelo histórico, zoom com janela limitada, modo Foco e desenhos ancorados em fechamentos observados: níveis horizontais, linhas de tendência e retrações de Fibonacci. Cada ativo possui até 32 desenhos em memória, com desfazer e limpar, sem persistência ou envio ao provedor. Os desenhos são anotações escolhidas pelo usuário, não sinais de negociação. Veja [metodologia, controles e validação](docs/research/ADVANCED-CHARTING.md). O motor de importação CSV, as fontes anteriores e a carteira simulada permanecem independentes; não há nova API de dados nem ativação da Alpha Vantage.

## v0.10 — Market Data Engine

O [Research Lab](https://guilhermehrcst.github.io/PxEconomy/research/) aceita importação local de históricos diários CSV autorizados, incluindo ativos internacionais, com até 5.000 observações por arquivo e oito ativos por sessão. Moeda/unidade de cotação, bolsa:ticker, base de preços e fonte declarada são obrigatórias. O motor valida datas, preços, OHLCV, duplicatas e compatibilidade das comparações. Os arquivos ficam em memória no navegador, não são enviados, persistidos ou usados para ordens do simulador. Não é uma nova API de cotações nem autentica a procedência do conteúdo. Veja [formato](docs/research/csv-format.html), [contrato e validação](docs/research/DATA-ENGINE.md). A integração automática continua restrita às fontes e aos ativos já suportados; nenhum novo serviço ou chave de API.

## v0.9 — Cobertura de ações reais

A consulta direta ao rastreador brasileiro solicita até 1.000 registros de ações em uma única requisição, dentro do [limite documentado da brapi](https://brapi.dev/docs/acoes/list). A quantidade retornada depende da fonte; o backend opcional permanece limitado a 200 e desativado. O painel [Ações pelo mundo](https://guilhermehrcst.github.io/PxEconomy/#acoes-globais) configura 60 símbolos de bolsas reais: 16 brasileiros, 24 americanos, 10 europeus e 10 da Ásia-Pacífico, via [Market Overview do TradingView](https://www.tradingview.com/widget-docs/widgets/watchlists/market-overview/). Não armazena cotações, não converte moedas, não fornece histórico exportável ao Research Lab e não amplia a carteira de operações. Dados dos EUA, Europa e Ásia seguem a cobertura e os atrasos das bolsas; China e Xetra/SIX podem fornecer apenas fechamento. Nenhuma chave ou serviço de infraestrutura novo. A disponibilidade de cada símbolo no widget não foi confirmada por teste de rede.

## v0.8 Research Lab — análise de risco e comparação

O terminal experimental acrescenta o gráfico de drawdown, comparação com linha de base 100 e métricas sobre datas coincidentes: diferença de retorno, correlação de Pearson e beta relativo ao ativo de referência. Dados insuficientes não produzem estimativas. O cabeçalho retorna ao painel principal e se adapta a telas de 320 px. Veja [metodologia e limites](docs/research/README.md).

## v0.7 Research Lab — prévia experimental

[**Abrir o Research Lab**](https://guilhermehrcst.github.io/PxEconomy/research/)

Terminal independente de análise, com candles, área, linha, indicadores, comparação em base 100 e métricas de risco. O modo inicial usa séries DEMO fictícias claramente identificadas; a consulta real é opcional e reutiliza o adaptador da brapi. A carteira e a aplicação principal v0.6 não foram alteradas. Acesse pelo menu Ferramentas ou pelo endereço acima. Consulte [metodologia e limites da prévia](docs/research/README.md).

## v0.6 — Resumo visual e gráfico técnico

O resumo de mercado utiliza área com fundo branco, gradiente discreto, sem grade e sem ferramentas técnicas aparentes. A cor acompanha o retorno no intervalo inicial selecionado, não necessariamente a variação diária da cotação. O botão Gráfico completo abre um espaço separado de análise com candles, linha, área e indicadores. Volume em escala sobreposta independente; MM20, MM50, Bandas de Bollinger (20, 2 desvios padrão populacionais), RSI/IFR de Wilder (14, janela plana 50) e MACD (12,26,9, EMAs inicializadas por SMA). RSI e MACD compartilham um painel inferior alternável. Não há preenchimento de períodos de aquecimento; o sinal MACD exige 34 fechamentos. Histórico diário limitado ao disponível na fonte. Carteira, infraestrutura e credenciais inalteradas.

## v0.5.1 — Confiabilidade das fontes

O painel de fontes identifica consulta direta ou gateway, horário original e, quando aplicável, cache do servidor e prazo de nova tentativa. Respostas normalizadas do gateway são validadas por tipo de dado antes de chegar à interface; falhas removem os registros indisponíveis e não autorizam ordens. O cliente respeita `Retry-After` (até 24 horas). A carteira e os gráficos da v0.4 permanecem compatíveis.

## v0.5 — Backend opcional de dados

A camada de API está preparada para Cloudflare Workers Free, com cache compartilhado e credenciais no servidor. O Worker foi criado na Cloudflare, mas **o acesso público continua desativado** até a confirmação do plano e os testes de integração; o site permanece no modo direto. Veja [guia de ativação e limites](backend/README.md). Não há dependência da Vercel.

## v0.4 — Gráficos financeiros e simulação

A aplicação reúne dados públicos, gráficos financeiros interativos e uma carteira virtual de **R$ 100.000**. Funciona no navegador, com HTML, CSS e módulos JavaScript, sem etapa de build, servidor de aplicação ou credenciais de API.

- Visão geral do mercado, busca global, detalhes de ativos e lista de favoritos.
- Rastreador de ações brasileiras com pesquisa, filtros por setor, ordenação, paginação e exportação CSV.
- Gráfico principal em candles, área ou linha, com zoom, deslocamento, volume em painel separado e médias móveis de 20 e 50 observações, conforme os dados disponíveis.
- Painéis de criptomoedas, dólar, Selic e IPCA, com identificação das fontes e datas.
- Notícias, mercados globais e calendário econômico incorporados por widgets oficiais do TradingView.
- Compra e venda simuladas, custo médio, posições, resultado realizado e não realizado, histórico e cópia da carteira em JSON.
- Calculadoras educacionais de valor intrínseco e juros compostos, além de artigos e diagramas conceituais próprios.

O projeto não conecta contas de corretora, recebe depósitos ou executa ordens reais. A abrangência atual está descrita abaixo; pesquisa quantitativa e agentes de IA continuam como possibilidades futuras.

### O gráfico principal

O gráfico utiliza **TradingView Lightweight Charts™ 5.3.0**, incluído localmente como módulo standalone. A biblioteca desenha os dados fornecidos pela aplicação; ela não inclui uma fonte de cotações. Os minigráficos e painéis macroeconômicos continuam usando os componentes SVG próprios do projeto.

As visualizações de candles, área e linha compartilham os fechamentos fornecidos pela brapi. A legenda mostra data, preços OHLC e volume quando esses campos existem. O volume usa um painel próprio, sem preencher observações ausentes com valores artificiais. MM20 e MM50 são calculadas sobre o histórico disponível; uma média só começa quando existe a quantidade necessária de observações anteriores.

O usuário pode ampliar ou reduzir a escala, deslocar a janela e consultar pontos por teclado, além de usar os controles da interface. O histórico é **diário, limitado à consulta de até três meses da API**. Não há candles intradiários, carregamento infinito do passado ou assinatura de preços em tempo real. Ampliar o gráfico não cria observações além das recebidas.

Com o gráfico em foco, `←` e `→` percorrem as observações; `Home` e `End` levam à primeira e à última. `+` e `−` alteram o zoom, `0` ajusta todo o histórico disponível e `Escape` limpa o cursor selecionado. Os recortes de um e três meses ajustam a janela visível; o histórico recebido continua disponível para calcular corretamente o início das médias móveis.

A distribuição preserva as licenças, o NOTICE original e a atribuição pública da biblioteca. Consulte [Avisos de software de terceiros](docs/THIRD_PARTY_NOTICES.md) para origem, versão e arquivos de licença.

## Executar localmente

Na raiz do repositório:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Abra [http://127.0.0.1:8000](http://127.0.0.1:8000). Use um servidor HTTP em vez de abrir `index.html` por `file://`, pois a aplicação utiliza módulos ES. Nenhuma instalação de pacotes é necessária para executar o site; as fontes externas precisam de conexão com a internet.

### Testes

Com Node.js 20 ou superior:

```sh
npm test
```

Os testes usam `node:test`, sem instalação de dependências de terceiros. A suíte atual tem **30 testes**, cobrindo contabilidade, compatibilidade de registros, expiração de cotações, parsers de dados, unidades monetárias, cache, concorrência de consultas e preparação de séries para os gráficos.

### GitHub Pages

O site é publicado a partir de **`main` → `/docs`**:

**Settings → Pages → Deploy from a branch → main → /docs.**

Os caminhos dos arquivos são relativos, compatíveis com a publicação em `/PxEconomy/`.

## Fontes e cobertura

| Área | Fonte | Implementação atual |
| --- | --- | --- |
| Rastreador brasileiro | [brapi — lista de ações](https://brapi.dev/docs/acoes/list) | Solicita até 1.000 registros em modo direto (200 via gateway opcional) com `type=stock`, ordenados por volume. Exibe preço, variação, volume, valor de mercado, setor e logo quando disponíveis. Os rankings se limitam ao recorte consultado. |
| Simulador e gráfico principal | [brapi — cotações](https://brapi.dev/docs/acoes) | PETR4, VALE3, ITUB4 e MGLU3; preços em BRL e histórico diário solicitado para três meses. A resposta determina a quantidade de observações e a disponibilidade de OHLC. |
| Criptomoedas | [CoinGecko](https://www.coingecko.com/en/api) | Seis moedas retornadas por ordem de valor de mercado, incluindo stablecoins; preços em USD, variação em 24 horas e amostras de preços de sete dias. Não há operações em cripto no simulador. |
| Economia brasileira | [Banco Central — SGS](https://dadosabertos.bcb.gov.br/) | Meta Selic, série 432, em % ao ano; IPCA, série 433, em % no mês; dólar comercial de venda, série 1, em BRL. As consultas usam datas explícitas: 90 dias para Selic e dólar, 400 dias para IPCA mensal. |
| Notícias | [TradingView — Top Stories](https://www.tradingview.com/widget-docs/widgets/news/legacy-top-stories/) | Feed internacional em inglês, incorporado com os créditos do fornecedor. |
| Mercados globais | [TradingView — Market Overview](https://www.tradingview.com/widget-docs/widgets/watchlists/market-overview/) | Abas de índices representados por CFDs, pares de moedas e commodities. Os símbolos e as fontes ficam definidos em `widgets.js`. |
| Calendário econômico | [TradingView — Economic Calendar](https://www.tradingview.com/widget-docs/widgets/calendars/economic-calendar/) | Agenda incorporada, carregada separadamente dos dados próprios do simulador. |

### Como ler as datas

**Horário da consulta e horário da cotação são informações diferentes.** A lista ampla da brapi não informa o timestamp individual de cada preço. O horário exibido para essa lista registra quando a aplicação recebeu a resposta; ele não comprova que todos os preços foram formados naquele momento.

O simulador usa uma consulta separada, com validação do ativo, moeda, preço e horário da fonte. O Banco Central identifica a data de referência de cada indicador. As amostras dos minigráficos do CoinGecko não possuem timestamps individuais e são apresentadas como uma sequência de sete dias, sem atribuir horários inventados a cada ponto.

Nenhuma cotação ou série de mercado é fixada no código como substituta de uma resposta real. Os exemplos das calculadoras e as ilustrações educacionais são identificados como hipotéticos ou conceituais.

### Consultas, cache e falhas

As fontes próprias são consultadas ao abrir a página e pelos controles de atualização. Não há consulta periódica automática a essas APIs. O cache fica na memória da sessão: um minuto para cotações do simulador, cinco minutos para o rastreador e cripto, uma hora para indicadores macroeconômicos. Atualizações explícitas respeitam um intervalo mínimo de um minuto; chamadas simultâneas equivalentes compartilham a mesma requisição.

As consultas à brapi são serializadas. Cada requisição HTTP possui limite de 12 segundos. Falhas parciais são identificadas por fonte e não produzem preços substitutos; uma cotação sem validade não autoriza uma operação simulada.

Os três widgets do TradingView são carregados quando se aproximam da área visível ou quando o usuário solicita. Seus dados, atualização e disponibilidade são controlados pelo fornecedor, com créditos e links preservados. Preços, histórico, notícias e painéis externos podem ter atrasos, restrições ou interrupções.

## Regras da carteira virtual

O saldo inicial é de **R$ 100.000 fictícios**. O ledger guarda registros de compra e venda e reconstrói o saldo, o custo das posições e o resultado realizado a partir deles. Valores contábeis usam centavos inteiros; vendas parciais alocam o custo proporcionalmente, preservando os centavos remanescentes.

- Apenas quantidades inteiras, nos quatro ativos do simulador.
- Compras exigem saldo disponível; vendas exigem quantidade em carteira.
- Máximo de 2.000 registros e 1.000.000 de ações por posição, além dos limites numéricos do core.
- A cotação precisa ter sido recebida nos últimos 15 minutos e referir-se aos últimos sete dias, com tolerância de cinco minutos para diferença de relógio.
- A validade da cotação e a consistência do ledger são verificadas novamente ao enviar a operação.
- Se faltar uma cotação válida de uma posição, sua avaliação e o patrimônio consolidado ficam indisponíveis até a atualização.

A janela de sete dias permite experimentar com o último fechamento durante fins de semana e feriados. Ela não torna o preço atual nem garante liquidez. A execução é uma simulação ao último preço fornecido: corretagem, spread, slippage, impostos, proventos, eventos societários e horários de negociação não são modelados.

### Armazenamento e cópias

A carteira permanece no `localStorage` do navegador, sob a chave **`pxeconomy.paper.v1`**, preservada para compatibilidade com a versão anterior. Favoritos usam uma chave separada. Não há login ou sincronização entre dispositivos; limpar os dados do navegador pode remover a carteira.

**Exportar carteira** gera um arquivo JSON local. **Importar carteira** valida os registros e pede confirmação antes de substituir o histórico. O formato atual exige `version: 1`, `app: "PxEconomy"` e `currency: "BRL"`; arrays de registros do formato anterior também são aceitos. Arquivos acima de 2 MB são recusados. Reiniciar a simulação também exige confirmação.

As gravações usam Web Locks quando o navegador oferece essa API, e uma nova operação relê o histórico dentro do lock. Em navegadores sem Web Locks, não há garantia de exclusão entre abas: use apenas uma aba para operar. Os dados locais são editáveis pelo usuário e não constituem um registro inviolável.

A exportação CSV do rastreador neutraliza prefixos de fórmulas em campos textuais. A exportação JSON contém os preços registrados nas operações simuladas; não envia a carteira a um servidor do projeto.

## Organização do código

| Arquivo | Responsabilidade |
| --- | --- |
| [docs/index.html](docs/index.html) | Estrutura da página, formulários, diálogos e ícones SVG. |
| [docs/styles.css](docs/styles.css) | Tipografia, componentes e adaptação a diferentes larguras de tela. |
| [docs/app.js](docs/app.js) | Estado da interface, busca, filtros, favoritos, armazenamento e fluxos do simulador. |
| [docs/financial-chart.js](docs/financial-chart.js) | Integração do gráfico principal com Lightweight Charts, séries, painéis e controles de interação. |
| [docs/chart-data.js](docs/chart-data.js) | Preparação e validação das séries, volumes e médias móveis do gráfico principal. |
| [docs/charts.js](docs/charts.js) | Minigráficos e painéis macroeconômicos em SVG, com interação e limpeza de observadores. |
| [docs/market-data.js](docs/market-data.js) | Adaptadores de fontes, validação de respostas, cache, timeout e coordenação de requisições. |
| [docs/paper-core.js](docs/paper-core.js) | Contabilidade pura, validação de ordens e cotações e cálculo de valor intrínseco. |
| [docs/widgets.js](docs/widgets.js) | Configuração e carregamento dos três widgets oficiais do TradingView. |
| [docs/learning.js](docs/learning.js) | Artigos educacionais, referências e diagramas SVG próprios. |
| [docs/favicon.svg](docs/favicon.svg) | Identidade visual do projeto no navegador. |
| [docs/vendor/](docs/vendor/) | Módulo standalone fixado em uma versão e textos originais das licenças e avisos. |
| [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md) | Origem, atribuição e licenciamento da biblioteca e de seus componentes incorporados. |
| [tests/](tests/) | Testes automatizados do core, dos adaptadores e da preparação dos dados de gráficos. |

## Validação

A suíte da v0.4 foi executada com **30 testes aprovados**, incluindo nove casos para datas UTC, deduplicação, integridade de OHLC, volume ausente ou igual a zero, MM20/MM50, ausência de uso de dados futuros nas médias e preservação do histórico ao selecionar a janela de um mês. Essa suíte verifica a lógica de dados; não substitui a avaliação visual e de interação do gráfico no navegador.

Na revisão da v0.4 em Chrome, foram verificados candles, área e linha, MM20/MM50, painel de volume, controles de zoom, atalhos de teclado e expansão do gráfico. As larguras de 360, 390 e 820 px foram conferidas em uma prévia responsiva, além do desktop; o gráfico e seus controles se ajustaram sem rolagem horizontal da página. Um cenário de Canvas indisponível confirmou a mensagem de compatibilidade e a desativação dos controles do gráfico.

Na verificação funcional da v0.3 em Chrome, as quatro integrações próprias responderam: 200 ações no rastreador, quatro cotações para o simulador, seis criptomoedas e três séries macroeconômicas. Foram exercitadas compra, venda parcial e rejeição de venda acima da posição disponível. A v0.4 mantém os mesmos adaptadores e o mesmo formato de carteira; a migração concentra-se no gráfico principal.

Essa verificação registra o comportamento observado durante o desenvolvimento. Os números de registros e a disponibilidade futura dependem das fontes; não são uma garantia de serviço.

## Evolução da arquitetura

O frontend estático permite estudar e desenvolver o produto com uma infraestrutura pequena. Ampliar o projeto requer decisões próprias de cobertura e operação:

1. **Dados e licenças:** definir mercados, atrasos aceitáveis e direitos de uso antes de ampliar fornecedores; introduzir um backend para credenciais, normalização, cache compartilhado e controle de limites.
2. **Contas e continuidade:** adicionar autenticação e persistência no servidor se houver necessidade de sincronizar carteiras entre dispositivos, com isolamento dos dados de cada usuário.
3. **Atualização contínua:** implementar streaming ou atualização agendada conforme os contratos das fontes, com reconexão, identificação de dados antigos e observabilidade.
4. **Simulação mais completa:** tratar custos, liquidez, proventos, desdobramentos e outros eventos; versionar as regras e preservar a reprodução dos resultados.
5. **Pesquisa e qualidade:** ampliar testes de integração e interface, documentar hipóteses e avaliar estratégias fora da amostra antes de apresentar conclusões sobre desempenho.

Esses itens são caminhos de desenvolvimento, não funcionalidades já disponíveis. O PxEconomy mantém marca e código próprios; não oferece a mesma cobertura ou infraestrutura de uma plataforma global de investimentos.

## Licença

O código do projeto está sob a **Apache License 2.0**. Consulte [LICENSE](LICENSE).

TradingView Lightweight Charts é distribuído sob Apache-2.0, com atribuição preservada; fancy-canvas usa MIT e os trechos declarados de tslib usam 0BSD. Os textos originais e suas versões estão em [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).

A licença não concede direitos sobre dados de mercado, logos de empresas, notícias ou conteúdo de terceiros. Esses materiais seguem os termos e atribuições de seus respectivos fornecedores. O PxEconomy é um projeto independente, sem afiliação com brapi, CoinGecko, Banco Central ou TradingView.
