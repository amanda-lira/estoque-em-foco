# Estoque em Foco

**[Abrir o painel publicado na Vercel](https://estoque-em-foco.vercel.app)**

Solução de apoio a compras e estoque com previsão de demanda, seleção de políticas, simulação diária e geração de ordens de compra revisáveis.

## Como utilizar

1. Abra o painel para consultar os indicadores agregados calculados na base do caso, incluindo capital parado, vendas perdidas, plano de compras, liquidação e equilíbrio de serviço e caixa.
2. Escolha um dos quatro limites de orçamento e clique em **Gerar plano de ação**. O agente seleciona a política com melhor pontuação entre quatro simulações e atualiza o plano. Exporte o CSV agregado.
3. Para análise por SKU, acesse **Análise por produto**. Selecione a base ZIP que você já possui ou carregue o exemplo fictício. O agente refaz localmente a previsão e a simulação, permite alterar parâmetros e exportar ordens e diagnóstico detalhados.

## Agente de IA

O agente utiliza aprendizado supervisionado (regressão ridge candidata e modelos estatísticos), validação temporal por SKU e busca entre quatro políticas de reposição. Usa lead time P75, pedidos pendentes, MOQ, orçamento e estoque de segurança. Não precisa de credenciais nem envia dados a serviços externos. O painel público usa simulações pré-calculadas, agregadas por período e categoria; a análise privada recalcula o plano individualizado.

A ação útil é produzir um plano de compras com quantidade, data, fornecedor e valor, validando restrições e classificando itens para recompra, liquidação ou acompanhamento. Os pedidos não são emitidos automaticamente; a aprovação do comprador é necessária. As projeções não são resultados realizados.

## Privacidade

Somente resultados agregados autorizados estão no painel público. Nenhum arquivo original, identificador individual de SKU, nome de produto ou fornecedor, ou documento do desafio está versionado. Arquivos selecionados na análise privada são processados somente na memória do navegador e descartados ao atualizar ou sair.

## Executar localmente

Node.js 22+ e Python 3.

~~~bash
npm test
npm run build
npm start
~~~

Abra http://localhost:8000.

- dist/index.html: painel inicial e simulador agregado.
- dist/analise.html: análise por produto, com importação local opcional.
- dist/app.mjs: interface detalhada, filtros, exportação e parâmetros.
- dist/engine.mjs: preparação, modelos e simulação de políticas.
- dist/zip.mjs: extração local com validação.
- dist/demo.mjs: conjunto fictício opcional.
- dist/styles.css: interface responsiva.
- tests/engine.test.mjs: testes do motor e restrições.

Publicação estática na Vercel pelo diretório dist. Desenvolvido com Codex.
