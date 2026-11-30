/** Original educational copy and concept drawings; none are market observations. */
export const THUMBNAILS = Object.freeze({
  chart: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="Conceito de candle: corpo entre abertura e fechamento, pavios até máxima e mínima">
    <rect width="640" height="360" fill="#f7f8fa"/>
    <g font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif">
      <text x="32" y="34" fill="#606774" font-size="11" font-weight="600" letter-spacing="2">CONCEITO</text>
      <text x="606" y="34" text-anchor="end" fill="#131722" font-size="13" font-weight="600">O / H / L / C</text>
      <path d="M64 92H576M64 164H576M64 236H576M64 308H576" stroke="#e4e7ec" stroke-width="1"/>
      <path d="M180 76V282" stroke="#089981" stroke-width="3"/>
      <rect x="153" y="119" width="54" height="104" rx="2" fill="#089981"/>
      <path d="M306 106V294" stroke="#131722" stroke-width="3"/>
      <rect x="279" y="149" width="54" height="96" rx="2" fill="#f7f8fa" stroke="#131722" stroke-width="2"/>
      <circle cx="180" cy="76" r="4" fill="#089981"/>
      <path d="M187 76H419M212 170H419M187 282H419" stroke="#a9b2c0" stroke-width="1" stroke-dasharray="3 4"/>
      <text x="432" y="81" fill="#131722" font-size="14" font-weight="600">Pavio</text>
      <text x="432" y="101" fill="#606774" font-size="12">até a máxima</text>
      <text x="432" y="174" fill="#131722" font-size="14" font-weight="600">Corpo</text>
      <text x="432" y="194" fill="#606774" font-size="12">abertura e fechamento</text>
      <text x="432" y="286" fill="#131722" font-size="14" font-weight="600">Pavio</text>
      <text x="432" y="306" fill="#606774" font-size="12">até a mínima</text>
      <text x="180" y="333" text-anchor="middle" fill="#089981" font-size="12" font-weight="600">FECHOU ACIMA</text>
      <text x="306" y="333" text-anchor="middle" fill="#131722" font-size="12" font-weight="600">FECHOU ABAIXO</text>
    </g>
  </svg>`,
  valuation: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="Conceito de avaliação: fluxo de caixa dividido pela diferença entre desconto e crescimento; preço e valor são referências distintas">
    <rect width="640" height="360" fill="#f7f8fa"/>
    <g font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif">
      <text x="32" y="34" fill="#606774" font-size="11" font-weight="600" letter-spacing="2">CONCEITO</text>
      <text x="606" y="34" text-anchor="end" fill="#131722" font-size="13" font-weight="600">VALOR PRESENTE</text>
      <text x="102" y="145" fill="#131722" font-size="46" font-weight="650">V =</text>
      <text x="348" y="119" text-anchor="middle" fill="#2962ff" font-size="33" font-weight="600">FCFE × (1 + g)</text>
      <path d="M220 137H475" stroke="#131722" stroke-width="2"/>
      <text x="348" y="177" text-anchor="middle" fill="#131722" font-size="30" font-weight="600">k − g</text>
      <rect x="495" y="115" width="67" height="35" rx="6" fill="#e9efff"/>
      <text x="528" y="138" text-anchor="middle" fill="#2962ff" font-size="16" font-weight="600">k &gt; g</text>
      <path d="M79 268H560" stroke="#bac1cc" stroke-width="1.5"/>
      <path d="M79 262V274M560 262V274" stroke="#bac1cc"/>
      <path d="M211 259V277M429 259V277" stroke="#131722" stroke-width="2"/>
      <path d="M211 268H429" stroke="#089981" stroke-width="4"/>
      <circle cx="211" cy="268" r="6" fill="#131722"/>
      <circle cx="429" cy="268" r="6" fill="#2962ff"/>
      <text x="211" y="298" text-anchor="middle" fill="#131722" font-size="14" font-weight="600">Preço</text>
      <text x="429" y="298" text-anchor="middle" fill="#2962ff" font-size="14" font-weight="600">Valor estimado</text>
      <text x="320" y="246" text-anchor="middle" fill="#089981" font-size="12">DISTÂNCIA ENTRE HIPÓTESE E MERCADO</text>
    </g>
  </svg>`,
  risk: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="Diagrama conceitual de concentração: uma posição grande comparada a uma divisão entre exposições diferentes, sem percentuais recomendados">
    <rect width="640" height="360" fill="#f7f8fa"/>
    <g font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif">
      <text x="32" y="34" fill="#606774" font-size="11" font-weight="600" letter-spacing="2">CONCEITO</text>
      <text x="606" y="34" text-anchor="end" fill="#131722" font-size="13" font-weight="600">EXPOSIÇÃO AO RISCO</text>
      <rect x="48" y="94" width="242" height="174" rx="7" fill="#2962ff"/>
      <rect x="234" y="94" width="56" height="174" rx="7" fill="#e0e6f0"/>
      <path d="M234 94V268" stroke="#f7f8fa" stroke-width="6"/>
      <text x="141" y="177" text-anchor="middle" fill="white" font-size="32" font-weight="650">A</text>
      <text x="141" y="203" text-anchor="middle" fill="#e2eaff" font-size="12">UMA EXPOSIÇÃO</text>
      <rect x="348" y="94" width="244" height="174" rx="7" fill="#dce6ff"/>
      <rect x="348" y="94" width="116" height="174" rx="7" fill="#2962ff"/>
      <rect x="470" y="94" width="122" height="83" rx="6" fill="#089981"/>
      <rect x="470" y="183" width="58" height="85" rx="6" fill="#131722"/>
      <rect x="534" y="183" width="58" height="85" rx="6" fill="#b8c7e0"/>
      <path d="M467 94V268" stroke="#f7f8fa" stroke-width="6"/>
      <text x="406" y="190" text-anchor="middle" fill="white" font-size="24" font-weight="600">A</text>
      <text x="531" y="144" text-anchor="middle" fill="white" font-size="21" font-weight="600">B</text>
      <text x="499" y="234" text-anchor="middle" fill="white" font-size="21" font-weight="600">C</text>
      <text x="563" y="234" text-anchor="middle" fill="#131722" font-size="21" font-weight="600">D</text>
      <text x="169" y="303" text-anchor="middle" fill="#131722" font-size="14" font-weight="600">Concentração</text>
      <text x="470" y="303" text-anchor="middle" fill="#131722" font-size="14" font-weight="600">Exposições distintas</text>
      <text x="320" y="334" text-anchor="middle" fill="#606774" font-size="12">MAIS ATIVOS NÃO GARANTEM MENOR CORRELAÇÃO</text>
    </g>
  </svg>`,
});

export const ARTICLES = Object.freeze([
  {
    id: "ler-graficos",
    category: "Leitura de mercado",
    title: "O que um gráfico de preços realmente mostra",
    description: "Abertura, fechamento, máximas e mínimas: aprenda a ler o registro sem confundir movimento com previsão.",
    readTime: "3 min",
    thumbnail: THUMBNAILS.chart,
    body: [
      {
        heading: "Quatro números, um intervalo",
        text: "Um candle resume a abertura, a máxima, a mínima e o fechamento de um ativo em um intervalo. O corpo liga abertura e fechamento; os pavios alcançam os extremos. No candle diário, essas informações representam um pregão. A cor indica se o fechamento ficou acima ou abaixo da abertura, e não se o investimento foi bom ou ruim para quem o comprou em outro momento.",
      },
      {
        heading: "Uma linha oferece outro recorte",
        text: "Uma linha de fechamentos conecta somente o último preço de cada intervalo. Ela não revela todo o caminho percorrido durante o dia. Dois pregões podem terminar no mesmo preço após oscilações muito diferentes. Antes de comparar gráficos, confira ativo, moeda, período e escala. Uma falha na fonte também pode deixar uma lacuna; ausência de dado não significa que o preço ficou parado.",
      },
      {
        heading: "Preço e retorno não são a mesma medida",
        text: "Observe o horário da cotação e a política de ajustes da série. Dividendos, desdobramentos e outros eventos podem afetar comparações históricas. A série bruta disponibilizada pela B3, por exemplo, não ajusta os preços por proventos ou inflação. Uma variação calculada entre dois fechamentos não representa, por si só, o retorno total de uma carteira.",
      },
      {
        heading: "Descrever antes de prever",
        text: "O desenho registra o que aconteceu. Uma forma visual isolada não demonstra que o próximo movimento será igual a outro do passado. Para estudar uma estratégia, defina uma regra reproduzível, separe os períodos de desenvolvimento e avaliação e considere custos. No laboratório, comece observando como a leitura muda quando você troca o intervalo.",
      },
    ],
    sourceLinks: [
      { label: "B3 — componentes de um candle", url: "https://borainvestir.b3.com.br/glossario/candle/" },
      { label: "B3 — metodologia das cotações históricas", url: "https://www.b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/historico/mercado-a-vista/cotacoes-historicas/" },
    ],
  },
  {
    id: "preco-e-valor",
    category: "Análise fundamentalista",
    title: "Preço, valor e margem de segurança",
    description: "Uma estimativa de valor depende das premissas. Entenda o modelo de perpetuidade e teste sua sensibilidade.",
    readTime: "3 min",
    thumbnail: THUMBNAILS.valuation,
    body: [
      {
        heading: "O preço é observado; o valor é estimado",
        text: "O preço informa quanto o mercado negociou pelo ativo. Uma avaliação tenta estimar quanto valem seus fluxos de caixa futuros, sob determinadas hipóteses. Empresas com preços nominais diferentes não podem ser comparadas apenas pelo número na tela: quantidade de ações, capacidade de gerar caixa, dívida e risco também importam. Uma cotação pequena não torna uma empresa automaticamente barata.",
      },
      {
        heading: "A hipótese da calculadora",
        text: "O PxEconomy aplica uma perpetuidade de crescimento constante ao fluxo de caixa livre ao acionista por ação: V = FCFE₀ × (1 + g) ÷ (k − g). FCFE₀ é o fluxo atual, g é o crescimento anual esperado e k é o custo do capital próprio. Na fórmula, as taxas usam forma decimal; nos campos da calculadora, são informadas em porcentagem. É necessário que k seja maior que g.",
      },
      {
        heading: "Um exemplo inteiramente hipotético",
        text: "Com FCFE de R$ 3, crescimento de 3% e custo do capital de 12%, o modelo estima R$ 34,33 por ação. Se o preço considerado for R$ 30, a distância relativa ao valor estimado é 12,62%: margem = (1 − preço ÷ valor) × 100. Esse resultado descreve as premissas escolhidas; não mede uma proteção garantida contra perdas.",
      },
      {
        heading: "A sensibilidade importa mais que a precisão aparente",
        text: "Quando k se aproxima de g, pequenas mudanças produzem grandes diferenças no resultado. Crescimento perpétuo constante é uma simplificação forte, especialmente para negócios instáveis. Experimente cenários menos favoráveis e mais favoráveis. O modelo ajuda a organizar hipóteses; uma análise completa precisa examinar a qualidade dos dados e a sustentabilidade do caixa.",
      },
    ],
    sourceLinks: [
      { label: "B3 — preço, premissas e valuation", url: "https://borainvestir.b3.com.br/tipos-de-investimentos/renda-variavel/acoes/esta-acao-esta-barata-ou-vale-pouco-mesmo-entenda-o-que-e-valuation/" },
      { label: "CVM — TOP Análise de Investimentos, modelo de Gordon", url: "https://www.gov.br/investidor/pt-br/educacional/publicacoes-educacionais/livros-cvm/top-analise-de-investimentos/" },
    ],
  },
  {
    id: "tamanho-da-posicao",
    category: "Construção de carteira",
    title: "Risco começa pelo tamanho da posição",
    description: "O peso de cada ativo, suas relações com os demais e os custos mudam o resultado da carteira.",
    readTime: "3 min",
    thumbnail: THUMBNAILS.risk,
    body: [
      {
        heading: "Uma decisão aparece no conjunto",
        text: "O impacto de um movimento depende da parcela da carteira exposta ao ativo. Em um exemplo hipotético, uma posição de 20% que perde 30% reduz o patrimônio total em 6%, supondo que todo o restante permaneça estável e que não haja alavancagem. A conta é peso × variação. Os números ilustram a relação; não definem um tamanho de posição recomendado.",
      },
      {
        heading: "Conte exposições, além dos nomes",
        text: "Ter muitos códigos diferentes não basta para diversificar. Empresas do mesmo setor ou dependentes de fatores econômicos semelhantes podem se movimentar juntas. Correlação descreve essa relação nos dados observados, mas pode mudar. Distribuir posições entre fontes de risco distintas pode reduzir a dependência de um único resultado; não elimina perdas nem garante proteção em uma queda generalizada.",
      },
      {
        heading: "Os pesos também se movem",
        text: "Uma posição que valoriza mais que as outras passa a representar uma parcela maior da carteira, mesmo sem novas compras. Acompanhar pesos ajuda a perceber essa mudança de exposição. Prazo, necessidade de liquidez e tolerância a perdas também entram na análise. Uma divisão adequada depende do contexto de quem investe; o desenho conceitual deste artigo não é uma carteira sugerida.",
      },
      {
        heading: "O laboratório simplifica a execução",
        text: "A simulação usa o último preço disponível e não modela corretagem, spread, slippage, impostos, proventos ou eventos societários. Na prática, custos reduzem resultados e a execução pode ocorrer a um preço diferente do esperado. Use o histórico virtual para estudar decisões e concentração, lembrando que um saldo simulado não demonstra o desempenho que seria obtido com dinheiro real.",
      },
    ],
    sourceLinks: [
      { label: "SEC / Investor.gov — alocação e diversificação", url: "https://www.investor.gov/introduction-investing/getting-started/asset-allocation" },
      { label: "SEC / Investor.gov — efeito dos custos sobre a carteira", url: "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated" },
    ],
  },
]);
