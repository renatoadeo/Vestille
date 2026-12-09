/* Lê uma foto de peça, o print de um pedido, o print de um carrinho/vitrine (lista de desejos) ou uma lista escrita ("1 blazer preto, 2 camisas brancas…")
   e devolve as peças com os atributos do Vestille.
   Usa o Google Gemini (plano gratuito do AI Studio) pela API REST. O modelo pode ser trocado pela variável GEMINI_MODEL.
   Só para quem está logado (o token do Supabase vem no cabeçalho Authorization), para não gastar a cota à toa.
   A chave fica só no servidor: variável GEMINI_API_KEY na Vercel. */
import { autenticar, CAMPOS_PECA, chamarGemini, limpar, SUBCATEGORIAS_TEXTO, textoDe, type Lida } from "@/lib/gemini";
import { deduplicar, TIPOS_FOTO, type TipoFoto } from "@/lib/caixas";
import { expandir } from "@/lib/cadastroRapido";
import { CATEGORIAS, CORES, ESTACOES, LOJAS, normalizarLoja, OCASIOES, PADROES, SLOT_DA_CATEGORIA, SUBCATEGORIAS, type NovaPeca } from "@/lib/data";

export const runtime = "nodejs";
export const maxDuration = 60;


const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type TipoImagem = (typeof TIPOS_IMAGEM)[number];
const MAX_BYTES = 5 * 1024 * 1024;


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
- Bolsas entram em "bolsa". Ignore bijuterias, outros acessórios, cosméticos e o que não for roupa, sapato ou bolsa. Não invente peças que não foram ditas.
- Se o texto não citar nenhuma roupa ou sapato, devolva a lista vazia.`;

function instrucoes(modo: "peca" | "print") {
  const subs = CATEGORIAS.map((c) => `- ${c}: ${SUBCATEGORIAS[c].join(", ")}`).join("\n");
  const foco =
    modo === "print"
      ? "A imagem é o print de um pedido de loja on-line (Shein, Shopee, Mercado Livre etc.). Liste cada roupa, sapato ou bolsa comprada, uma entrada por item (bolsa vai em \"bolsa\"). Ignore acessórios, bijuterias, cosméticos e itens que não sejam roupa, sapato ou bolsa."
      : `A imagem é a foto de roupa ou sapato. Primeiro classifique em "tipo_foto":
- "peça avulsa": uma peça só (no cabide, esticada, no chão, foto de catálogo ou de loja). Um par de sapatos é UMA peça. Devolva exatamente uma entrada.
- "peças separadas": várias peças claramente separadas, lado a lado, sem se sobrepor (kit, flat-lay, grade de produtos). Devolva uma entrada por peça.
- "pessoa vestindo": alguém usando a roupa (modelo, selfie, espelho). Liste as peças visíveis, mas marque "principal": true na peça em destaque (em geral a de cima, ou o vestido).
Nunca repita a mesma peça: cada peça física aparece uma vez só, mesmo que pareça em dois lugares (reflexo, detalhe ampliado, foto repetida na grade).
Para cada peça, preencha "caixa" com a área da peça inteira, com folga: inclua mangas, alças, gola, barra e salto. Bolsa entra em "bolsa", com alça na caixa. Ignore bijuterias, outros acessórios e peças quase todas cortadas pela borda.`;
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
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) {
    return Response.json({ erro: "A leitura automática ainda não foi ativada." }, { status: 503 });
  }

  const negado = await autenticar(req);
  if (negado) return negado;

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
  if (corpo.modo === "carrinho") return lerCarrinho(chave, m[1], m[2]);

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
  if (dados.promptFeedback?.blockReason) return Response.json({ erro: "A leitura automática não conseguiu ler esta imagem." }, { status: 422 });

  const texto = dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  let lidas: Record<string, unknown>[];
  let tipo: TipoFoto | undefined;
  try {
    const j = JSON.parse(texto) as { pecas?: Record<string, unknown>[]; tipo_foto?: string };
    lidas = j.pecas ?? [];
    tipo = TIPOS_FOTO.find((t) => t === j.tipo_foto);
  } catch {
    console.error("analisar: resposta fora do formato", dados.candidates?.[0]?.finishReason, texto.slice(0, 200));
    return Response.json({ erro: "A leitura automática voltou num formato inesperado. Tente de novo." }, { status: 502 });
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
    return Response.json({ erro: "A leitura automática voltou num formato inesperado. Tente de novo." }, { status: 502 });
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

/* ---------- Print do carrinho ou da vitrine da loja (lista de desejos) ---------- */

const ESQUEMA_CARRINHO = {
  type: "OBJECT",
  required: ["pecas"],
  properties: {
    loja: { type: "STRING", enum: LOJAS, description: "Loja do print só se o nome ou o logotipo aparecer; senão 'Outra loja'." },
    pecas: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes", "caixa"],
        propertyOrdering: ["nome", "categoria", "subcategoria", "cor", "padrao", "estacao", "ocasioes", "preco", "caixa"],
        properties: {
          ...CAMPOS_PECA,
          preco: { type: "STRING", description: "Preço do item como aparece no print, ex.: 'R$ 59,90'. Vazio se não aparecer." },
          caixa: {
            type: "ARRAY",
            items: { type: "INTEGER" },
            description: "Onde está a FOTO do produto (a miniatura), sem o texto ao lado: [ymin, xmin, ymax, xmax], de 0 a 1000.",
          },
        },
      },
    },
  },
};

const INSTRUCOES_CARRINHO = () => `Você ajuda a decidir compras de roupa. A imagem é o print de um carrinho, de uma lista de favoritos ou da vitrine de uma loja on-line (Shein, Shopee, Mercado Livre etc.).
Liste cada roupa ou sapato que aparece com foto, uma entrada por produto, na ordem em que aparecem (de cima para baixo, da esquerda para a direita).
Regras:
- "caixa" é a área da miniatura do produto (só a foto, sem o nome, o preço ou os botões). Seja preciso: ela vai ser recortada.
- "nome": curto, em português, com tipo e cor (não copie o título enorme da loja).
- "preco": o preço que aparece junto do item, no formato "R$ 59,90".
- "loja": só diga Shopee, Shein ou Mercado Livre se o nome ou o logotipo da loja aparecer no print; na dúvida, "Outra loja".
- Use só as categorias, cores, padrões, estações e ocasiões permitidas no esquema; escolha a cor mais próxima da cor principal.
- Subcategorias de referência:
${SUBCATEGORIAS_TEXTO()}
- Jaquetas, casacos e coletes vão em "blazer". Macacão vai em "vestido".
- Bolsas entram em "bolsa". Ignore bijuterias, outros acessórios, cosméticos, banners, anúncios e produtos cortados pela borda.
- Se não houver nenhuma roupa ou sapato, devolva a lista vazia.`;

async function lerCarrinho(chave: string, mime: string, dados: string) {
  const pedido = JSON.stringify({
    systemInstruction: { parts: [{ text: INSTRUCOES_CARRINHO() }] },
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: mime, data: dados } }, { text: "Quais roupas e sapatos estão neste print?" }] }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: ESQUEMA_CARRINHO },
  });
  const r = await chamarGemini(chave, pedido);
  if ("erro" in r) return r.erro;
  if (r.dados.promptFeedback?.blockReason) return Response.json({ erro: "A leitura automática não conseguiu ler este print." }, { status: 422 });
  const texto = textoDe(r.dados);
  let j: { loja?: string; pecas?: Record<string, unknown>[] };
  try {
    j = JSON.parse(texto);
  } catch {
    console.error("carrinho: resposta fora do formato", texto.slice(0, 200));
    return Response.json({ erro: "A leitura automática voltou num formato inesperado. Tente de novo." }, { status: 502 });
  }
  const loja = normalizarLoja(j.loja);
  const pecas = (j.pecas ?? []).flatMap((bruta) => {
    const p = limpar(bruta);
    if (!p) return [];
    const { principal: _p, ...dadosPeca } = p;
    const preco = typeof bruta.preco === "string" ? bruta.preco.trim().slice(0, 30) : "";
    return [
      {
        ...dadosPeca,
        ocasioes: p.ocasioes.length ? p.ocasioes : ["Dia a dia"],
        tipo_slot: SLOT_DA_CATEGORIA[p.categoria],
        status: "no guarda-roupa" as const,
        preco,
      },
    ];
  });
  return Response.json({ pecas, loja });
}
