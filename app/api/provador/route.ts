/* Provador de compras: parecer da IA (Gemini) sobre uma peça da lista de desejos.
   O aparelho já calculou, com o motor de regras, quantos looks a peça abre e quais peças do closet são parecidas;
   aqui a IA lê o closet inteiro (só os atributos, sem fotos), confirma as peças repetidas que o motor não pegou
   (ex.: "camisa de linho" × "camisa social" da mesma cor) e escreve um parecer curto para ajudar a decidir. */
import { autenticar, chamarGemini, textoDe } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

interface PecaResumo {
  id: string;
  nome: string;
  categoria: string;
  subcategoria: string;
  cor: string;
  padrao: string;
}

const ESQUEMA = {
  type: "OBJECT",
  required: ["veredito", "parecer", "similares"],
  propertyOrdering: ["veredito", "similares", "parecer"],
  properties: {
    veredito: { type: "STRING", enum: ["vale a compra", "combina pouco", "você já tem", "não combina"] },
    similares: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "ids das peças do closet que cumprem a mesma função da desejada (mesmo tipo e cor muito próxima). Vazio se não houver.",
    },
    parecer: { type: "STRING", description: "Até 2 frases curtas, em português, falando com a pessoa (você)." },
  },
};

const INSTRUCOES = `Você é consultora de imagem e ajuda a pessoa a decidir uma compra de roupa antes de finalizar o carrinho, olhando o closet que ela já tem.
Receberá a peça desejada, o closet (lista de peças com id) e as contas do motor de looks do app: quantos looks novos a peça abre e com quantas peças do closet ela combina.
- "similares": só peças que tornariam a compra repetida (mesmo tipo de peça e cor igual ou muito próxima, mesmo padrão). Uma calça preta não é repetida de uma calça jeans.
- "veredito": "você já tem" se houver peça repetida; "não combina" se abrir 0 looks; "vale a compra" se abrir vários looks com várias peças diferentes; senão "combina pouco".
- "parecer": direto e gentil, sem exagero, até 220 caracteres. Use os números do motor; diga com o que ela combina ou o que falta. Não invente peças.`;

export async function POST(req: Request) {
  const chave = process.env.GEMINI_API_KEY;
  if (!chave) return Response.json({ erro: "A análise de estilo ainda não foi ativada." }, { status: 503 });
  const negado = await autenticar(req);
  if (negado) return negado;

  let corpo: { desejo?: PecaResumo & { preco?: string }; closet?: PecaResumo[]; novos?: number; combinam?: number; parecidas?: string[] };
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const d = corpo.desejo;
  if (!d?.nome) return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  const closet = (corpo.closet ?? []).slice(0, 250);
  const linha = (p: PecaResumo) => `${p.id} | ${p.nome} | ${p.categoria} | ${p.subcategoria} | ${p.cor} | ${p.padrao}`.slice(0, 200);

  const texto = `Peça desejada: ${d.nome} | ${d.categoria} | ${d.subcategoria} | ${d.cor} | ${d.padrao}${d.preco ? ` | ${d.preco}` : ""}
Motor de looks: abre ${Number(corpo.novos) || 0} looks novos; combina com ${Number(corpo.combinam) || 0} peças do closet.
Parecidas pelo motor: ${(corpo.parecidas ?? []).join(", ") || "nenhuma"}
Closet (${closet.length} peças; id | nome | categoria | tipo | cor | padrão):
${closet.map(linha).join("\n") || "(vazio)"}`;

  const r = await chamarGemini(
    chave,
    JSON.stringify({
      systemInstruction: { parts: [{ text: INSTRUCOES }] },
      contents: [{ role: "user", parts: [{ text: texto }] }],
      generationConfig: { temperature: 0.3, responseMimeType: "application/json", responseSchema: ESQUEMA },
    }),
  );
  if ("erro" in r) return r.erro;
  try {
    const j = JSON.parse(textoDe(r.dados)) as { veredito?: string; parecer?: string; similares?: unknown[] };
    const ids = new Set(closet.map((p) => p.id));
    return Response.json({
      veredito: j.veredito,
      parecer: typeof j.parecer === "string" ? j.parecer.trim().slice(0, 320) : "",
      similares: (j.similares ?? []).filter((x): x is string => typeof x === "string" && ids.has(x)).slice(0, 4),
    });
  } catch {
    return Response.json({ erro: "A análise de estilo voltou num formato inesperado. Tente de novo." }, { status: 502 });
  }
}
