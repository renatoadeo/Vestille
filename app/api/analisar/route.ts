/* Lê uma foto de peça, o print de um pedido ou uma lista escrita ("1 blazer preto, 2 camisas brancas…")
   e devolve as peças com os atributos do Vestille.
   Usa o Google Gemini (plano gratuito do AI Studio) pela API REST. O modelo pode ser trocado pela variável GEMINI_MODEL.
   Só para quem está logado (o token do Supabase vem no cabeçalho Authorization), para não gastar a cota à toa.
   A chave fica só no servidor: variável GEMINI_API_KEY na Vercel. */
import { createClient } from "@supabase/supabase-js";
import { deduplicar, TIPOS_FOTO, type TipoFoto } from "@/lib/caixas";
import { expandir } from "@/lib/cadastroRapido";
import { CATEGORIAS, CORES, ESTACOES, OCASIOES, PADROES, SLOT_DA_CATEGORIA, SUBCATEGORIAS, type NovaPeca } from "@/lib/data";

export const runtime = "nodejs";
export const maxDuration = 60;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";

const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type TipoImagem = (typeof TIPOS_IMAGEM)[number];
const MAX_BYTES = 5 * 1024 * 1024;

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

/** Formato da resposta no padrão de "responseSchema" do Gemini. */
const ESQUEMA = {
  type: "OBJECT",
  required: ["tipo_foto", "pecas"],
  propertyOrdering: ["tipo_foto", "pecas"],
  properties: {
    tipo_foto: {
      type: "STRING",
      enum: TIPOS_FOTO,
      description:
        "'peça avulsa': uma peça (ou um par de sapatos) no cabide, esticada, no chão ou em foto de catálogo. 'peças separadas': várias peças lado a lado sem se tocar (kit, flat-lay, grade de loja). 'pessoa vestindo': alguém usando as roupas.",
    },
    pecas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes"],
        propertyOrdering: ["nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes", "principal", "caixa"],
        properties: {
          nome: { type: "STRING", description: "Nome curto em português, ex.: 'Camisa de linho bege'." },
          categoria: { type: "STRING", enum: CATEGORIAS },
          subcategoria: { type: "STRING", description: "Tipo da peça em português minúsculo, de preferência um dos exemplos dados." },
          cor: { type: "STRING", enum: Object.keys(CORES) },
          padrao: { type: "STRING", enum: PADROES },
          estacao: { type: "STRING", enum: ESTACOES },
          ocasioes: { type: "ARRAY", items: { type: "STRING", enum: OCASIOES } },
          principal: { type: "BOOLEAN", description: "true só para a peça em destaque da foto (a mais visível e inteira)." },
          caixa: {
            type: "ARRAY",
            items: { type: "INTEGER" },
            description: "Onde a peça inteira está na imagem, incluindo mangas, alças, gola e salto: [ymin, xmin, ymax, xmax], de 0 a 1000.",
          },
        },
      },
    },
  },
};

/** Lista escrita: cada item com a quantidade; sem caixa nem tipo de foto. */
const ESQUEMA_LISTA = {
  type: "OBJECT",
  required: ["pecas"],
  properties: {
    pecas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["quantidade", "nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes"],
        propertyOrdering: ["quantidade", "nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes"],
        properties: {
          quantidade: { type: "INTEGER", description: "Quantas peças iguais a pessoa disse ter (padrão 1)." },
          nome: { type: "STRING", description: "Nome curto no singular, em português, com tipo e cor, ex.: 'Camisa branca', 'Calça jeans reta azul'." },
          categoria: { type: "STRING", enum: CATEGORIAS },
          subcategoria: { type: "STRING", description: "Tipo da peça em português minúsculo, de preferência um dos exemplos dados." },
          cor: { type: "STRING", enum: Object.keys(CORES) },
          padrao: { type: "STRING", enum: PADROES },
          estacao: { type: "STRING", enum: ESTACOES },
          ocasioes: { type: "ARRAY", items: { type: "STRING", enum: OCASIOES } },
        },
      },
    },
  },
};

const INSTRUCOES_LISTA = () => `Você cataloga peças para um guarda-roupa digital brasileiro. A pessoa escreveu ou ditou, em linguagem natural, as roupas e sapatos que tem.
Separe cada item mencionado numa entrada, com a quantidade dita ("duas camisas brancas" = quantidade 2, nome "Camisa branca").
Regras:
- Use só as categorias, cores, padrões, estações e ocasiões permitidas no esquema; escolha a cor mais próxima da dita. Se a cor não foi dita, use a mais comum para a peça (jeans = azul).
- Subcategorias de referência:
${CATEGORIAS.map((c) => `- ${c}: ${SUBCATEGORIAS[c].join(", ")}`).join("\n")}
- Jaquetas, casacos e coletes vão em "blazer". Macacão vai em "vestido".
- Estação: "calor" para tecidos leves e peças curtas, "frio" para lã, tricô e casacos pesados, "meia-estação" para peso intermediário, "todas" quando serve o ano todo.
- Ocasiões: se a pessoa disse para que usa, respeite; senão marque as ocasiões em que a peça cabe com naturalidade.
- Ignore bolsas, bijuterias, acessórios, cosméticos e o que não for roupa ou sapato. Não invente peças que não foram ditas.
- Se o texto não citar nenhuma roupa ou sapato, devolva a lista vazia.`;

function instrucoes(modo: "peca" | "print") {
  const subs = CATEGORIAS.map((c) => `- ${c}: ${SUBCATEGORIAS[c].join(", ")}`).join("\n");
  const foco =
    modo === "print"
      ? "A imagem é o print de um pedido de loja on-line (Shein, Shopee, Mercado Livre etc.). Liste cada roupa ou sapato comprado, uma entrada por item. Ignore bolsas, acessórios, bijuterias, cosméticos e itens que não sejam roupa ou sapato."
      : `A imagem é a foto de roupa ou sapato. Primeiro classifique em "tipo_foto":
- "peça avulsa": uma peça só (no cabide, esticada, no chão, foto de catálogo ou de loja). Um par de sapatos é UMA peça. Devolva exatamente uma entrada.
- "peças separadas": várias peças claramente separadas, lado a lado, sem se sobrepor (kit, flat-lay, grade de produtos). Devolva uma entrada por peça.
- "pessoa vestindo": alguém usando a roupa (modelo, selfie, espelho). Liste as peças visíveis, mas marque "principal": true na peça em destaque (em geral a de cima, ou o vestido).
Nunca repita a mesma peça: cada peça física aparece uma vez só, mesmo que pareça em dois lugares (reflexo, detalhe ampliado, foto repetida na grade).
Para cada peça, preencha "caixa" com a área da peça inteira, com folga: inclua mangas, alças, gola, barra e salto. Ignore bolsas, bijuterias, acessórios e peças quase todas cortadas pela borda.`;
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

type RespostaGemini = {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

/** Confere os valores devolvidos contra as listas do app (o Gemini às vezes foge do enum). */
type Lida = Omit<NovaPeca, "tipo_slot" | "status"> & { caixa?: number[]; principal?: boolean };

function limpar(p: Record<string, unknown>): Lida | null {
  const categoria = CATEGORIAS.find((c) => c === p.categoria);
  if (!categoria) return null;
  const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const cor = txt(p.cor).toLowerCase();
  return {
    nome: txt(p.nome) || "Nova peça",
    categoria,
    subcategoria: txt(p.subcategoria).toLowerCase() || SUBCATEGORIAS[categoria][0],
    cor: cor in CORES ? cor : "preto",
    padrao: PADROES.find((x) => x === p.padrao) ?? "liso",
    estacao: ESTACOES.find((x) => x === p.estacao) ?? "todas",
    ocasioes: Array.isArray(p.ocasioes) ? OCASIOES.filter((o) => (p.ocasioes as unknown[]).includes(o)) : [],
    ...(p.principal === true ? { principal: true } : {}),
    ...(Array.isArray(p.caixa) && p.caixa.length === 4 && p.caixa.every((v) => typeof v === "number") ? { caixa: p.caixa as number[] } : {}),
  };
}

export async function POST(req: Request) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) {
    return Response.json({ erro: "A leitura por IA ainda não foi ativada." }, { status: 503 });
  }

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ erro: "Entre na sua conta para usar a IA." }, { status: 401 });
  const { data: usuario, error: erroUsuario } = await createClient(SUPABASE_URL, SUPABASE_KEY).auth.getUser(token);
  if (erroUsuario || !usuario.user) return Response.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });

  let corpo: { modo?: string; imagem?: string; texto?: string };
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  if (corpo.modo === "lista") return lerLista(chave, corpo.texto);
  const modo = corpo.modo === "print" ? "print" : "peca";
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(corpo.imagem ?? "");
  if (!m || !TIPOS_IMAGEM.includes(m[1] as TipoImagem)) return Response.json({ erro: "Imagem inválida." }, { status: 400 });
  if ((m[2].length * 3) / 4 > MAX_BYTES) return Response.json({ erro: "Imagem grande demais." }, { status: 413 });

  const pedido = JSON.stringify({
    systemInstruction: { parts: [{ text: instrucoes(modo) }] },
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: m[1], data: m[2] } },
          { text: modo === "print" ? "Quais peças foram compradas neste pedido?" : "Que peça é esta?" },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: ESQUEMA },
  });

  const r = await chamarGemini(chave, pedido);
  if ("erro" in r) return r.erro;
  const dados = r.dados;
  if (dados.promptFeedback?.blockReason) return Response.json({ erro: "A IA não conseguiu ler esta imagem." }, { status: 422 });

  const texto = dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  let lidas: Record<string, unknown>[];
  let tipo: TipoFoto | undefined;
  try {
    const j = JSON.parse(texto) as { pecas?: Record<string, unknown>[]; tipo_foto?: string };
    lidas = j.pecas ?? [];
    tipo = TIPOS_FOTO.find((t) => t === j.tipo_foto);
  } catch {
    console.error("analisar: resposta fora do formato", dados.candidates?.[0]?.finishReason, texto.slice(0, 200));
    return Response.json({ erro: "A IA respondeu num formato inesperado." }, { status: 502 });
  }

  const validas = lidas.map(limpar).filter((p): p is Lida => !!p);
  // A mesma peça listada duas ou três vezes vira uma só (num print, duas unidades iguais podem ser compras de verdade)
  const unicas = modo === "peca" ? deduplicar(validas) : validas;
  const pecas: (NovaPeca & { caixa?: number[]; principal?: boolean })[] = unicas.map(({ caixa, principal, ...p }) => ({
      ...p,
      // A caixa só serve para recortar fotos; no print a imagem é da loja
      ...(modo === "peca" && caixa ? { caixa } : {}),
      ...(modo === "peca" && principal ? { principal } : {}),
      ocasioes: p.ocasioes.length ? p.ocasioes : ["Dia a dia"],
      tipo_slot: SLOT_DA_CATEGORIA[p.categoria],
      status: modo === "print" ? "a caminho" : "no guarda-roupa",
    }));
  return Response.json({ pecas, ...(modo === "peca" && tipo ? { tipo } : {}) });
}

/** Tenta os modelos em ordem até um responder. */
async function chamarGemini(chave: string, pedido: string): Promise<{ dados: RespostaGemini } | { erro: Response }> {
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
  if (ultimoStatus === 429) return { erro: Response.json({ erro: "Limite gratuito da IA atingido. Tente em um minuto." }, { status: 429 }) };
  if (ultimoStatus === 504) return { erro: Response.json({ erro: "A IA demorou demais. Tente de novo." }, { status: 504 }) };
  return { erro: Response.json({ erro: "A IA está indisponível agora." }, { status: 502 }) };
}

/** Lista escrita ou ditada: devolve uma peça por unidade (quantidade 2 vira dois cartões). */
async function lerLista(chave: string, texto: unknown) {
  const t = typeof texto === "string" ? texto.trim() : "";
  if (!t) return Response.json({ erro: "Escreva ao menos uma peça." }, { status: 400 });
  if (t.length > 2000) return Response.json({ erro: "Lista longa demais. Divida em partes de até 2.000 letras." }, { status: 413 });
  const pedido = JSON.stringify({
    systemInstruction: { parts: [{ text: INSTRUCOES_LISTA() }] },
    contents: [{ role: "user", parts: [{ text: t }] }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: ESQUEMA_LISTA },
  });
  const r = await chamarGemini(chave, pedido);
  if ("erro" in r) return r.erro;
  const textoIA = r.dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  let lidas: Record<string, unknown>[];
  try {
    lidas = (JSON.parse(textoIA) as { pecas?: Record<string, unknown>[] }).pecas ?? [];
  } catch {
    console.error("lista: resposta fora do formato", textoIA.slice(0, 200));
    return Response.json({ erro: "A IA respondeu num formato inesperado." }, { status: 502 });
  }
  const itens = lidas.flatMap((bruta) => {
    const p = limpar(bruta);
    if (!p) return [];
    const { caixa: _c, principal: _p, ...dados } = p;
    const q = typeof bruta.quantidade === "number" ? Math.round(bruta.quantidade) : 1;
    return [
      {
        quantidade: Math.min(10, Math.max(1, q)),
        peca: {
          ...dados,
          ocasioes: dados.ocasioes.length ? dados.ocasioes : ["Dia a dia"],
          tipo_slot: SLOT_DA_CATEGORIA[dados.categoria],
          status: "no guarda-roupa" as const,
        },
      },
    ];
  });
  return Response.json({ pecas: expandir(itens) });
}
