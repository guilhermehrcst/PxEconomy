# Economic Intelligence 0.16

Painel macroeconômico educacional e independente. Não altera a carteira, o motor de negociação, os outros laboratórios ou as configurações de provedores anteriores. Não usa Alpha Vantage, Vercel, serviços pagos, chaves ou backend próprio.

## Fontes e interpretação

O recorte local inicial contém 40 observações de oito economias, transcritas dos resumos WDI por país consultados em 01/12/2026. PIB nominal em trilhões de USD foi convertido para USD, mantendo a precisão arredondada do original. PIB per capita, crescimento real, inflação e desemprego mantêm o período de referência mostrado na fonte. A inflação dos Estados Unidos no recorte é de 2024; não aparece como inflação de 2025. Não há dados de dívida no recorte local: é necessária uma consulta ou importação válida.

- [World Development Indicators](https://data.worldbank.org/), [documentação da API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581-api-basic-call-structures), [termos dos conjuntos de dados](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets). Dados CC BY 4.0 conforme as páginas dos indicadores; fontes originais nas fichas. Rótulos traduzidos e visualizações próprias.
- [Brasil](https://data.worldbank.org/country/brazil), [Estados Unidos](https://data.worldbank.org/country/united-states), [China](https://data.worldbank.org/country/china), [Alemanha](https://data.worldbank.org/country/germany), [Japão](https://data.worldbank.org/country/japan), [Índia](https://data.worldbank.org/country/india), [Reino Unido](https://data.worldbank.org/country/united-kingdom) e [México](https://data.worldbank.org/country/mexico).
- [BCB — SGS](https://dadosabertos.bcb.gov.br/), séries 432 (meta Selic, % a.a.), 433 (IPCA mensal, % no mês, IBGE) e 1 (PTAX venda, BRL/USD), com consultas independentes em janela de dois anos. Dados do SGS identificados com a licença ODbL. Não comparar diretamente inflação mensal com anual ou taxa de juros. Datas de referência não são datas de divulgação.

A API WDI v2 consulta os oito códigos ISO3 fixos e um indicador por vez, de 2000 ao último ano civil completo, fonte 2. A resposta deve ser uma única página completa; observações nulas permanecem nulas. Dívida do governo central não é equivalente a dívida do governo geral; desemprego modelado pela OIT não necessariamente coincide com pesquisas nacionais. Não há previsão, ajuste para diferenças metodológicas, conversão cambial implícita ou preenchimento de lacunas. Revisões, estimativas e diferenças de cobertura continuam possíveis.

## Operação e segurança

Nenhuma consulta automática ao abrir a página. GET sem credenciais, apenas domínios oficiais permitidos, timeout de 12 s, limite de 2 MB, rejeição de redirecionamentos. Cache em memória de 5 minutos e intervalo mínimo de 15 s entre novas consultas por fonte nesta sessão (não é limite global de provedor). Importação de JSON WDI local, com validação estrutural dos mesmos campos; não comprova autenticidade ou origem do arquivo. Nenhum upload ou persistência local. Falhas WDI mantêm os dados anteriores com a origem e o período visíveis; falhas BCB limpam o resultado. Sem proxies alternativos ou preenchimento com dados de demonstração.

## Evidências de validação

Node 22: 16 testes novos de normalização, validação, integridade, consulta e recorte. 86 testes anteriores de chart-tools, data-engine, fundamentals, risk, quant e research executados junto com a nova suíte, 102/102 aprovados; suíte completa upstream não executada. Chromium offline com respostas controladas em 1440, 820, 390 e 320 px, sem transbordamento horizontal: recorte inicial, comparação por ano e lacunas, importação, cache, sucesso/falha de WDI e SGS. Os testes de rede real e CORS não foram possíveis neste ambiente (resolução DNS indisponível); WebKit e entrega HTTP em produção ainda não verificados. A prévia HTML offline desativa consultas e usa o recorte real, sem inventar séries. FRED, OCDE direta, curvas de juros e expansão de indicadores fiscais ficam fora deste incremento.
