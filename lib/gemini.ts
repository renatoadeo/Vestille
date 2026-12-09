/* Peças comuns às rotas que usam o Google Gemini (plano gratuito do AI Studio, chave GEMINI_API_KEY só no servidor).
   Só roda no servidor. */
import { createClient } from "@supabase/supabase-js";
import { CATEGORIAS, CORES, ESTACOES, nomeDaPeca, OCASIOES, PADROES, SUBCATEGORIAS, type NovaPeca } from "./data";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";

/** Só quem está logado usa a IA e a busca de links (o token do Supabase vem no cabeçalho Authorization).
    Devolve a resposta de erro, ou null se a pessoa está logada. */
export async function autenticar(req: Request): Promise<Response | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ erro: "Entre na sua conta para usar a leitura automática." }, { status: 401 });
  const { data: usuario, error } = await createClient(SUPABASE_URL, SUPABASE_KEY).auth.getUser(token);
  if (error || !usuario.user) return Response.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  return null;
}

/* Modelos tentados em ordem: se um estiver fora do ar, lotado ou lento, passa para o próximo.
   gemini-2.5-flash deixou de aceitar chaves novas em 2026. GEMINI_MODEL (opcional) entra na frente da lista. */
const MODELOS = [
  ...(process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : []),
  // O "lite" responde em poucos segundos; os maiores andam lotados ou lentos no plano gratuito.
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3.8-flash",
].filter((m, i, a) => a.indexOf(m) === i);
const urlDo = (modelo: string) => `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;
/** Respostas em que vale tentar o próximo modelo. */
const TENTAR_OUTRO = new Set([404, 429, 500, 503, 504]);

export type RespostaGemini = {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

/** Confere os valores devolvidos contra as listas do app (o Gemini às vezes foge do enum). */
export type Lida = Omit<NovaPeca, "tipo_slot" | "status"> & { caixa?: number[]; principal?: boolean };

export function limpar(p: Record<string, unknown>): Lida | null {
  const categoria = CATEGORIAS.find((c) => c === p.categoria);
  if (!categoria) return null;
  const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const corLida = txt(p.cor).toLowerCase();
  const cor = corLida in CORES ? corLida : "preto";
  const subcategoria = txt(p.subcategoria).toLowerCase() || SUBCATEGORIAS[categoria][0];
  return {
    // Título vazio ou genérico: nome descritivo a partir do tipo e da cor
    nome: nomeDaPeca({ nome: txt(p.nome), categoria, subcategoria, cor }),
    categoria,
    subcategoria,
    cor,
    padrao: PADROES.find((x) => x === p.padrao) ?? "liso",
    estacao: ESTACOES.find((x) => x === p.estacao) ?? "todas",
    ocasioes: Array.isArray(p.ocasioes) ? OCASIOES.filter((o) => (p.ocasioes as unknown[]).includes(o)) : [],
    ...(p.principal === true ? { principal: true } : {}),
    ...(Array.isArray(p.caixa) && p.caixa.length === 4 && p.caixa.every((v) => typeof v === "number") ? { caixa: p.caixa as number[] } : {}),
  };
}

/** Tenta os modelos em ordem até um responder. */
export async function chamarGemini(chave: string, pedido: string): Promise<{ dados: RespostaGemini } | { erro: Response }> {
  const inicio = Date.now();
  let dados: RespostaGemini | null = null;
  let ultimoStatus = 0;
  for (const modelo of MODELOS) {
    const resta = 55_000 - (Date.now() - inicio);
    if (resta < 5_000) break;
    try {
      const resposta = await fetch(urlDo(modelo), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: pedido,
        signal: AbortSignal.timeout(Math.min(resta, 25_000)),
      });
      const d = (await resposta.json().catch(() => ({}))) as RespostaGemini;
      if (resposta.ok) {
        dados = d;
        break;
      }
      ultimoStatus = resposta.status;
      console.error("analisar: erro do Gemini", modelo, resposta.status, d.error?.status, d.error?.message);
      if (!TENTAR_OUTRO.has(resposta.status)) break;
    } catch {
      ultimoStatus = 504;
      console.error("analisar: Gemini demorou demais", modelo);
    }
  }
  if (dados) return { dados };
  if (ultimoStatus === 429) return { erro: Response.json({ erro: "Limite de leituras atingido por ora. Tente em um minuto." }, { status: 429 }) };
  if (ultimoStatus === 504) return { erro: Response.json({ erro: "A leitura automática demorou demais. Tente de novo." }, { status: 504 }) };
  return { erro: Response.json({ erro: "A leitura automática está indisponível agora." }, { status: 502 }) };
}

/** Texto da primeira resposta do Gemini. */
export const textoDe = (d: RespostaGemini) => d.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

/** Campos de uma peça no padrão "responseSchema" do Gemini. */
export const CAMPOS_PECA = {
  nome: { type: "STRING", description: "Nome curto em português, com tipo e cor, ex.: 'Camisa de linho bege'." },
  categoria: { type: "STRING", enum: CATEGORIAS },
  subcategoria: { type: "STRING", description: "Tipo da peça em português minúsculo, de preferência um dos exemplos dados." },
  cor: { type: "STRING", enum: Object.keys(CORES) },
  padrao: { type: "STRING", enum: PADROES },
  estacao: { type: "STRING", enum: ESTACOES },
  ocasioes: { type: "ARRAY", items: { type: "STRING", enum: OCASIOES } },
};

export const SUBCATEGORIAS_TEXTO = () => CATEGORIAS.map((c) => `- ${c}: ${SUBCATEGORIAS[c].join(", ")}`).join("\n");

export type { NovaPeca };
