/* Lê uma foto de peça ou o print de um pedido e devolve as peças com os atributos do Vestille.
   Só para quem está logado (o token do Supabase vem no cabeçalho Authorization), para não gastar a API à toa.
   A chave fica só no servidor: variável ANTHROPIC_API_KEY na Vercel. */
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { CATEGORIAS, CORES, ESTACOES, OCASIOES, PADROES, SLOT_DA_CATEGORIA, SUBCATEGORIAS, type NovaPeca } from "@/lib/data";

export const runtime = "nodejs";
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";

const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type TipoImagem = (typeof TIPOS_IMAGEM)[number];
const MAX_BYTES = 5 * 1024 * 1024;

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["pecas"],
  properties: {
    pecas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes"],
        properties: {
          nome: { type: "string", description: "Nome curto em português, ex.: 'Camisa de linho bege'." },
          categoria: { type: "string", enum: CATEGORIAS },
          subcategoria: { type: "string", description: "Tipo da peça em português minúsculo, de preferência um dos exemplos dados." },
          cor: { type: "string", enum: Object.keys(CORES) },
          padrao: { type: "string", enum: PADROES },
          estacao: { type: "string", enum: ESTACOES },
          ocasioes: { type: "array", items: { type: "string", enum: OCASIOES } },
        },
      },
    },
  },
} as const;

function instrucoes(modo: "peca" | "print") {
  const subs = CATEGORIAS.map((c) => `- ${c}: ${SUBCATEGORIAS[c].join(", ")}`).join("\n");
  const foco =
    modo === "print"
      ? "A imagem é o print de um pedido de loja on-line (Shein, Shopee, Mercado Livre etc.). Liste cada roupa ou sapato comprado, uma entrada por item. Ignore bolsas, acessórios, bijuterias, cosméticos e itens que não sejam roupa ou sapato."
      : "A imagem é a foto de uma peça de roupa ou sapato (no cabide, esticada ou vestida). Descreva a peça principal; se houver mais de uma peça claramente separada, liste cada uma.";
  return `Você cataloga peças para um guarda-roupa digital brasileiro. ${foco}

Regras:
- Use só as categorias, cores, padrões, estações e ocasiões permitidas no esquema; escolha a cor mais próxima da cor principal.
- Subcategorias de referência:
${subs}
- Jaquetas, casacos e coletes vão em "blazer" (terceira peça). Macacão vai em "vestido".
- Estação: "calor" para tecidos leves e peças curtas, "frio" para lã, tricô e casacos pesados, "meia-estação" para peso intermediário, "todas" quando serve o ano todo.
- Ocasiões: marque todas em que a peça cabe com naturalidade. "Uniforme" só para peças de uniforme evidentes.
- Se não houver nenhuma roupa ou sapato na imagem, devolva a lista vazia.`;
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ erro: "A leitura por IA ainda não foi ativada." }, { status: 503 });
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ erro: "Entre na sua conta para usar a IA." }, { status: 401 });
  const { data: usuario, error: erroUsuario } = await createClient(SUPABASE_URL, SUPABASE_KEY).auth.getUser(token);
  if (erroUsuario || !usuario.user) return Response.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });

  let corpo: { modo?: string; imagem?: string };
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const modo = corpo.modo === "print" ? "print" : "peca";
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(corpo.imagem ?? "");
  if (!m || !TIPOS_IMAGEM.includes(m[1] as TipoImagem)) return Response.json({ erro: "Imagem inválida." }, { status: 400 });
  if ((m[2].length * 3) / 4 > MAX_BYTES) return Response.json({ erro: "Imagem grande demais." }, { status: 413 });

  const client = new Anthropic();
  try {
    const resposta = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA } },
      system: instrucoes(modo),
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: m[1] as TipoImagem, data: m[2] } },
            { type: "text", text: modo === "print" ? "Quais peças foram compradas neste pedido?" : "Que peça é esta?" },
          ],
        },
      ],
    });

    if (resposta.stop_reason === "refusal") return Response.json({ erro: "A IA não conseguiu ler esta imagem." }, { status: 422 });
    const texto = resposta.content.find((b) => b.type === "text");
    if (!texto || texto.type !== "text") return Response.json({ erro: "A IA não respondeu." }, { status: 502 });

    const lidas = (JSON.parse(texto.text) as { pecas: Omit<NovaPeca, "tipo_slot" | "status">[] }).pecas;
    const pecas: NovaPeca[] = lidas.map((p) => ({
      ...p,
      ocasioes: p.ocasioes.length ? p.ocasioes : ["Dia a dia"],
      tipo_slot: SLOT_DA_CATEGORIA[p.categoria],
      status: modo === "print" ? "a caminho" : "no guarda-roupa",
    }));
    return Response.json({ pecas });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ erro: "Muitas leituras agora. Tente em um minuto." }, { status: 429 });
    if (e instanceof Anthropic.APIError) {
      console.error("analisar: erro da API", e.status, e.message);
      return Response.json({ erro: "A IA está indisponível agora." }, { status: 502 });
    }
    if (e instanceof SyntaxError) return Response.json({ erro: "A IA respondeu num formato inesperado." }, { status: 502 });
    throw e;
  }
}
