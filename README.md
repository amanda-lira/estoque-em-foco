# Estoque em Foco

[Abrir o painel público](https://estoque-em-foco-planejador.ablesnail258.chatgpt.site)

Aplicação de apoio à decisão para compras e estoque. O agente executa a análise localmente, seleciona um modelo de previsão por SKU, simula quatro políticas de compra e cria um calendário de ordens sugeridas respeitando as restrições.

## Utilização

1. Abra o site publicado. A demonstração inicial contém somente dados fictícios gerados por código.
2. Clique em **Importar ZIP**, selecione uma base compatível e aguarde a execução do agente.
3. Confira o painel, revise o risco residual e ajuste os parâmetros se necessário.
4. Exporte o plano de compras e o diagnóstico em CSV. Revise com o responsável antes de emitir pedidos.

Nenhum dado importado é enviado para servidor, persistido ou publicado. A aplicação não realiza pedidos reais. As projeções representam estimativas condicionais, não resultados realizados.

## Formato da base ZIP

Arquivos CSV delimitados por vírgulas, com cabeçalho UTF-8:
* `skus.csv`: sku, marca, descricao, categoria, status, custo_unitario, preco_venda, fornecedor, unidade_compra, moq.
* `vendas_diarias.csv`: sku, data, unidades_vendidas, receita.
* `estoque_diario.csv`: sku, data, estoque_disponivel.
* `compras.csv`: po_id, fornecedor, sku, data_pedido, data_recebimento, quantidade, unidade.
* `fornecedores.csv`: fornecedor, nome_fornecedor.
* `parametros.md` (opcional): orçamento, intervalo, meta de atendimento, custos e campanhas. Parâmetros editáveis na interface.

Datas dos CSVs no formato AAAA-MM-DD, números com ponto decimal, unidade de compra `un` ou `cx 12 un`. A aplicação considera a última data do estoque como referência.

## Agente de IA

O fluxo preditivo é executado integralmente no navegador: usa aprendizado supervisionado (regressão ridge candidata, ajustada aos dados) e modelos estatísticos de demanda, validação temporal por SKU, otimização aproximada de quatro políticas e validação de restrições. A ação concreta é elaborar um plano de compra revisável e classificar decisões de estoque. Não usa LLM nem API generativa e não depende de credenciais ou de chaves.

O agente usa sinais de histórico sem ruptura, lead time P75, estoque de segurança aproximado, calendário de campanhas configurável e orçamento de novas compras. A pontuação combina atendimento agregado (55%), proporção de SKUs que atingem a meta (35%) e caixa preservado (10%). As regras e limitações estão na página Metodologia.

## Execução local

Requer Node.js 22+ para testes; navegador moderno para importar ZIP; Python 3 para servidor local (ou qualquer servidor estático).
```bash
npm test
npm run build
npm start
```
Abra http://localhost:8000.

## Publicação

O projeto não requer dependências nem backend. Pode ser hospedado na Vercel, GitHub Pages ou outro host de arquivos estáticos. Para Vercel: importar o repositório, selecionar Other como framework e diretório de saída dist. O arquivo vercel.json já contém a configuração. Não inclua arquivo ZIP com dados, CSVs privados ou qualquer informação confidencial no repositório.

## Estrutura

- `dist/index.html`: interface.
- `dist/styles.css`: design responsivo.
- `dist/app.mjs`: interação, importação, navegação e exportação.
- `dist/engine.mjs`: tratamento dos dados, aprendizado, simulação e motor de decisão.
- `dist/zip.mjs`: leitura do ZIP local.
- `dist/demo.mjs`: dados fictícios para demonstração.
- `tests/engine.test.mjs`: testes automatizados.

Desenvolvido com Codex.
