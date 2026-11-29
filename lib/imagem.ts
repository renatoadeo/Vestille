/* Abre qualquer foto que a pessoa mandar (iPhone, Android ou computador) e devolve uma imagem pronta para o resto do app:
   - HEIC/HEIF (padrão do iPhone) vira JPEG no próprio navegador com heic2any, quando o navegador não abre sozinho;
   - a orientação EXIF é aplicada (foto tirada em pé não fica deitada);
   - o lado maior é reduzido para no máximo 1600 px num <canvas>. */

import { comFolga, FOLGA, type Caixa } from "./caixas";
import type { Foco } from "./fundo";

export const LADO_MAXIMO = 1600;

/** Extensões aceitas além de qualquer image/* (alguns sistemas mandam HEIC sem tipo). */
const EXTENSOES = ["jpg", "jpeg", "png", "webp", "avif", "heic", "heif", "bmp", "gif"];

/** Valor do atributo accept dos campos de arquivo. */
export const ACEITOS = ["image/*", ...EXTENSOES.map((e) => `.${e}`)].join(",");

const extensao = (nome: string) => nome.split(".").pop()?.toLowerCase() ?? "";

export function ehImagem(arquivo: File): boolean {
  return arquivo.type.startsWith("image/") || EXTENSOES.includes(extensao(arquivo.name));
}

function ehHeic(arquivo: File): boolean {
  return /image\/hei[cf]/.test(arquivo.type) || ["heic", "heif"].includes(extensao(arquivo.name));
}

/** Decodifica com a orientação EXIF aplicada. */
async function decodificar(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { imageOrientation: "from-image" });
}

async function heicParaJpeg(arquivo: File): Promise<Blob> {
  const { default: heic2any } = await import("heic2any");
  const saida = await heic2any({ blob: arquivo, toType: "image/jpeg", quality: 0.92 });
  return Array.isArray(saida) ? saida[0] : saida;
}

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = reject;
    img.onload = () => resolve(img);
    img.src = src;
  });
}

/** Abre o arquivo e devolve uma imagem com no máximo `LADO_MAXIMO` px de lado, já de pé. Quem chama libera `img.src` com URL.revokeObjectURL. */
export async function abrirImagem(arquivo: File): Promise<HTMLImageElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await decodificar(arquivo);
  } catch (e) {
    // Chrome, Firefox e Android não abrem HEIC: converte antes
    if (!ehHeic(arquivo)) throw e;
    bitmap = await decodificar(await heicParaJpeg(arquivo));
  }

  const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * escala);
  c.height = Math.round(bitmap.height * escala);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();

  // PNG guarda a transparência (peça já recortada); o resto vira JPEG, mais leve
  const tipo = /png|webp|gif|avif/.test(arquivo.type) ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, tipo, 0.92));
  if (!blob) throw new Error("canvas vazio");
  return carregar(URL.createObjectURL(blob));
}

export type { Caixa } from "./caixas";
export { caixaValida } from "./caixas";

/** Recorta o trecho da caixa com a margem de respiro (12 a 15% de cada lado, para não cortar manga, gola ou salto).
   Devolve a imagem e o `foco`: onde a caixa original fica dentro do recorte, de 0 a 1. */
export async function recortarCaixa(img: HTMLImageElement, caixa: Caixa, folga = FOLGA): Promise<{ img: HTMLImageElement; foco: Foco }> {
  const W = img.naturalWidth, H = img.naturalHeight;
  const [y0, x0, y1, x1] = caixa.map((v) => Math.min(1000, Math.max(0, v)) / 1000);
  const [fy0, fx0, fy1, fx1] = comFolga(caixa, folga).map((v) => v / 1000);
  const sx = fx0 * W, sy = fy0 * H, sw = (fx1 - fx0) * W, sh = (fy1 - fy0) * H;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw));
  c.height = Math.max(1, Math.round(sh));
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("recorte vazio");
  const foco: Foco = {
    x0: (x0 - fx0) / (fx1 - fx0),
    y0: (y0 - fy0) / (fy1 - fy0),
    x1: (x1 - fx0) / (fx1 - fx0),
    y1: (y1 - fy0) / (fy1 - fy0),
  };
  return { img: await carregar(URL.createObjectURL(blob)), foco };
}
