/* Provador Virtual com foto real: peças comuns ao navegador e à rota /api/provador-look. */

/** Geração de imagem paga (Gemini) desligada por ora para manter custo zero: só aparecem as prévias já salvas no acervo. */
export const GERACAO_IMAGEM_ATIVA = false;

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
