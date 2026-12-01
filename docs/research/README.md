# Research Lab 0.7 — prévia experimental

Página independente da aplicação principal. Não modifica carteira, credenciais, backend ou ledger. O gráfico usa Canvas nativo e não substitui a biblioteca existente. Sem dependências externas novas, sem build e sem Vercel.

## Uso

Sirva `docs/` por HTTP local e acesse `/research/`. O modo inicial contém somente séries sintéticas DEMO A–D. "Carregar dados reais" usa o adaptador existente `../market-data.js` para buscar o histórico diário dos quatro ativos de teste da brapi; os dados podem estar atrasados ou indisponíveis. Se o provedor falhar, não há substituição por preços fictícios. Voltar à demonstração é uma ação explícita. A comparação não é recomendação de investimento.

## Metodologia

Retorno: variação de fechamentos. Drawdown máximo: menor variação em relação ao pico observado no intervalo. Volatilidade: desvio-padrão amostral dos log-retornos multiplicado por raiz de 252 (convenção anualizada de observações diárias). Não preencher lacunas. Comparação em base 100: datas coincidentes, base na primeira data comum. Os cartões referem-se ao ativo selecionado. RSI de Wilder (14), média móvel de 20 observações. Preço não equivale a retorno total com dividendos.

## Evidência anterior à integração

Node 22.16.0: 14/14 testes novos aprovados (`node --test tests/research.test.mjs`). Chromium: gráfico, indicadores, teclado, tema, zoom, comparação, falha do provedor e fixture de dados verificados em ambiente offline; quatro resoluções. A integração com a rede real, o WebKit e a suíte completa do repositório ainda não foram validados localmente. O laboratório permanece experimental; indisponibilidade do provedor não é aprovação de dados. Não há ordens reais, armazenamento de credenciais nem mudança no gateway.
