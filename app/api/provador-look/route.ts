/* Provador Virtual com foto real ("VER EM MIM"): veste as peças do look na foto base de corpo inteiro da pessoa.
   1. Confere o cache (looks_provador_fotos) pela assinatura das peças: se já existe, devolve sem chamar o Gemini.
   2. Senão, manda a foto base + as fotos das peças para um modelo de edição de imagem do Gemini.
   3. Guarda a prévia no bucket privado "fotos" (pasta do uid) e registra na tabela.
   Tudo roda com o token da própria pessoa: o RLS do banco e do Storage garante que ela só lê e grava o que é dela.
   A resposta traz uma URL assinada (o bucket é privado: foto de corpo é dado sensível). */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { assinaturaDe, GERACAO_IMAGEM_ATIVA, pastaProvador, type PecaProvador } from "@/lib/provadorFoto";

export const runtime = "nodejs";
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";
const VALIDADE = 60 * 60 * 24;

/* Modelos de geração/edição de imagem, em ordem. GEMINI_IMAGE_MODEL (opcional) entra na frente. */
const MODELOS = [
  ...(process.env.GEMINI_IMAGE_MODEL ? [process.env.GEMINI_IMAGE_MODEL] : []),
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-lite-image",
].filter((m, i, a) => a.indexOf(m) === i);
const TENTAR_OUTRO = new Set([400, 403, 404, 429, 500, 503, 504]);

const INSTRUCOES = `Você é um provador virtual de moda editorial.
A PRIMEIRA imagem é a foto base: uma pessoa real, de corpo inteiro. As imagens seguintes são as peças de roupa do look, cada uma com seu nome.
Gere UMA foto da MESMA pessoa vestindo exatamente essas peças:
- preserve fielmente o rosto, a expressão, o tom de pele, o cabelo, a altura, as proporções reais do corpo e a pose;
- preserve o ambiente, a luz e o enquadramento da foto base;
- reproduza cada peça com a cor, o tecido, o comprimento, a estampa e os detalhes da imagem dela; não invente peças, acessórios ou logotipos;
- substitua só a roupa (e o sapato/bolsa, se fizerem parte do look); o resto da foto fica igual;
- resultado fotográfico, natural e realista, sem texto, moldura ou marca d'água; formato retrato.`;

type Parte = { text?: string; inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string }; thought?: boolean };
type Resposta = { candidates?: { content?: { parts?: Parte[] }; finishReason?: string }[]; error?: { message?: string; status?: string } };

const json = (corpo: unknown, status = 200) => Response.json(corpo, { status });

async function paraBase64(sb: SupabaseClient, caminho: string): Promise<{ mime: string; dados: string } | null> {
  const { data, error } = await sb.storage.from("fotos").download(caminho);
  if (error || !data) return null;
  return { mime: data.type || "image/jpeg", dados: Buffer.from(await data.arrayBuffer()).toString("base64") };
}

async function urlAssinada(sb: SupabaseClient, caminho: string) {
  const { data } = await sb.storage.from("fotos").createSignedUrl(caminho, VALIDADE);
  return data?.signedUrl ?? null;
}

/** Tenta os modelos de imagem em ordem; devolve a imagem final (sem as imagens intermediárias de raciocínio). */
async function gerarImagem(chave: string, partes: unknown[]): Promise<{ mime: string; dados: string } | { status: number }> {
  const inicio = Date.now();
  let ultimo = 502;
  for (const modelo of MODELOS) {
    const resta = 57_000 - (Date.now() - inicio);
    if (resta < 8_000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCOES }] },
          contents: [{ role: "user", parts: partes }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"], temperature: 0.4 },
        }),
        signal: AbortSignal.timeout(Math.min(resta, 50_000)),
      });
      const d = (await r.json().catch(() => ({}))) as Resposta;
      if (r.ok) {
        const imagens = (d.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought && (p.inlineData?.data || p.inline_data?.data));
        const final = imagens[imagens.length - 1];
        if (final) {
          const mime = final.inlineData?.mimeType ?? final.inline_data?.mime_type ?? "image/png";
          return { mime, dados: (final.inlineData?.data ?? final.inline_data?.data)! };
        }
        console.error("provador-look: resposta sem imagem", modelo, d.candidates?.[0]?.finishReason);
        ultimo = 422;
        continue;
      }
      ultimo = r.status;
      console.error("provador-look: erro do Gemini", modelo, r.status, d.error?.status, d.error?.message);
      if (!TENTAR_OUTRO.has(r.status)) break;
    } catch {
      ultimo = 504;
      console.error("provador-look: Gemini demorou demais", modelo);
    }
  }
  return { status: ultimo };
}

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ erro: "Entre na sua conta para usar o Provador Virtual." }, 401);
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: erroUsuario } = await sb.auth.getUser(token);
  if (erroUsuario || !u.user) return json({ erro: "Sessão expirada. Entre de novo." }, 401);
  const uid = u.user.id;

  let corpo: { pecas?: PecaProvador[]; forcar?: boolean; fotoModeloUrl?: string };
  try {
    corpo = await req.json();
  } catch {
    return json({ erro: "Pedido inválido." }, 400);
  }
  const pecas = (Array.isArray(corpo.pecas) ? corpo.pecas : [])
    .filter((p) => p && typeof p.id === "string" && typeof p.nome === "string")
    .slice(0, 6);
  if (!pecas.length) return json({ erro: "Monte um look primeiro." }, 400);
  const assinatura = assinaturaDe(pecas.map((p) => p.id));

  // 1. Cache: a mesma combinação já foi vestida antes
  const { data: salva } = await sb
    .from("looks_provador_fotos")
    .select("imagem_url")
    .eq("user_id", uid)
    .eq("assinatura_pecas", assinatura)
    .maybeSingle();
  if (salva && !corpo.forcar) {
    const url = await urlAssinada(sb, salva.imagem_url);
    if (url) return json({ imagem: url, assinatura, cache: true });
  }

  // Custo zero: sem prévia salva, não chama a geração de imagem
  if (!GERACAO_IMAGEM_ATIVA) return json({ erro: "O Provador Virtual está pausado. Só aparecem as prévias já salvas." }, 503);

  // Geração nova desligada por ora (decisão do Renato, 21/12): só devolve prévias já salvas. Religar com PROVADOR_GERAR=1.
  if (process.env.PROVADOR_GERAR !== "1") return json({ erro: "Novas prévias estão pausadas por enquanto.", pausado: true }, 503);
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) return json({ erro: "O Provador Virtual ainda não foi ativado." }, 503);

  // 2. Foto base: sempre a guardada na conta (o endereço vindo do navegador não é usado para baixar nada)
  const { data: modelo } = await sb.from("provador_modelos").select("foto_modelo_url").eq("user_id", uid).maybeSingle();
  if (!modelo?.foto_modelo_url) return json({ erro: "Envie sua foto base para ver o look em você." }, 400);
  const base = await paraBase64(sb, modelo.foto_modelo_url);
  if (!base) return json({ erro: "Não consegui abrir sua foto base. Envie de novo." }, 400);

  // Fotos das peças: do closet ou da lista de desejos, sempre da própria conta
  const ids = pecas.map((p) => p.id);
  const [doCloset, dosDesejos] = await Promise.all([
    sb.from("pecas").select("id, foto_path").in("id", ids),
    sb.from("desejos").select("id, foto_path").in("id", ids),
  ]);
  const caminhoDe = new Map<string, string>();
  for (const x of [...(doCloset.data ?? []), ...(dosDesejos.data ?? [])]) if (x.foto_path) caminhoDe.set(x.id, x.foto_path);

  const partes: unknown[] = [{ text: "Foto base (a pessoa):" }, { inlineData: { mimeType: base.mime, data: base.dados } }];
  for (const [i, p] of pecas.entries()) {
    const descricao = [p.nome, p.categoria, p.cor].filter(Boolean).join(" · ").slice(0, 160);
    const caminho = caminhoDe.get(p.id);
    const foto = caminho ? await paraBase64(sb, caminho) : null;
    partes.push({ text: `Peça ${i + 1}: ${descricao}${foto ? "" : " (sem foto: siga a descrição)"}` });
    if (foto) partes.push({ inlineData: { mimeType: foto.mime, data: foto.dados } });
  }
  partes.push({ text: "Vista a pessoa da foto base com exatamente essas peças." });

  const gerada = await gerarImagem(chave, partes);
  if ("status" in gerada) {
    if (gerada.status === 429) return json({ erro: "Muitas prévias por agora. Tente em um minuto." }, 429);
    if (gerada.status === 504) return json({ erro: "Sua prévia demorou demais. Tente de novo." }, 504);
    return json({ erro: "O Provador Virtual está indisponível agora. Tente mais tarde." }, 502);
  }

  // 3. Guarda no bucket privado e registra (nome novo a cada geração: evita cache antigo da URL)
  const ext = gerada.mime.includes("jpeg") ? "jpg" : gerada.mime.split("/")[1] ?? "png";
  const curto = createHash("sha256").update(assinatura).digest("hex").slice(0, 16);
  const caminho = `${pastaProvador(uid)}/looks/${curto}-${Date.now()}.${ext}`;
  const { error: erroEnvio } = await sb.storage
    .from("fotos")
    .upload(caminho, Buffer.from(gerada.dados, "base64"), { contentType: gerada.mime });
  if (erroEnvio) return json({ erro: "Sua prévia não foi salva. Tente de novo." }, 500);
  const { error: erroTabela } = await sb
    .from("looks_provador_fotos")
    .upsert({ user_id: uid, assinatura_pecas: assinatura, imagem_url: caminho, created_at: new Date().toISOString() }, { onConflict: "user_id,assinatura_pecas" });
  if (erroTabela) {
    await sb.storage.from("fotos").remove([caminho]);
    return json({ erro: "Sua prévia não foi salva. Tente de novo." }, 500);
  }
  if (salva?.imagem_url && salva.imagem_url !== caminho) await sb.storage.from("fotos").remove([salva.imagem_url]);

  return json({ imagem: await urlAssinada(sb, caminho), assinatura, cache: false });
}
