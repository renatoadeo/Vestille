/* Provador Virtual com foto real: peças comuns ao navegador e à rota /api/provador-look. */

/** Identifica uma combinação de peças, independente da ordem: ids ordenados. */
export const assinaturaDe = (ids: string[]) => [...new Set(ids)].sort().join("+");

/** Pasta das imagens do provador dentro do bucket "fotos" (a primeira pasta é sempre o uid, exigência da política). */
export const pastaProvador = (uid: string) => `${uid}/provador`;

export interface PecaProvador {
  id: string;
  nome: string;
  cor?: string;
  categoria?: string;
}
