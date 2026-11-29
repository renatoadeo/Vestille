/* Abre qualquer foto que a pessoa mandar (iPhone, Android ou computador) e devolve uma imagem pronta para o resto do app:
   - HEIC/HEIF (padrão do iPhone) vira JPEG no próprio navegador com heic2any, quando o navegador não abre sozinho;
   - a orientação EXIF é aplicada (foto tirada em pé não fica deitada);
   - o lado maior é reduzido para no máximo 1600 px num <canvas>. */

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

/** Caixa em coordenadas do Gemini: [ymin, xmin, ymax, xmax], de 0 a 1000. */
export type Caixa = [number, number, number, number];

/** Recorta o trecho da caixa (com uma folga) e devolve como nova imagem. */
export async function recortarCaixa(img: HTMLImageElement, caixa: Caixa, folga = 0.04): Promise<HTMLImageElement> {
  const W = img.naturalWidth, H = img.naturalHeight;
  const [y0, x0, y1, x1] = caixa.map((v) => Math.min(1000, Math.max(0, v)) / 1000);
  const fx = (x1 - x0) * folga + 0.01, fy = (y1 - y0) * folga + 0.01;
  const sx = Math.max(0, x0 - fx) * W, sy = Math.max(0, y0 - fy) * H;
  const sw = Math.min(1, x1 + fx) * W - sx, sh = Math.min(1, y1 + fy) * H - sy;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw));
  c.height = Math.max(1, Math.round(sh));
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("recorte vazio");
  return carregar(URL.createObjectURL(blob));
}

/** A caixa é útil se tiver tamanho razoável e não for a foto inteira. */
export function caixaValida(c: unknown): c is Caixa {
  if (!Array.isArray(c) || c.length !== 4 || !c.every((v) => typeof v === "number" && isFinite(v))) return false;
  const [y0, x0, y1, x1] = c as number[];
  const area = ((y1 - y0) * (x1 - x0)) / 1e6;
  return y1 > y0 && x1 > x0 && area > 0.01;
}
