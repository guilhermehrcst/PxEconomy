# Backend de dados (v0.5.1 — ativação opcional)

A camada de dados pode ser executada em **Cloudflare Workers Free + Durable Objects SQLite**, independentemente do GitHub Pages. Não exige Vercel, Supabase, banco pago ou workflow do GitHub Actions. O Worker `pxeconomy-market-api` já foi criado; a rota pública está desativada enquanto se confirma o plano. Não foi contratada assinatura. O frontend mantém a integração direta existente enquanto `docs/api-config.js` estiver vazio.

## Arquitetura

Navegador (GitHub Pages) → Worker → Durable Object único `global-v1` → provedores. O objeto conserva o cache e os contadores diários de consultas na sua própria persistência. Requisições equivalentes compartilham a mesma atualização; consultas à brapi são serializadas. As quatro rotas aceitam somente GET e não recebem URLs, tickers, parâmetros arbitrários ou credenciais do navegador.

| Rota | Cache de sucesso | Máximo diário de atualizações upstream |
|---|---|---|
| `/v1/b3-list` | 2 horas | 12 |
| `/v1/paper-quotes` | 5 minutos | 300 (sandbox anônimo) |
| `/v1/crypto` | 15 minutos | 100 |
| `/v1/macro` | 1 hora | 24 grupos (até 72 chamadas SGS) |

Os limites são reservas por atualização (contam inclusive falhas), reiniciados à meia-noite UTC e persistentes entre reinícios do objeto. O cache de falhas evita insistência na fonte. Resultados parciais são explícitos e renováveis após 60 segundos. A API não inventa preços nem renova timestamps de cotações em cache. Os limites restringem consumo dos fornecedores, não são uma autenticação nem impedem que terceiros consumam a franquia de requisições do Worker público. CORS limita navegadores às origens configuradas e não impede acesso por clientes não-browser. Não há garantia de disponibilidade.

## Ativar sem Vercel

1. Crie/acesse uma conta Cloudflare e confirme que a conta permanece em **Workers Free** (não selecione Workers Paid). Consulte [Workers](https://developers.cloudflare.com/workers/) e [limites de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).
2. No computador, clone este repositório. Instale ou execute uma versão atual revisada do Wrangler (CLI oficial). A configuração `wrangler.jsonc` está na raiz; ela cria exclusivamente o Worker `pxeconomy-market-api` e seu Durable Object SQLite. Faça `npx wrangler login` e confirme a conta correta antes de executar `npx wrangler deploy`. Alternativamente, use a importação GitHub do painel Workers, com raiz do repositório e comando de deploy `npx wrangler deploy`, sem Vercel.
3. Opcional: em Workers & Pages → pxeconomy-market-api → Settings → Variables and Secrets, adicione como **Secret** `BRAPI_API_KEY` e/ou `COINGECKO_DEMO_API_KEY`. Ou use `npx wrangler secret put BRAPI_API_KEY` e `npx wrangler secret put COINGECKO_DEMO_API_KEY` no terminal. Nunca envie os valores para o GitHub, chat ou navegador. A chave brapi é utilizada somente no rastreador; as quatro ações do simulador continuam no acesso de teste anônimo. Não é necessário configurar chaves para tentar os endpoints públicos existentes. Confira permissões de uso e cotas no seu plano; a brapi publica condições diferentes conforme a página/versão. Nenhuma ampliação automática de ativos do simulador está habilitada.
4. Confira `/health` e as quatro rotas `/v1/...` no domínio workers.dev fornecido pela Cloudflare. O contrato retorna `{version:1,route,data,cache}`; verifique timestamps e dados reais. `/health` confirma o processo, não a disponibilidade dos provedores. Em desenvolvimento, `npx wrangler dev` usa 127.0.0.1:8787.
5. Só após a validação, altere **apenas** `MARKET_API_BASE` em [docs/api-config.js](../docs/api-config.js) para o endereço HTTPS exato do Worker (sem caminho ou chave). O GitHub Pages passará a consultá-lo após o próximo deploy. Quando configurado, não há fallback direto às APIs para contornar o orçamento. Para voltar ao modo anterior, restaure a string vazia.

O plano gratuito tem limites próprios e deve ser conferido antes de implantar. Não assine plano pago. As permissões para redistribuição dos dados de mercado dependem dos termos dos fornecedores, inclusive quando há cache; verifique antes de ativar a API pública. Os widgets TradingView continuam integrados diretamente. A carteira permanece local, sem autenticação, ordens reais ou sincronização.

## Testes

`npm test` inclui os casos de cache persistente, coalescência, serialização, falhas, orçamento e contrato do cliente. A implantação efetiva e a compatibilidade no runtime Cloudflare precisam ser verificadas antes de ativar o frontend.
