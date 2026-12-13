import type { Peca } from "./data";

/* Custo por uso: preço pago dividido pelas vezes que a peça foi usada.
   Peça sem preço fica de fora; peça com preço e nenhum uso ainda não amortizou nada (encalhada). */

export interface LinhaCusto {
  peca: Peca;
  preco: number;
  usos: number;
  /** preco / usos; null quando ainda não houve uso. */
  custo: number | null;
}

export interface ResumoCusto {
  /** Com preço e pelo menos um uso, do menor custo por uso para o maior (sem as encalhadas). */
  amortizadas: LinhaCusto[];
  /** Com preço e nenhum uso (da mais cara para a mais barata), depois as que custam mais que o dobro da média por uso. */
  encalhadas: LinhaCusto[];
  semPreco: Peca[];
  investido: number;
  usos: number;
  /** Média do closet: total investido nas peças usadas / usos delas. */
  custoMedio: number | null;
}

export const formatarReais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

/** Lê um preço digitado ("89,90", "R$ 1.299,00", "89.9") em número; vazio ou inválido vira null. */
export function lerPreco(texto: string): number | null {
  let t = texto.replace(/[^\d,.]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function custoPorUso(pecas: Peca[]): ResumoCusto {
  const comPreco: LinhaCusto[] = [];
  const semPreco: Peca[] = [];
  for (const p of pecas) {
    if (p.status === "a caminho") continue;
    if (p.preco_pago == null || !(p.preco_pago > 0)) {
      semPreco.push(p);
      continue;
    }
    const usos = Math.max(0, p.vezes_usada ?? 0);
    comPreco.push({ peca: p, preco: p.preco_pago, usos, custo: usos ? p.preco_pago / usos : null });
  }
  const usadas = comPreco.filter((l) => l.custo != null).sort((a, b) => a.custo! - b.custo! || b.usos - a.usos);
  const investidoUsadas = usadas.reduce((s, l) => s + l.preco, 0);
  const usos = usadas.reduce((s, l) => s + l.usos, 0);
  const custoMedio = usos ? investidoUsadas / usos : null;
  // Encalhadas: nunca usadas (da mais cara para a mais barata) e, com base para comparar (3+ peças usadas),
  // as que ainda custam mais que o dobro da média do closet por uso.
  const limite = custoMedio != null && usadas.length >= 3 ? custoMedio * 2 : Infinity;
  const caras = usadas.filter((l) => l.custo! > limite).sort((a, b) => b.custo! - a.custo!);
  const nunca = comPreco.filter((l) => l.custo == null).sort((a, b) => b.preco - a.preco);
  return {
    amortizadas: usadas.filter((l) => l.custo! <= limite),
    encalhadas: [...nunca, ...caras],
    semPreco,
    investido: comPreco.reduce((s, l) => s + l.preco, 0),
    usos,
    custoMedio,
  };
}
