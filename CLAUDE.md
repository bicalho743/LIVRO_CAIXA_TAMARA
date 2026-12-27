# Livro-caixa da Tâmara (CPF e CNPJ / MEI)

Responda em português, passo a passo e sem jargão. Livro-caixa da Tâmara Cavalcante (Personal Organizer): conta
CPF e conta CNPJ, Previsão do negócio (contador, mídia, DAS/INSS, pró-labore), IR e metas.
É separado do Financeiro_Solano (objetivos diferentes); o layout segue o dele, mas não misture dados nem regras.

Trabalho no PC: ver bicalho743/meu-enxoval-em-dia/docs/CLAUDE-NO-PC.md (guia de migração para o Claude Code do PC Windows "Notebook_Solano").

## Tipo e ids
- **Site** de um arquivo só (`index.html`, sem build). Publicação: **GitHub Pages** em
  https://bicalho743.github.io/LIVRO_CAIXA_TAMARA/ (sai sozinho a cada push na `main`).
- Supabase: **banco do Candeia CRM** (`zottntimhhsgwsgtvguz`), dividido com o CRM e o Financeiro do Solano. O que é deste app começa com
  `lct_` (tabelas) e `lct-` (funções). Login com Google; dados em `lct_livro_caixa`, cópia diária em `lct_livro_caixa_backup`, Pix e compras no cartão
  avisados no celular em `lct_pendentes`, finais dos cartões dela em `lct_cartoes`. Estrutura: `supabase/banco-crm.sql` no repositório Financeiro_Solano. Funções: `lct-resumo-whatsapp` (8h, CallMeBot),
  `lct-do-solano`, `lct-captura-notificacao`. Nunca mexer daqui nas tabelas sem prefixo: são do CRM.
- Banco antigo (`ejbnjpucrlnnxvqyoduj`): só para voltar atrás. O app lê dele na primeira entrada (`trazerDoAntigo`).
- Não tem bundle, loja, Codemagic, Expo, RevenueCat nem Render.

## Regras
- **Este repositório é público.** Nunca escrever aqui número de conta ou de cartão, valor de contrato, de receita ou de gasto, nome de cliente,
  telefone, endereço nem exemplo tirado de extrato. Isso vale para código, comentário, mensagem de commit e pedido de mudança. Valores
  pessoais moram só nos dados do app, no banco; o código lê de lá.
- Conferir antes de publicar: `node --check` no script e abrir no Playwright em 390 px e 1366 px, sem erros.
- Trabalhe numa branch e leve para a `main` por PR.

## Como funciona o que não é óbvio
- **Primeira entrada:** se o banco do CRM está vazio para o login, o app copia os dados do banco antigo com o login que já está no aparelho e
  confere. Sem esse login, avisa e não grava nada. O login fica em `livro-caixa-tamara-login`, separado do Financeiro.
- **Lançamentos pelo celular:** o Financeiro manda os Pix da Conta CPF para a função `lct-do-solano` → tabela `lct_pendentes` → entram sozinhos ao
  abrir o app (`lancarPendentes`, obs "pelo celular", `l.notif`). O que já entrou fica em `dados.pendVistos`. O extrato substitui pelo valor,
  até 4 dias depois (`tomarProvisorio`), mantendo a categoria. Entrada sem regra fica "Sem categoria" (não conta no faturamento do MEI).
- **Compras no cartão pelo celular:** o aviso do BB chega no celular do Solano. A função `fin-notificacao` (repositório Financeiro_Solano) vê se o
  final está em `lct_cartoes` e manda direto para `lct_pendentes` com origem `cartao`. Aqui entram no Cartão de crédito com "pelo celular" (`l.notif`)
  e a data do aviso em `l.av`. A fatura em PDF ou o print confere pelo valor e pela data próxima (`gravarComprasCartao`): não duplica e mantém a
  categoria. A fatura pode mostrar outro final de cartão, por isso o final não entra na conferência. Estorno ou aviso diferente fica em "Pendentes do celular".
- **Botão Preencher da Previsão:** sala vem da Previsão mais recente que a tenha; contador e mídia, do Fluxo CNPJ. Nenhum valor fica no código.
- `lct-captura-notificacao` (direto do MacroDroid) segue publicada; o que ela marcar "conferir" fica no botão "Pendentes do celular".
- **Instala como app** (Android, Chrome: menu > Instalar app; iPhone, Safari: Compartilhar > Adicionar à Tela de Início): `manifest.webmanifest`, `icones/` e as metas
  do `<head>`. No iPhone o app instalado guarda o login separado do Safari: o primeiro acesso pede o Google de novo e os dados vêm da nuvem. Não há service worker de propósito: o Chrome não exige, e assim
  a versão publicada nunca fica presa em cache. O Financeiro do Solano mora no mesmo endereço (github.io) e o `sw.js` dele apaga os caches que não
  são dele; se um dia este app precisar de cache, combinar os nomes antes. Não mudar `start_url` nem `scope`: o app instalado perderia a ligação.
- **Primeiro bloco da Visão geral (`mesGasto`):** o mês, quanto gastou e onde. Em "Todos os meses" mostra o mês atual, mesmo havendo lançamento com data
  futura; com um mês escolhido, mostra o escolhido. Mesma conta do "Gastou no total" (compras do cartão na data da compra; sem pró-labore, fatura, aplicação e
  transferência entre contas). Pessoal e Negócio aparecem separados pela natureza (`ehNegocio`), e a mesma categoria nos dois lados vira duas linhas. O toque
  abre os lançamentos já filtrados (`ir({cat})`).
- **Lançamentos no celular (até 700 px):** cada linha vira um cartão: data, nome inteiro (quebra a linha) e ×; embaixo, por onde foi pago e o valor. Tocar no
  nome abre o campo para corrigir (`.desc-nome` / `.desc-campo`). Os títulos continuam ordenando. `verLista` leva a tela aos filtros ativos e às compras;
  `.lanc-fim` garante altura para a lista curta subir até o topo. No computador nada muda.
- **Celular, como app instalado:** o bloco "celular, como app instalado" no fim do CSS vale até 700 px. Nenhuma tela pode ficar mais larga que o visor: quando isso
  acontece o navegador alarga a página toda e corta a barra de baixo. Ao testar, compare `scrollWidth` com a largura do aparelho, e não com `innerWidth`, que
  cresce junto. Tabela larga rola dentro da própria caixa. Letras a partir de 12 px e alvos de toque de uns 40 px. A Previsão vira cartões (nome, data e tipo, a pagar e
  pago) e as Regras, duas linhas. `mostraAtiva` traz a aba ligada para a vista. Os rótulos da barra de baixo são os `.rot-curto`.
- O resumo diário no WhatsApp depende do CallMeBot estar ativado.
