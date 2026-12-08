import type { Ocasiao, Peca, PecaNoLook, RegraUsuaria } from "./data";
import { looksValidos, variar, type Look } from "./motor";

const embaralhar = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/* ---------- Clima do dia ---------- */

export type Clima = "calor" | "ameno" | "frio";
export const CLIMAS: { valor: Clima; rotulo: string }[] = [
  { valor: "calor", rotulo: "Calor" },
  { valor: "ameno", rotulo: "Ameno" },
  { valor: "frio", rotulo: "Frio" },
];

/** Palpite pelo mês (hemisfério sul): dez a mar calor, jun a ago frio, o resto ameno. */
export function climaDoMes(d = new Date()): Clima {
  const m = d.getMonth();
  if (m === 11 || m <= 2) return "calor";
  if (m >= 5 && m <= 7) return "frio";
  return "ameno";
}

/** A peça pode sair de casa nesse clima? Peças "todas" servem sempre. */
function serveNoClima(p: Peca, clima: Clima) {
  if (clima === "calor") return p.estacao !== "frio";
  if (clima === "frio") return p.estacao !== "calor" || p.tipo_slot === "top"; // blusa leve só por baixo de uma terceira peça
  return true;
}

/** Nota de adequação ao clima: quanto maior, mais o look combina com o dia. */
function notaDoClima(l: Look, clima: Clima) {
  const ps = pecasDoLook(l);
  const tem = (e: Peca["estacao"]) => ps.filter((p) => p.estacao === e).length;
  if (clima === "calor") return tem("calor") * 2 - (l.palco.bl ? 3 : 0) - tem("meia-estação");
  if (clima === "frio") return tem("frio") * 2 + (l.palco.bl ? 3 : 0) - tem("meia-estação") * 0.5;
  return tem("meia-estação") * 2 + tem("todas") - tem("frio") * 2 - tem("calor");
}

/** Todos os looks válidos para a ocasião, já filtrados e ordenados pelo clima (com um pouco de sorte para variar). */
export function lookCandidatos(pool: PecaNoLook[], ocasiao: Ocasiao, regras: RegraUsuaria[], clima?: Clima): Look[] {
  if (!clima) return embaralhar(looksValidos(pool, regras, { ocasiao }));
  const validos = looksValidos(
    pool.filter((p) => serveNoClima(p, clima)),
    regras,
    { ocasiao },
  ).filter((l) => clima !== "frio" || l.palco.top?.estacao !== "calor" || !!l.palco.bl);
  const notas = new Map(validos.map((l) => [l, notaDoClima(l, clima) + Math.random() * 1.5]));
  return [...validos].sort((a, b) => notas.get(b)! - notas.get(a)!);
}

/** Sugere até 3 looks variados para a ocasião, já com sapato. Com clima, filtra e prioriza o que faz sentido no dia. */
export function gerarLooks(pool: PecaNoLook[], ocasiao: Ocasiao, regras: RegraUsuaria[], clima?: Clima): Look[] {
  const todos = lookCandidatos(pool, ocasiao, regras, clima);
  // Mantém a melhor metade pela nota do clima e escolhe looks diferentes entre si.
  const melhores = clima ? todos.slice(0, Math.max(9, Math.ceil(todos.length / 2))) : todos;
  return variar(embaralhar(melhores), 3);
}

export const chaveDoLook = (l: Look) => pecasDoLook(l).map((p) => p.id).join("-");

export interface Dia {
  ocasiao: Ocasiao;
  clima: Clima;
}

/** Planejador semanal: um look por dia, evitando repetir peças (sobretudo em dias seguidos). */
export function planejarSemana(pool: PecaNoLook[], dias: Dia[], regras: RegraUsuaria[]): (Look | null)[] {
  const usos = new Map<string, number[]>(); // peça -> dias em que já foi usada
  const usados = new Set<string>();
  return dias.map((d, i) => {
    const cands = lookCandidatos(pool, d.ocasiao, regras, d.clima).slice(0, 40);
    let melhor: Look | null = null;
    let menor = Infinity;
    cands.forEach((l, pos) => {
      if (usados.has(chaveDoLook(l))) return;
      const custo =
        pecasDoLook(l).reduce((s, p) => {
          const dd = usos.get(p.id) ?? [];
          // sapato repete sem problema; roupa repetida pesa mais quando foi ontem
          const peso = p.tipo_slot === "shoe" ? 0.3 : 1;
          return s + dd.reduce((t, k) => t + peso * (k === i - 1 ? 3 : 1), 0);
        }, 0) +
        pos * 0.02;
      if (custo < menor) {
        menor = custo;
        melhor = l;
      }
    });
    const escolhido = melhor as Look | null;
    if (escolhido) {
      usados.add(chaveDoLook(escolhido));
      pecasDoLook(escolhido).forEach((p) => usos.set(p.id, [...(usos.get(p.id) ?? []), i]));
    }
    return escolhido;
  });
}

/** Mala inteligente: um look por dia reaproveitando ao máximo as mesmas peças (cápsula). */
export function montarMala(pool: PecaNoLook[], dias: Dia[], regras: RegraUsuaria[]) {
  const naMala = new Map<string, PecaNoLook>();
  const usados = new Set<string>();
  const looks = dias.map((d) => {
    const cands = lookCandidatos(pool, d.ocasiao, regras, d.clima).slice(0, 60);
    let melhor: Look | null = null;
    let menor = Infinity;
    cands.forEach((l, pos) => {
      const novas = pecasDoLook(l).filter((p) => !naMala.has(p.id));
      // Cada peça nova pesa (sapato pesa mais: ocupa espaço); repetir o mesmo look inteiro só em último caso.
      const custo = novas.reduce((s, p) => s + (p.tipo_slot === "shoe" ? 1.6 : 1), 0) + (usados.has(chaveDoLook(l)) ? 2.5 : 0) + pos * 0.01;
      if (custo < menor) {
        menor = custo;
        melhor = l;
      }
    });
    const escolhido = melhor as Look | null;
    if (escolhido) {
      usados.add(chaveDoLook(escolhido));
      pecasDoLook(escolhido).forEach((p) => naMala.set(p.id, p));
    }
    return escolhido;
  });
  return { looks, pecas: [...naMala.values()] };
}

/** Peças do look na ordem do palco: cima (ou vestido), baixo, blazer, sapato e bolsa. */
export const pecasDoLook = (l: Look) => [l.palco.top, l.palco.bot, l.palco.bl, l.palco.shoe, l.palco.bag].filter(Boolean) as PecaNoLook[];

export function explicarLook(l: Look) {
  const faltam = pecasDoLook(l).filter((p) => p.falta);
  return faltam.length ? `${l.motivo} Usa ${faltam.length === 1 ? "uma peça" : "peças"} da sua lista de desejos.` : l.motivo;
}
