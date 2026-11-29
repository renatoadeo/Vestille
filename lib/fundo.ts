/* Contas de pixel da remoção de fundo, sem DOM (rodam no navegador e nos testes).
   - analisarBorda: diz se a foto já tem fundo claro e uniforme (foto de catálogo ou de loja);
   - preencherFundo: nesse caso, apaga o fundo com flood-fill a partir das bordas, sem entrar na peça,
     o que preserva detalhes brancos, nude e listrados que o removedor neural às vezes fura;
   - fecharFuros: tampa buracos pequenos no meio da peça deixados pelo removedor neural;
   - manterFoco: num recorte de kit, descarta pedaços de peças vizinhas que entraram pela margem.
   Máscara = Float32Array com 1 para peça e 0 para fundo. */

export type Rgb = [number, number, number];

export interface Borda {
  /** Fundo claro e uniforme: dá para usar o flood-fill. */
  limpo: boolean;
  cor: Rgb;
  /** Tolerância de cor do flood-fill (diferença máxima por canal). */
  tolerancia: number;
  /** Fração das bordas com a cor do fundo. */
  uniformidade: number;
}

const dif = (d: ArrayLike<number>, i: number, c: Rgb) =>
  Math.max(Math.abs(d[i] - c[0]), Math.abs(d[i + 1] - c[1]), Math.abs(d[i + 2] - c[2]));

const mediana = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Olha a faixa externa da foto (2% de cada lado). */
export function analisarBorda(d: ArrayLike<number>, w: number, h: number): Borda {
  const faixa = Math.max(2, Math.round(Math.min(w, h) * 0.02));
  const passo = Math.max(1, Math.floor((w + h) / 600));
  const r: number[] = [], g: number[] = [], b: number[] = [], idx: number[] = [];
  const amostra = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    r.push(d[i]); g.push(d[i + 1]); b.push(d[i + 2]); idx.push(i);
  };
  for (let y = 0; y < h; y += passo)
    for (let x = 0; x < w; x += passo) if (y < faixa || y >= h - faixa || x < faixa || x >= w - faixa) amostra(x, y);

  const cor: Rgb = [mediana(r), mediana(g), mediana(b)];
  // Desvio típico do fundo (ruído de JPEG, leve gradiente de luz)
  const difs = idx.map((i) => dif(d, i, cor));
  const perto = difs.filter((v) => v <= 24);
  const uniformidade = perto.length / difs.length;
  const ruido = perto.length ? perto.reduce((s, v) => s + v, 0) / perto.length : 99;
  const tolerancia = Math.round(Math.min(26, Math.max(12, ruido * 2.5 + 8)));

  const luz = 0.299 * cor[0] + 0.587 * cor[1] + 0.114 * cor[2];
  const saturacao = Math.max(...cor) - Math.min(...cor);
  return { limpo: uniformidade >= 0.9 && luz >= 190 && saturacao <= 30, cor, tolerancia, uniformidade };
}

/** Flood-fill a partir de todas as bordas: só vira fundo o que é da cor do fundo E está ligado à borda.
   Partes claras no meio da peça (sola nude, listra branca, gola) não se ligam à borda e ficam. */
export function preencherFundo(d: ArrayLike<number>, w: number, h: number, borda: Borda): Float32Array {
  const { cor, tolerancia: tol } = borda;
  const n = w * h;
  const fundo = new Uint8Array(n);
  const pilha = new Int32Array(n);
  let topo = 0;
  const semear = (p: number) => {
    if (!fundo[p] && dif(d, p * 4, cor) <= tol) {
      fundo[p] = 1;
      pilha[topo++] = p;
    }
  };
  for (let x = 0; x < w; x++) (semear(x), semear((h - 1) * w + x));
  for (let y = 0; y < h; y++) (semear(y * w), semear(y * w + w - 1));
  while (topo) {
    const p = pilha[--topo];
    const x = p % w;
    if (x > 0) semear(p - 1);
    if (x < w - 1) semear(p + 1);
    if (p >= w) semear(p - w);
    if (p < n - w) semear(p + w);
  }

  // Listra branca na beirada da peça: o fundo "vaza" por ela como um canal estreito. O fechamento morfológico
  // (dilatar e depois erodir a peça) tampa canais e reentrâncias com menos de ~2,4% do lado da foto.
  const raio = Math.max(2, Math.round(Math.max(w, h) * 0.012));
  const peca = new Uint8Array(n);
  for (let p = 0; p < n; p++) peca[p] = fundo[p] ? 0 : 1;
  const fechada = fechar(peca, w, h, raio);
  for (let p = 0; p < n; p++) if (fechada[p]) fundo[p] = 0;

  // Peça = 1, fundo = 0; na divisa, transparência parcial conforme a cor (evita serrilhado e halo branco)
  const m = new Float32Array(n);
  for (let p = 0; p < n; p++) {
    if (fundo[p]) continue;
    const x = p % w;
    const divisa = (x > 0 && fundo[p - 1]) || (x < w - 1 && fundo[p + 1]) || (p >= w && fundo[p - w]) || (p < n - w && fundo[p + w]);
    m[p] = divisa ? Math.min(1, Math.max(0.35, (dif(d, p * 4, cor) - tol * 0.5) / (tol * 1.5))) : 1;
  }
  return m;
}

/** Passa uma janela quadrada de raio r numa direção: `todos` = erosão (todos 1), senão dilatação (algum 1).
   Fora da imagem conta como 0 na dilatação e como 1 na erosão, para a peça encostada na borda não encolher. */
function janela(m: Uint8Array, w: number, h: number, r: number, horizontal: boolean, todos: boolean): Uint8Array {
  const out = new Uint8Array(w * h);
  const [linhas, comp] = horizontal ? [h, w] : [w, h];
  const idx = (l: number, i: number) => (horizontal ? l * w + i : i * w + l);
  for (let l = 0; l < linhas; l++) {
    let soma = 0;
    const val = (i: number) => (i < 0 || i >= comp ? (todos ? 1 : 0) : m[idx(l, i)]);
    for (let i = -r; i <= r; i++) soma += val(i);
    for (let i = 0; i < comp; i++) {
      out[idx(l, i)] = todos ? (soma === 2 * r + 1 ? 1 : 0) : soma > 0 ? 1 : 0;
      soma += val(i + r + 1) - val(i - r);
    }
  }
  return out;
}

function fechar(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const dilatada = janela(janela(m, w, h, r, true, false), w, h, r, false, false);
  return janela(janela(dilatada, w, h, r, true, true), w, h, r, false, true);
}

/** Rotula as regiões ligadas (4-vizinhança) onde `dentro(p)` é verdadeiro. */
function regioes(w: number, h: number, dentro: (p: number) => boolean) {
  const n = w * h;
  const rotulo = new Int32Array(n).fill(-1);
  const pilha = new Int32Array(n);
  const lista: { tamanho: number; tocaBorda: boolean; pixels: number[] }[] = [];
  for (let s = 0; s < n; s++) {
    if (rotulo[s] !== -1 || !dentro(s)) continue;
    const id = lista.length;
    const reg = { tamanho: 0, tocaBorda: false, pixels: [] as number[] };
    lista.push(reg);
    let topo = 0;
    pilha[topo++] = s;
    rotulo[s] = id;
    while (topo) {
      const p = pilha[--topo];
      reg.tamanho++;
      reg.pixels.push(p);
      const x = p % w, y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) reg.tocaBorda = true;
      const viz = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of viz)
        if (q >= 0 && rotulo[q] === -1 && dentro(q)) {
          rotulo[q] = id;
          pilha[topo++] = q;
        }
    }
  }
  return lista;
}

/** Tampa buracos de fundo cercados pela peça e pequenos (menos de `limite` da área da peça). */
export function fecharFuros(m: Float32Array, w: number, h: number, limite = 0.1): Float32Array {
  const peca = m.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0);
  if (!peca) return m;
  const out = Float32Array.from(m);
  for (const r of regioes(w, h, (p) => m[p] <= 0.5)) if (!r.tocaBorda && r.tamanho < peca * limite) for (const p of r.pixels) out[p] = 1;
  return out;
}

/** Retângulo normalizado (0 a 1) dentro da imagem analisada. */
export interface Foco {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Fica só com as partes da peça que importam:
   - com `foco` (a caixa da peça, sem a margem): descarta regiões que estão quase todas na margem, ou seja, pedaços de peças vizinhas;
   - sempre: descarta poeira (regiões minúsculas soltas). */
export function manterFoco(m: Float32Array, w: number, h: number, foco?: Foco): Float32Array {
  const out = Float32Array.from(m);
  const lista = regioes(w, h, (p) => m[p] > 0.5);
  const maior = Math.max(0, ...lista.map((r) => r.tamanho));
  const fx0 = (foco?.x0 ?? 0) * w, fx1 = (foco?.x1 ?? 1) * w, fy0 = (foco?.y0 ?? 0) * h, fy1 = (foco?.y1 ?? 1) * h;
  for (const r of lista) {
    let dentro = 0;
    if (foco)
      for (const p of r.pixels) {
        const x = p % w, y = (p - x) / w;
        if (x >= fx0 && x < fx1 && y >= fy0 && y < fy1) dentro++;
      }
    const poeira = r.tamanho < w * h * 0.0005 && r.tamanho < maior * 0.05;
    const vizinha = !!foco && dentro / r.tamanho < 0.3;
    if (poeira || vizinha) for (const p of r.pixels) out[p] = 0;
  }
  // Também apaga a borda suave (valores abaixo de 0,5) em volta das regiões descartadas
  if (out.some((v, p) => v !== m[p]))
    for (let volta = 0; volta < 3; volta++) {
      const apagar: number[] = [];
      for (let p = 0; p < out.length; p++) {
        if (out[p] === 0 || m[p] > 0.5) continue;
        const x = p % w;
        const viz = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
        if (viz.some((q) => q >= 0 && q < out.length && out[q] === 0 && m[q] > 0)) apagar.push(p);
      }
      if (!apagar.length) break;
      for (const p of apagar) out[p] = 0;
    }
  return out;
}

export const areaMascara = (m: Float32Array) => m.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0) / m.length;
