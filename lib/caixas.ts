/* Contas com as caixas que o Gemini devolve para cada peça. Sem DOM: roda no servidor, no navegador e nos testes.
   Caixa = [ymin, xmin, ymax, xmax], normalizada de 0 a 1000. */

export type Caixa = [number, number, number, number];

/** Como a IA classifica a foto: decide se ela vira um cartão ou vários. */
export const TIPOS_FOTO = ["peça avulsa", "peças separadas", "pessoa vestindo"] as const;
export type TipoFoto = (typeof TIPOS_FOTO)[number];

/** Margem de respiro em volta da peça antes de recortar (fração do lado da caixa, de cada lado). */
export const FOLGA = 0.14;

const limitar = (v: number) => Math.min(1000, Math.max(0, v));

/** A caixa é útil se tiver tamanho razoável e não for a foto inteira. */
export function caixaValida(c: unknown): c is Caixa {
  if (!Array.isArray(c) || c.length !== 4 || !c.every((v) => typeof v === "number" && isFinite(v))) return false;
  const [y0, x0, y1, x1] = c as number[];
  return y1 > y0 && x1 > x0 && areaCaixa(c as Caixa) > 0.01;
}

/** Área da caixa como fração da foto (0 a 1). */
export function areaCaixa([y0, x0, y1, x1]: Caixa): number {
  return (Math.max(0, limitar(y1) - limitar(y0)) * Math.max(0, limitar(x1) - limitar(x0))) / 1e6;
}

function intersecao(a: Caixa, b: Caixa): number {
  const h = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const w = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return h > 0 && w > 0 ? (h * w) / 1e6 : 0;
}

/** Intersecção sobre união. */
export function iou(a: Caixa, b: Caixa): number {
  const i = intersecao(a, b);
  const u = areaCaixa(a) + areaCaixa(b) - i;
  return u > 0 ? i / u : 0;
}

/** Quanto da caixa menor está dentro da outra (1 = uma dentro da outra). */
export function sobreposicao(a: Caixa, b: Caixa): number {
  const menor = Math.min(areaCaixa(a), areaCaixa(b));
  return menor > 0 ? intersecao(a, b) / menor : 0;
}

/** Aumenta a caixa em `folga` do lado dela, para cada lado, sem passar da foto. */
export function comFolga([y0, x0, y1, x1]: Caixa, folga = FOLGA): Caixa {
  const fy = (y1 - y0) * folga, fx = (x1 - x0) * folga;
  return [limitar(y0 - fy), limitar(x0 - fx), limitar(y1 + fy), limitar(x1 + fx)];
}

/** Peças estão "claramente separadas" (kit, flat-lay, grade de loja) quando nenhuma caixa entra muito na outra.
   Numa pessoa vestida, a jaqueta cobre o top e as caixas se sobrepõem. */
export function pecasSeparadas(caixas: Caixa[], limite = 0.25): boolean {
  for (let i = 0; i < caixas.length; i++)
    for (let j = i + 1; j < caixas.length; j++) if (sobreposicao(caixas[i], caixas[j]) > limite) return false;
  return true;
}

type Comparavel = { categoria: string; cor: string; subcategoria?: string; caixa?: number[] };

/** A mesma peça listada duas vezes pela IA: caixas quase iguais (IoU > 0,5) com mesma categoria e cor,
   ou caixas praticamente idênticas (IoU > 0,8) com a mesma categoria, ou sem caixa e com os mesmos atributos. */
export function mesmaPeca(a: Comparavel, b: Comparavel): boolean {
  if (a.categoria !== b.categoria) return false;
  const ca = caixaValida(a.caixa) ? a.caixa : null;
  const cb = caixaValida(b.caixa) ? b.caixa : null;
  if (ca && cb) {
    const v = iou(ca, cb);
    return v > 0.8 || (v > 0.5 && a.cor === b.cor);
  }
  return !ca && !cb && a.cor === b.cor && (a.subcategoria ?? "") === (b.subcategoria ?? "");
}

/** Tira as repetições, mantendo a primeira ocorrência de cada peça. */
export function deduplicar<T extends Comparavel>(pecas: T[]): T[] {
  const fica: T[] = [];
  for (const p of pecas) if (!fica.some((q) => mesmaPeca(p, q))) fica.push(p);
  return fica;
}

/** O que fazer com uma foto depois da leitura da IA. */
export interface Plano<T> {
  /** Um cartão por item: a peça lida (ou null, se a IA não leu nada) e a caixa para recortar (null = foto inteira). */
  cartoes: { peca: T | null; caixa: Caixa | null }[];
  aviso?: string;
}

/** Uma peça só que ocupa até esta fração da foto é recortada pela caixa (um sapato no canto, por exemplo). */
const AREA_PARA_RECORTAR = 0.45;

/** Decide quantos cartões a foto vira e onde recortar:
   - só divide em vários quando as peças estão claramente separadas (kit, flat-lay, grade) e não é uma pessoa vestindo;
   - pessoa vestindo um conjunto: um cartão só, da peça principal, com a foto inteira (nada de fatiar o corpo);
   - repetições da mesma peça saem antes de tudo. */
export function planejarRecorte<T extends Comparavel & { principal?: boolean }>(lidas: T[], tipo?: TipoFoto): Plano<T> {
  const pecas = deduplicar(lidas);
  if (!pecas.length) return { cartoes: [{ peca: null, caixa: null }] };

  const caixas = pecas.map((p) => (caixaValida(p.caixa) ? (p.caixa as Caixa) : null));
  const todas = caixas.every((c): c is Caixa => !!c);
  if (pecas.length > 1 && tipo !== "pessoa vestindo" && todas && pecasSeparadas(caixas as Caixa[]))
    return { cartoes: pecas.map((peca, i) => ({ peca, caixa: caixas[i] })) };

  const i = Math.max(0, pecas.findIndex((p) => p.principal));
  const caixa = caixas[i];
  const recortar = pecas.length === 1 && tipo !== "pessoa vestindo" && !!caixa && areaCaixa(caixa) < AREA_PARA_RECORTAR;
  return {
    cartoes: [{ peca: pecas[i], caixa: recortar ? caixa : null }],
    aviso:
      pecas.length > 1
        ? `Foto com ${tipo === "pessoa vestindo" ? "alguém vestindo um conjunto" : "peças juntas"}: cadastrei só a peça principal, sem cortar a foto. Para as outras, mande uma foto de cada.`
        : undefined,
  };
}
