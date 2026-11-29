import type { Ocasiao, PecaNoLook, RegraUsuaria } from "./data";
import { looksValidos, variar, type Look } from "./motor";

const embaralhar = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Sugere até 3 looks variados para a ocasião, já com sapato. */
export function gerarLooks(pool: PecaNoLook[], ocasiao: Ocasiao, regras: RegraUsuaria[]): Look[] {
  return variar(embaralhar(looksValidos(pool, regras, { ocasiao })), 3);
}

/** Peças do look na ordem do palco: cima (ou vestido), baixo, blazer, sapato. */
export const pecasDoLook = (l: Look) => [l.palco.top, l.palco.bot, l.palco.bl, l.palco.shoe].filter(Boolean) as PecaNoLook[];

export function explicarLook(l: Look) {
  const faltam = pecasDoLook(l).filter((p) => p.falta);
  return faltam.length ? `${l.motivo} Usa ${faltam.length === 1 ? "uma peça" : "peças"} da sua lista de desejos.` : l.motivo;
}
