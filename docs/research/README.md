# Research Lab 0.11 — prévia experimental

Página independente da aplicação principal. Não modifica carteira, credenciais, backend ou ledger. O gráfico usa Canvas nativo e não substitui a biblioteca existente. Sem dependências externas novas, sem build e sem Vercel.

## Uso

Sirva `docs/` por HTTP local e acesse `/research/`. O modo inicial contém somente séries sintéticas DEMO A–D. "Carregar dados reais" usa o adaptador existente `../market-data.js` para buscar o histórico diário dos quatro ativos de teste da brapi; os dados podem estar atrasados ou indisponíveis. Se o provedor falhar, não há substituição por preços fictícios. Voltar à demonstração é uma ação explícita. A comparação não é recomendação de investimento.

## Metodologia

Retorno: variação de fechamentos. Drawdown máximo: menor variação em relação ao pico observado no intervalo. Volatilidade: desvio-padrão amostral dos log-retornos multiplicado por raiz de 252 (convenção anualizada de observações diárias). Não preencher lacunas. Comparação em base 100: datas coincidentes, base na primeira data comum. Os cartões referem-se ao ativo selecionado. RSI de Wilder (14), média móvel de 20 observações. Preço não equivale a retorno total com dividendos.

## Evidência anterior à integração da v0.7

Node 22.16.0: 14/14 testes novos aprovados (`node --test tests/research.test.mjs`). Chromium: gráfico, indicadores, teclado, tema, zoom, comparação, falha do provedor e fixture de dados verificados em ambiente offline; quatro resoluções. A integração com a rede real, o WebKit e a suíte completa do repositório ainda não foram validados localmente. O laboratório permanece experimental; indisponibilidade do provedor não é aprovação de dados. Não há ordens reais, armazenamento de credenciais nem mudança no gateway.

## v0.8 — análise de risco e comparação

O modo Drawdown apresenta a queda percentual de cada fechamento em relação ao maior fechamento observado desde o início da janela selecionada, com recuperação para zero em novos máximos. Não estima perdas futuras. A comparação exige ao menos duas datas comuns e não interpola preços ausentes. O painel mostra retornos nos mesmos extremos temporais, diferença em pontos percentuais, quantidade de datas utilizadas, correlação de Pearson e beta relativo (covariância dos retornos simples pareados dividida pela variância dos retornos da referência). Correlação e beta exigem ao menos três intervalos pareados e variâncias apropriadas; intervalos entre datas coincidentes podem ter durações diferentes. Não é beta contra o mercado, recomendação, previsão nem teste de significância. Amostras curtas são instáveis. O botão Painel retorna à aplicação principal.

Validação local da v0.8: Node 22.16.0, 26/26 testes do Research Lab (`node --test tests/research*.test.mjs`, 14 anteriores + 12 novos); Chromium com bundle offline, mesmas fontes locais, provedor substituído apenas para testar falha e respostas controladas. Quatro resoluções (1440, 820, 390 e 320 px), gráfico, teclado, indicadores, zoom, temas, navegação, comparação e drawdown. A consulta ao provedor real, o WebKit, a carga HTTP real e a suíte inteira do projeto não foram verificadas localmente. Nenhuma alteração no ledger ou nas integrações.

## Cobertura internacional (v0.9 do painel principal)

O painel principal oferece uma lista ampliada da B3 e um widget oficial de ações brasileiras e estrangeiras. As cotações incorporadas não são transferidas para os cálculos deste laboratório, nem são usadas para ordens da carteira. O acesso automatizado ao histórico do Research Lab continua restrito aos quatro ativos de teste da brapi quando disponíveis. A v0.10 acrescenta uma sessão isolada de históricos CSV autorizados, importados pelo usuário e processados localmente. Consulte [o contrato de dados e a validação](DATA-ENGINE.md) e [o formato de importação](csv-format.html).

## v0.11 — Advanced Charting

Veja [os controles, metodologia e limites das anotações](ADVANCED-CHARTING.md). O histórico pode ser navegado sem alterar a série original; métricas acompanham a janela visível. As marcações são locais à sessão e ao ativo. O modo Foco amplia o gráfico. A fonte e a validade dos dados continuam independentes das ferramentas de desenho.
