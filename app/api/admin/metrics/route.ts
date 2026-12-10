/* Métricas internas para o painel administrativo da Mercadoria Livre.
   Protegida pelo header x-admin-key (comparado com ADMIN_METRICS_KEY). Expõe dados financeiros e
   contatos de usuários: nunca registrar em log a chave nem a resposta.

   O Vestille ainda não tem tabela de assinaturas nem cobrança: os usuários vêm do Supabase Auth
   (auth.users, via service role). O status de cobrança é lido de app_metadata, que só o servidor grava:
     app_metadata.plano: "trial" | "pago" | "inadimplente" | "cancelado" (ausente = lead)
     app_metadata.valor_mensal: número em reais (entra no MRR de pagantes e inadimplentes)
     app_metadata.cancelado_em: data ISO do cancelamento
   Enquanto ninguém tiver plano, os números financeiros saem zerados. */
import { createClient, type User } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const SEM_CACHE = { "Cache-Control": "no-store, max-age=0" };
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";

function chaveValida(recebida: string | null): boolean {
  const esperada = process.env.ADMIN_METRICS_KEY;
  if (!esperada || !recebida) return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

const plano = (u: User) => String(u.app_metadata?.plano ?? "lead");
const valor = (u: User) => Number(u.app_metadata?.valor_mensal) || 0;
const meta = (u: User, ...chaves: string[]) => {
  for (const k of chaves) if (u.user_metadata?.[k]) return String(u.user_metadata[k]);
  return null;
};

export async function GET(req: Request) {
  if (!chaveValida(req.headers.get("x-admin-key"))) {
    return Response.json({ erro: "não autorizado" }, { status: 401, headers: SEM_CACHE });
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    return Response.json({ erro: "SUPABASE_SERVICE_ROLE_KEY ausente" }, { status: 500, headers: SEM_CACHE });
  }

  const admin = createClient(URL_SUPABASE, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const usuarios: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return Response.json({ erro: "falha ao consultar usuários" }, { status: 502, headers: SEM_CACHE });
    usuarios.push(...data.users);
    if (data.users.length < 1000) break;
  }

  const inicioMes = new Date();
  inicioMes.setUTCDate(1);
  inicioMes.setUTCHours(0, 0, 0, 0);

  const de = (p: string) => usuarios.filter((u) => plano(u) === p);
  const pagantes = de("pago");
  const inadimplentes = de("inadimplente");
  const mrr = [...pagantes, ...inadimplentes].reduce((s, u) => s + valor(u), 0);
  const canceladosMes = de("cancelado").filter((u) => {
    const d = u.app_metadata?.cancelado_em;
    return d && new Date(d) >= inicioMes;
  }).length;

  const quentes = usuarios
    .filter((u) => plano(u) !== "pago")
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 10)
    .map((u) => ({
      nome: meta(u, "nome", "full_name", "name") ?? u.email?.split("@")[0] ?? null,
      whatsapp: meta(u, "whatsapp", "telefone", "phone") ?? (u.phone || null),
      status: plano(u),
      ultimoAcesso: u.last_sign_in_at ?? null,
    }));

  return Response.json(
    {
      produto: "Vestille",
      status: "online",
      financeiro: {
        mrr,
        faturamentoMes: pagantes.reduce((s, u) => s + valor(u), 0),
        inadimplentes: inadimplentes.length,
      },
      usuarios: {
        leads: de("lead").length,
        trials: de("trial").length,
        pagantes: pagantes.length,
        canceladosMes,
      },
      quentes,
    },
    { headers: SEM_CACHE },
  );
}
