/* Verificação de saúde e keep-alive do Supabase.
   O plano gratuito do Supabase pausa o projeto depois de 7 dias sem atividade no banco.
   Este endpoint faz uma única leitura mínima (só a contagem de "pecas", sem trazer linhas)
   com a chave publicável. Não grava nada: para o visitante anônimo a RLS mostra zero linhas,
   mas a consulta passa pelo Postgres e conta como atividade.
   É chamado a cada 3 dias pelo GitHub Actions (.github/workflows/supabase-keepalive.yml). */
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";

const SEM_CACHE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const inicio = Date.now();
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.from("pecas").select("id", { count: "exact", head: true });
  const ms = Date.now() - inicio;
  const quando = new Date().toISOString();

  if (error) {
    console.error("[health] Supabase falhou:", error.message);
    return Response.json({ ok: false, banco: "erro", ms, quando }, { status: 503, headers: SEM_CACHE });
  }
  return Response.json({ ok: true, banco: "ok", ms, quando }, { headers: SEM_CACHE });
}
