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

/** Sugere até 3 looks variados para a ocasião, já com sapato. Com clima, filtra e prioriza o que faz sentido no dia. */
export function gerarLooks(pool: PecaNoLook[], ocasiao: Ocasiao, regras: RegraUsuaria[], clima?: Clima): Look[] {
  if (!clima) return variar(embaralhar(looksValidos(pool, regras, { ocasiao })), 3);
  const validos = looksValidos(
    pool.filter((p) => serveNoClima(p, clima)),
    regras,
    { ocasiao },
  ).filter((l) => clima !== "frio" || l.palco.top?.estacao !== "calor" || !!l.palco.bl);
  // Mantém a melhor metade pela nota do clima (com um pouco de sorte para variar) e escolhe looks diferentes entre si.
  const notas = new Map(validos.map((l) => [l, notaDoClima(l, clima) + Math.random() * 1.5]));
  const melhores = [...validos].sort((a, b) => notas.get(b)! - notas.get(a)!).slice(0, Math.max(9, Math.ceil(validos.length / 2)));
  return variar(embaralhar(melhores), 3);
}

/** Peças do look na ordem do palco: cima (ou vestido), baixo, blazer, sapato. */
export const pecasDoLook = (l: Look) => [l.palco.top, l.palco.bot, l.palco.bl, l.palco.shoe].filter(Boolean) as PecaNoLook[];

export function explicarLook(l: Look) {
  const faltam = pecasDoLook(l).filter((p) => p.falta);
  return faltam.length ? `${l.motivo} Usa ${faltam.length === 1 ? "uma peça" : "peças"} da sua lista de desejos.` : l.motivo;
}
