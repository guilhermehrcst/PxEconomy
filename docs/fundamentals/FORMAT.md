# Fundamental Research 0.12

## Dados e importação

A página contém três recortes anuais transcritos de demonstrações públicas: Apple (10-K FY2026), Microsoft (Annual Report FY2026) e Petrobras (6-K FY2025, em USD). Os links dos documentos acompanham cada companhia. Os números não são cotações e não são atualizados automaticamente. A licença do código não altera os direitos sobre as fontes. O painel não contém recomendações, execução de ordens, acesso à Alpha Vantage ou chamadas de rede próprias.

Importe somente dados autorizados. A [CVM DFP](https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp) publica demonstrações em dados abertos sob ODbL; o [SEC EDGAR](https://www.sec.gov/search-filings) publica documentos e fatos financeiros. Não há parser de arquivos brutos destes fornecedores nesta versão. Converta os registros para o formato abaixo, mantendo moeda e classificação coerentes. A origem de um arquivo local não é autenticada. Limites: 200 KB, 1–10 exercícios anuais por companhia, até 8 novas companhias em memória durante a sessão. A página não persiste nem envia os arquivos.

Exemplo **fictício**, apenas para explicar o formato (não é uma companhia real):

```json
{
  "symbol": "B3:EXEMPLO3",
  "name": "Companhia fictícia",
  "currency": "BRL",
  "standard": "IFRS",
  "source": "Exemplo fictício de estrutura",
  "rows": [{
    "end": "2025-12-31",
    "revenue": 100,
    "gross": 50,
    "operating": 30,
    "net": 20,
    "ownersNet": 18,
    "cfo": 35,
    "capex": 10,
    "assets": 200,
    "liabilities": 100,
    "equity": 100,
    "ownersEquity": 90,
    "currentAssets": 60,
    "currentLiabilities": 30
  }]
}
```

Todos os montantes são números em milhões da moeda declarada. `end` é a data final do exercício anual. `revenue` é obrigatória; as demais contas podem ser `null` ou omitidas. `gross`: lucro bruto; `operating`: lucro operacional; `net`: lucro líquido consolidado; `ownersNet`: lucro atribuível aos acionistas da controladora; `cfo`: caixa líquido operacional; `capex`: magnitude positiva dos desembolsos de capital; `assets`, `liabilities`, `equity`: totais consolidados; `ownersEquity`: PL da controladora; `currentAssets`, `currentLiabilities`: totais circulantes. Não misture trimestre, TTM e exercício anual; não converta a unidade automaticamente. O importador verifica datas e duplicatas, números finitos, limites, moeda, totais circulantes e conciliação do balanço (tolerância de 2 milhões para arredondamento). IFRS e US GAAP não são idênticos. Não há validação independente da completude ou confiabilidade contábil.

## Metodologia

Margens = lucro ou caixa livre / receita; crescimento = receita / receita anterior - 1; ROE = lucro atribuível / média do patrimônio atribuível; ROA = lucro consolidado / média do ativo. Crescimento, ROE e ROA exigem datas finais entre 350 e 380 dias de distância. Caixa livre simplificado = FCO menos capex de caixa, sem ajuste de arrendamentos ou aquisições; definição de capex varia entre os emissores. Liquidez corrente = ativo circulante / passivo circulante. Passivo / ativo inclui todos os passivos, não apenas dívida financeira. Múltiplos de valuation são cenários manuais, não cotações: P/L e P/VP usam lucro e patrimônio atribuíveis à controladora; P/S usa receita consolidada. Denominadores ausentes ou não positivos não geram indicador. Não há ROIC, EV/EBITDA, estimativa de valor intrínseco ou dividend yield automatizados. Datas e moedas devem ser avaliadas antes de comparar empresas.
