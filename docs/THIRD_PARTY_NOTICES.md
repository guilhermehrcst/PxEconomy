# Software de terceiros

Este documento identifica a biblioteca distribuída com o PxEconomy, suas dependências incorporadas e os arquivos de licença preservados no repositório. A licença Apache 2.0 do código próprio do projeto não substitui essas licenças.

## TradingView Lightweight Charts™ 5.3.0

- Origem: pacote oficial [`lightweight-charts@5.3.0`](https://www.npmjs.com/package/lightweight-charts/v/5.3.0), publicado por TradingView.
- Arquivo original: `package/dist/lightweight-charts.standalone.production.mjs`.
- Cópia local: [vendor/lightweight-charts-5.3.0.mjs](vendor/lightweight-charts-5.3.0.mjs).
- Licença: **Apache-2.0**, com o texto original em [vendor/lightweight-charts-LICENSE.txt](vendor/lightweight-charts-LICENSE.txt).
- Aviso original: [vendor/lightweight-charts-NOTICE.txt](vendor/lightweight-charts-NOTICE.txt), copiado da [tag oficial v5.3.0](https://github.com/tradingview/lightweight-charts/blob/v5.3.0/NOTICE).

O módulo foi copiado sem alterações no conteúdo; apenas o nome do arquivo local mudou. Seu SHA-256 é:

```text
0b6d1ed409283a0f9a493a99dcf11c650e111d0c61619cd922198975fb82fa99
```

O arquivo LICENSE acompanha o pacote npm. O arquivo NOTICE não está no tarball npm dessa versão e foi obtido diretamente do repositório oficial na tag correspondente. O NOTICE mantém o ano de 2025; o cabeçalho do bundle mantém o ano de 2026. Ambos foram preservados como publicados.

A [documentação de atribuição](https://tradingview.github.io/lightweight-charts/docs#license-and-attribution) pede identificação da TradingView como criadora da biblioteca, reprodução do aviso e um link público para [TradingView](https://www.tradingview.com/). A integração mantém `layout.attributionLogo: true` e atribuição no rodapé. O logotipo de atribuição não deve ser coberto por elementos da interface.

Lightweight Charts é o motor de desenho do gráfico. Ele não fornece cotações, licenças de dados, notícias ou integração com corretoras. Os dados exibidos pelo PxEconomy vêm dos adaptadores descritos no [README](../README.md).

## fancy-canvas 2.1.0

A distribuição standalone inclui as dependências da biblioteca. O [package.json de Lightweight Charts v5.3.0](https://github.com/tradingview/lightweight-charts/blob/v5.3.0/package.json) fixa `fancy-canvas` em 2.1.0.

- Licença: **MIT**.
- Copyright: TradingView, Inc., 2019, conforme o arquivo original.
- Texto integral preservado: [vendor/fancy-canvas-LICENSE.txt](vendor/fancy-canvas-LICENSE.txt).
- Origem do texto: [LICENSE da tag 2.1.0](https://github.com/tradingview/fancy-canvas/blob/2.1.0/LICENSE).
- Commit dessa tag: `7ece7601f05b624496f485cee65789ad691427df`.

O pacote npm declara a licença MIT, mas seu tarball não inclui o texto da licença. A cópia foi obtida da tag oficial indicada acima. Nenhuma cópia adicional do código de fancy-canvas é carregada em tempo de execução: ele já está incluído no módulo standalone.

## Trechos de tslib

O [README oficial de Lightweight Charts v5.3.0](https://github.com/tradingview/lightweight-charts/blob/v5.3.0/README.md#license) declara a incorporação de trechos de tslib, com copyright da Microsoft Corporation, sob **BSD Zero Clause / 0BSD**. O package.json da mesma tag utiliza tslib 2.8.1 no processo de construção.

Foram preservados, sem alteração do texto, os arquivos da [tag oficial v2.8.1 de tslib](https://github.com/microsoft/tslib/tree/v2.8.1):

- [vendor/tslib-LICENSE.txt](vendor/tslib-LICENSE.txt), correspondente a `LICENSE.txt`.
- [vendor/tslib-CopyrightNotice.txt](vendor/tslib-CopyrightNotice.txt), correspondente a `CopyrightNotice.txt`.

Esses avisos cobrem os trechos incorporados declarados pelo projeto de origem. O PxEconomy não carrega uma segunda instância de tslib.

## Dados, conteúdo e marcas

Os arquivos acima documentam licenças de software. Cotações, séries econômicas, logos de ativos, notícias e widgets incorporados seguem os termos de seus fornecedores. Sua presença na interface não transfere esses direitos para a licença do PxEconomy nem indica afiliação com os fornecedores.

Ao atualizar a biblioteca, substitua o módulo e os avisos pela mesma versão oficial, confira suas dependências e preserve as atribuições públicas. Não altere datas ou titulares dos avisos originais para fazê-los coincidir com a versão do PxEconomy.
