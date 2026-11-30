/* Foto real para uma peça que entrou sem foto (lista escrita ou peça básica):
   abre o arquivo, tira o fundo no aparelho e devolve a imagem pronta para salvar. */
import { abrirImagem } from "./imagem";
import { removerFundo } from "./recorte";

/** Reduz a imagem para JPEG com o lado maior em `lado` px, sobre fundo branco. */
export function reduzir(img: HTMLImageElement, lado: number, qualidade = 0.82): string {
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", qualidade);
}

/** Devolve a foto sem fundo; se o recorte falhar, a foto original reduzida. */
export async function fotoDaPeca(arquivo: File): Promise<{ dataUrl: string; semFundo: boolean }> {
  const img = await abrirImagem(arquivo);
  try {
    const recorte = await removerFundo(img).catch(() => null);
    return recorte ? { dataUrl: recorte.dataUrl, semFundo: true } : { dataUrl: reduzir(img, 800), semFundo: false };
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
