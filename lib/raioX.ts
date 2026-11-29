/* Raio-X do guarda-roupa: paleta real, versatilidade de cada peça, peças paradas e cobertura por ocasião.
   Tudo é calculado com o mesmo motor de regras que monta os looks. */
import { CORES, OCASIOES, type Ocasiao, type Peca, type RegraUsuaria } from "./data";
import { looksValidos, type Look } from "./motor";

export interface FatiaCor {
  cor: string;
  hex: string;
  neutra: boolean;
  qtd: number;
  pct: number;
}

export interface RaioX {
  total: number;
  paleta: FatiaCor[];
  /** Fração de peças em cores neutras (0 a 1). */
  neutras: number;
  /** Looks válidos em que cada peça entra. */
  looksPorPeca: Map<string, number>;
  /** Roupas (sem sapatos) que entram em mais combinações. */
  versateis: { peca: Peca; looks: number }[];
  /** Sapato que combina com mais combinações de roupa. */
  sapatoCuringa: { peca: Peca; looks: number } | null;
  /** Peças que não formam nenhum look válido com o que existe hoje. */
  semPar: Peca[];
  /** Formam looks, mas não aparecem em nenhum look salvo nem no planejamento da semana. */
  esquecidas: Peca[];
  /** Quantos looks diferentes cada ocasião tem. */
  ocasioes: { ocasiao: Ocasiao; looks: number }[];
  totalLooks: number;
}

const chave = (l: Look) => [l.palco.top, l.palco.bot, l.palco.bl].map((p) => p?.id ?? "").join("-");

export function raioX(pecas: Peca[], regras: RegraUsuaria[], usadas: Set<string>): RaioX {
  const total = pecas.length;

  // Paleta: quantas peças de cada cor, da mais frequente para a menos.
  const porCor = new Map<string, number>();
  pecas.forEach((p) => porCor.set(p.cor, (porCor.get(p.cor) ?? 0) + 1));
  const paleta = [...porCor.entries()]
    .map(([cor, qtd]) => ({ cor, qtd, hex: CORES[cor]?.hex ?? "#999", neutra: !!CORES[cor]?.neutra, pct: total ? qtd / total : 0 }))
    .sort((a, b) => b.qtd - a.qtd);
  const neutras = total ? pecas.filter((p) => CORES[p.cor]?.neutra).length / total : 0;

  // Combinações de roupa (cada uma já vem com o melhor sapato e as ocasiões em que funciona).
  const looks = looksValidos(pecas, regras);
  const looksPorPeca = new Map<string, number>();
  for (const l of looks) for (const p of [l.palco.top, l.palco.bot, l.palco.bl]) if (p) looksPorPeca.set(p.id, (looksPorPeca.get(p.id) ?? 0) + 1);
  // Sapatos: em quantas combinações cada um pode entrar (não só quando é o primeiro sugerido).
  for (const s of pecas.filter((p) => p.tipo_slot === "shoe")) looksPorPeca.set(s.id, looksValidos(pecas, regras, { com: s }).length);

  const ranking = pecas
    .map((peca) => ({ peca, looks: looksPorPeca.get(peca.id) ?? 0 }))
    .filter((v) => v.looks > 0)
    .sort((a, b) => b.looks - a.looks);
  const versateis = ranking.filter((v) => v.peca.tipo_slot !== "shoe").slice(0, 6);
  const sapatoCuringa = ranking.find((v) => v.peca.tipo_slot === "shoe") ?? null;
  const semPar = pecas.filter((p) => !looksPorPeca.get(p.id));
  const esquecidas = pecas.filter((p) => looksPorPeca.get(p.id) && !usadas.has(p.id));

  const unicos = new Map(looks.map((l) => [chave(l), l]));
  const ocasioes = OCASIOES.map((ocasiao) => ({ ocasiao, looks: [...unicos.values()].filter((l) => l.ocasioes.includes(ocasiao)).length }));

  return { total, paleta, neutras, looksPorPeca, versateis, sapatoCuringa, semPar, esquecidas, ocasioes, totalLooks: unicos.size };
}
