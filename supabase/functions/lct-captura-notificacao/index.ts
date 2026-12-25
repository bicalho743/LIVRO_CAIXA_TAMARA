// Supabase Edge Function: recebe a notificação do app do banco (enviada pelo MacroDroid)
// e grava na tabela `lct_pendentes`. O Livro-caixa mostra essas linhas para você conferir e importar.
//
// Secrets necessários (Edge Functions > Secrets):
//   LCT_CAPTURA_TOKEN    uma senha longa e aleatória; o MacroDroid manda no cabeçalho x-token
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem automaticamente.
//
// Deploy com "Verify JWT" DESLIGADO (a função usa o próprio x-token).
//
// Corpo aceito (o MacroDroid manda text/plain):  TÍTULO|||TEXTO     (ou JSON {"titulo","texto"})
// Cabeçalho opcional  x-conta: pf | pj   (default pf) — use se tiver um app/macro separado para a conta do CNPJ.

import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN = Deno.env.get("LCT_CAPTURA_TOKEN") ?? "";

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

const num = (s: string) => parseFloat(s.replace(/\./g, "").replace(",", "."));

function agoraSP() {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  const hh = g("hour") === "24" ? "00" : g("hour");
  return { data: `${g("year")}-${g("month")}-${g("day")}`, hora: `${hh}:${g("minute")}` };
}

type Pix = { valor: number; hist: string; hora: string; revisar: boolean; nome: string };

// Só Pix por enquanto (compras no cartão ficam de fora: a fatura em PDF já cobre e o app tem regra própria).
export function interpretar(titulo: string, texto: string): Pix | null {
  const t = `${titulo} ${texto}`.replace(/\s+/g, " ").trim();
  if (!/\bpix\b/i.test(t)) return null;
  const mv = t.match(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/);
  if (!mv) return null;
  const abs = num(mv[1]);
  if (!(abs > 0)) return null;

  const agora = agoraSP();
  let revisar = false;

  // 1) Pix enviado — formato confirmado:
  //    "Pix de R$ 85,00 enviado da conta Corrente para FULANO, Instituição BANCO, às 14:44."
  const env = t.match(/enviad[oa].*?\bpara\s+(.+?),\s*Institui[çc][ãa]o\s+(.+?),?\s+às\s+(\d{2}:\d{2})/i);
  // 2) Pix recebido — formato ainda não confirmado, tentativa genérica
  const rec = /recebid[oa]|recebeu/i.test(t) && !/enviad[oa]/i.test(t);

  let sinal = -1, nome = "", hora = agora.hora;
  if (env) {
    nome = env[1].trim();
    hora = env[3];
  } else if (rec) {
    sinal = 1;
    const n = t.match(/\bde\s+(?!R\$)([^,]+?)(?:,\s*Institui[çc][ãa]o|\s+às\b|\.|$)/i);
    nome = n ? n[1].trim() : "";
    const h = t.match(/às\s+(\d{2}:\d{2})/i);
    if (h) hora = h[1];
    if (!nome) revisar = true;
  } else {
    // não deu para saber se entrou ou saiu: assume saída e pede conferência
    revisar = true;
  }

  const dm = agora.data.slice(8, 10) + "/" + agora.data.slice(5, 7);
  const tipo = sinal > 0 ? "Recebido" : "Enviado";
  // mesmo formato do extrato do BB ("Pix - Enviado - dd/mm hh:mm NOME"): as regras aprendidas continuam valendo
  const hist = `Pix - ${tipo} - ${dm} ${hora}${nome ? " " + nome : ""}`;
  return { valor: sinal * abs, hist, hora, revisar, nome };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "use POST" }, 405);
  if (!TOKEN) return json({ erro: "servidor sem secrets configurados" }, 500);
  if (req.headers.get("x-token") !== TOKEN) return json({ erro: "token inválido" }, 401);

  const corpo = (await req.text()).slice(0, 5000);
  let titulo = "", texto = "";
  try {
    const j = JSON.parse(corpo);
    titulo = String(j.titulo ?? j.title ?? "");
    texto = String(j.texto ?? j.text ?? "");
  } catch {
    const i = corpo.indexOf("|||");
    if (i >= 0) { titulo = corpo.slice(0, i); texto = corpo.slice(i + 3); } else texto = corpo;
  }

  const p = interpretar(titulo, texto);
  if (!p) return json({ ok: true, ignorado: true });

  const origem = req.headers.get("x-conta") === "pj" ? "pj" : "pf";
  const data = agoraSP().data;
  const chave = `${data}|${p.hora}|${Math.abs(p.valor).toFixed(2)}|${p.nome.toUpperCase()}|${p.valor < 0 ? "S" : "E"}`;

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: dono } = await sb.rpc("app_dono", { p_app: "lct" });
  if (!dono) return json({ erro: "o dono do app ainda não entrou" }, 503);
  const { error } = await sb.from("lct_pendentes").upsert(
    { user_id: dono, data, valor: p.valor, hist: p.hist, origem, revisar: p.revisar, titulo, texto, chave },
    { onConflict: "user_id,chave", ignoreDuplicates: true },
  );
  if (error) {
    console.error("erro ao gravar:", error.message);
    return json({ erro: error.message }, 500);
  }
  return json({ ok: true, valor: p.valor, hist: p.hist, revisar: p.revisar });
});
