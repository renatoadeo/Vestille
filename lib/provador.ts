/* Provador de compras: cruza uma peça desejada com o closet da pessoa usando o motor de regras.
   - looks novos: combinações válidas (já com sapato) que só existem com a peça nova;
   - até 3 combinações prontas, variadas, com as peças reais do closet;
   - alerta de peça repetida: o mesmo tipo de peça, na mesma família de cor e no mesmo padrão.
   Roda no aparelho, na hora, e funciona sem conta. A IA (rota /api/provador) só escreve o parecer e confere as parecidas. */
import type { Desejo, Peca, RegraUsuaria } from "./data";
import { desenhoDaPeca } from "./ilustracao";
import { familia, looksValidos, variar, type Look } from "./motor";

export interface Parecida {
  peca: Peca;
  /** "igual": mesmo tipo, mesma cor e mesmo padrão. "parecida": mesmo tipo e mesma família de cor. */
  grau: "igual" | "parecida";
}

export interface Analise {
  /** Looks com a peça nova que o closet não montaria sem ela. */
  novos: number;
  /** Peças do closet que aparecem em algum desses looks. */
  combinam: number;
  /** Até 3 looks prontos para mostrar. */
  combinacoes: Look[];
  parecidas: Parecida[];
  veredito: Veredito;
}

export type Veredito = "vale a compra" | "combina pouco" | "você já tem" | "não combina";

export const ROTULO_VEREDITO: Record<Veredito, string> = {
  "vale a compra": "Vale a compra",
  "combina pouco": "Combina pouco",
  "você já tem": "Você já tem",
  "não combina": "Não combina",
};

/** Peças do closet parecidas com a desejada, as mais parecidas primeiro. */
export function parecidas(d: Peca, closet: Peca[]): Parecida[] {
  const desenho = desenhoDaPeca(d);
  const fam = familia(d);
  return closet
    .filter((p) => p.categoria === d.categoria && desenhoDaPeca(p) === desenho && familia(p) === fam)
    .map((p): Parecida => ({ peca: p, grau: p.cor === d.cor && p.padrao === d.padrao ? "igual" : "parecida" }))
    .sort((a, b) => (a.grau === b.grau ? 0 : a.grau === "igual" ? -1 : 1));
}

export function analisarDesejo(d: Desejo, closet: Peca[], regras: RegraUsuaria[]): Analise {
  // A peça entra no motor como se já estivesse no closet
  const nova: Peca = { ...d, status: "no guarda-roupa" };
  const looks = looksValidos([...closet, nova], regras, { com: nova });
  const usadas = new Set<string>();
  for (const l of looks) for (const p of [l.palco.top, l.palco.bot, l.palco.bl, l.palco.shoe]) if (p && p.id !== nova.id) usadas.add(p.id);
  const iguais = parecidas(d, closet);
  const novos = looks.length;
  const veredito: Veredito =
    iguais.some((x) => x.grau === "igual") ? "você já tem" : novos === 0 ? "não combina" : novos >= 4 && usadas.size >= 3 ? "vale a compra" : "combina pouco";
  return { novos, combinam: usadas.size, combinacoes: variar(looks, 3), parecidas: iguais, veredito };
}

/** Frase curta do veredito, usada enquanto a IA não responde (ou sem conta). */
export function resumoDaAnalise(a: Analise, d: Peca): string {
  if (a.veredito === "você já tem") return `Você já tem ${a.parecidas[0].peca.nome.toLowerCase()}, quase igual. Talvez não precise de outra.`;
  if (a.veredito === "não combina")
    return d.tipo_slot === "shoe"
      ? "Nenhum look do seu closet pede este sapato. Confira as ocasiões dele ou pense em outra cor."
      : "Com o que você tem hoje, ela não fecha nenhum look. Ela pediria outras compras junto.";
  const parte = a.combinam === 1 ? "1 peça" : `${a.combinam} peças`;
  if (a.veredito === "vale a compra") return `Conversa com ${parte} do seu closet e abre ${a.novos} looks novos.`;
  return `Abre ${a.novos} ${a.novos === 1 ? "look" : "looks"} com ${parte} do seu closet. Pouco uso para uma compra nova.`;
}
