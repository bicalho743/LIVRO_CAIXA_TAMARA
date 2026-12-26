> **Dez/2026:** tudo mora no banco do Candeia CRM (`zottntimhhsgwsgtvguz`). Funções com `lct-`, tabelas com `lct_`, secrets com `LCT_`.
> O id da dona vem da tabela `app_donos` e a senha do agendamento é sorteada no cofre: `LC_USER_ID` e `CRON_SECRET` não existem mais.
> Agendamentos: `lct-backup` (3h) e `lct-resumo-whatsapp` (8h).

# Resumo diário no WhatsApp

Todo dia às 8h (horário de Brasília) o Supabase monta o resumo das metas e envia para o seu WhatsApp.
É o mesmo texto que aparece em **Pessoal › Metas › Resumo para WhatsApp**.
Cada mensagem (Pessoal e Negócio) termina com o **link da planilha do mês** no mesmo layout da aba LANÇAMENTOS do Solano
(DATA | HISTÓRICO | VALOR | BANCO | CATEGORIA | SUBCATEGORIA | FIXO/VARIÁVEL | MÊS). O link aponta para a própria função,
que gera a planilha na hora; ele tem uma chave derivada do `CRON_SECRET` (trocar a senha invalida os links antigos).
Tudo é feito pelo painel do Supabase, sem instalar nada.

## 1. Ativar o CallMeBot (grátis, envia só para o seu número)
1. Veja em https://www.callmebot.com/blog/free-api-whatsapp-messages/ o número atual do bot e salve nos contatos.
2. Mande para ele pelo WhatsApp: `I allow callmebot to send me messages`
3. Ele responde com a sua **apikey**. Guarde.

## 2. Criar a função
Painel do Supabase › **Edge Functions** › *Deploy a new function* › *Via editor*
- Nome: `lct-resumo-whatsapp`
- Cole o conteúdo de `supabase/functions/lct-resumo-whatsapp/index.ts` e clique em *Deploy*.
- Em *Details* da função, **desligue "Verify JWT"** (a função usa a própria senha, `CRON_SECRET`).

## 3. Cadastrar os secrets
Edge Functions › **Secrets** › adicione:

| Nome | Valor |
|---|---|
| `LCT_WA_TELEFONE` | `55` + DDD + número, ex: `5531999998888` |
| `LCT_CALLMEBOT_APIKEY` | a apikey do passo 1 |

## 4. Agendamento e teste
Já criado no banco (`cron.job`, `lct-resumo-whatsapp`, 11h UTC = 8h em Brasília). A senha sai do cofre, não precisa digitar.

## Limites
- O resumo só mostra o que já foi **importado** no app. O BB não manda extrato sozinho, então importe o extrato/fatura com frequência para o número refletir o dia.
- CallMeBot é um serviço gratuito de terceiros, sem garantia. Para algo mais robusto: Z-API (pago, brasileiro) ou a API oficial do WhatsApp (Meta), que exige conta Business e modelo de mensagem aprovado. Só a função `enviarWhatsApp` muda.

---

# Pix pelo celular (Conta CPF)

O Pix avisado pelo BB no celular é passado para cá pelo Financeiro e
entra sozinho na Conta CPF quando o livro-caixa abre, com a observação "pelo celular". O extrato do BB, quando importado, substitui
o lançamento e mantém a categoria escolhida.

Função: `supabase/functions/lct-do-solano/index.ts`, publicada com "Verify JWT" **desligado** (ela confere o login de quem manda).

# Compras no cartão pelo celular

Mesmo caminho, mas quem manda é a função `fin-notificacao` (repositório Financeiro_Solano), na hora do aviso. Para incluir outro cartão,
acrescentar o final na tabela `lct_cartoes` (no banco, nunca neste repositório). Na fatura, a compra é conferida pelo valor e pela data.
