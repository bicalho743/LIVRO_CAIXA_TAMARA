// Supabase Edge Function (Livro-caixa da Tâmara): recebe do Financeiro do Solano os Pix da conta BB da Tâmara.
// As duas contas do BB avisam no mesmo celular (o do Solano); o que é da conta dela vem para cá e entra na fila
// `lct_pendentes`. O livro-caixa lê a fila ao abrir e lança na Conta CPF.
//
// Não tem senha para configurar: quem chama manda o login do Solano (o do Financeiro) e aqui se confere se é mesmo ele.
// Os dois apps moram no banco do CRM; o dono de cada um vem da função app_dono.

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "https://bicalho743.github.io",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const corta = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ erro: "use POST" }, 405);

  const auth = req.headers.get("authorization") || "";
  if (!/^Bearer \S+$/.test(auth)) return json({ erro: "sem login" }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const [{ data: quem }, { data: solano }, { data: dono }] = await Promise.all([
    sb.auth.getUser(auth.slice(7)), sb.rpc("app_dono", { p_app: "fin" }), sb.rpc("app_dono", { p_app: "lct" })]);
  if (!quem?.user || !solano || quem.user.id !== solano) return json({ erro: "login não reconhecido" }, 401);
  if (!dono) return json({ erro: "a Tâmara ainda não entrou no app novo" }, 503);
  let itens: Record<string, unknown>[] = [];
  try { itens = (await req.json()).itens; } catch { /* cai no erro abaixo */ }
  if (!Array.isArray(itens) || !itens.length || itens.length > 50) return json({ erro: "lista inválida" }, 400);

  const linhas = [];
  for (const x of itens) {
    const id = corta(x.id, 80), data = String(x.data ?? ""), valor = Math.round(Number(x.valor) * 100) / 100;
    const hist = corta(x.hist, 120), hora = /^\d{2}:\d{2}$/.test(String(x.hora ?? "")) ? String(x.hora) : "";
    if (!id || !hist || !valor || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return json({ erro: "lançamento inválido" }, 400);
    // mesmo formato do extrato do BB ("Pix - Enviado - dd/mm hh:mm NOME"): as regras aprendidas continuam valendo
    const pix = hist.match(/^PIX (ENVIADO|RECEBIDO) (.+)$/i);
    const h = pix
      ? `Pix - ${valor < 0 ? "Enviado" : "Recebido"} - ${data.slice(8)}/${data.slice(5, 7)}${hora ? " " + hora : ""} ${pix[2]}`
      : hist;
    linhas.push({ user_id: dono, data, valor, hist: h, origem: "pf", revisar: false, titulo: "Financeiro Solano",
      texto: corta(x.texto, 500), chave: "solano|" + id });
  }
  const { error } = await sb.from("lct_pendentes").upsert(linhas, { onConflict: "user_id,chave", ignoreDuplicates: true });
  if (error) { console.error("erro ao gravar:", error.message); return json({ erro: "não gravou" }, 500); }
  return json({ ok: true, n: linhas.length });
});
