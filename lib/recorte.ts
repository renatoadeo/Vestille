/* Remoção de fundo no próprio navegador, antes do upload.
   Se a foto já tem fundo claro e uniforme (catálogo, loja, peça fotografada num fundo branco), o fundo sai com um
   flood-fill a partir das bordas (lib/fundo.ts), que não entra na peça: o removedor neural furava sapatos nude,
   peças off-white e listras. Nas outras fotos usa os modelos abertos do MediaPipe (licença Apache 2.0), baixados só
   na primeira vez que a pessoa adiciona uma foto:
   - "selfie multiclass": separa a roupa do corpo quando a foto é da pessoa vestida (o rosto e a pele saem);
   - "magic touch": recorta o objeto do centro da foto quando a peça está no cabide ou esticada numa superfície. */
import type { ImageSegmenter, InteractiveSegmenter } from "@mediapipe/tasks-vision";
import { analisarBorda, areaMascara, fecharFuros, manterFoco, preencherFundo, type Foco } from "./fundo";

const MODELO_CORPO =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";
const MODELO_OBJETO = "https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/latest/magic_touch.tflite";
/** Índice da classe "roupa" no modelo selfie multiclass (0 fundo, 1 cabelo, 2 pele, 3 rosto, 4 roupa, 5 outros). */
const ROUPA = 4;

const LADO_ANALISE = 768;
const SAIDA = { largura: 600, altura: 800 };

export type MetodoRecorte = "fundo limpo" | "roupa no corpo" | "peça solta";

export interface Recorte {
  /** Foto recortada, 3:4, fundo transparente (WebP, ou PNG onde o navegador não gera WebP). */
  dataUrl: string;
  metodo: MetodoRecorte;
}

let carregando: Promise<{ corpo: ImageSegmenter; objeto: InteractiveSegmenter }> | null = null;

function carregarModelos() {
  carregando ??= (async () => {
    const { FilesetResolver, ImageSegmenter, InteractiveSegmenter } = await import("@mediapipe/tasks-vision");
    const arquivos = await FilesetResolver.forVisionTasks("/mediapipe");
    const [corpo, objeto] = await Promise.all([
      ImageSegmenter.createFromOptions(arquivos, {
        baseOptions: { modelAssetPath: MODELO_CORPO, delegate: "CPU" },
        runningMode: "IMAGE",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      }),
      InteractiveSegmenter.createFromOptions(arquivos, {
        baseOptions: { modelAssetPath: MODELO_OBJETO, delegate: "CPU" },
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      }),
    ]);
    return { corpo, objeto };
  })();
  carregando.catch(() => (carregando = null));
  return carregando;
}

/** Começa a baixar os modelos antes de a pessoa escolher a foto. */
export function prepararRecorte() {
  carregarModelos().catch(() => {});
}

function paraCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const escala = Math.min(1, LADO_ANALISE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Redimensiona a máscara (do tamanho do modelo) para o tamanho do canvas. */
function ajustarMascara(m: Float32Array, mw: number, mh: number, w: number, h: number): Float32Array {
  if (mw === w && mh === h) return m;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const my = Math.min(mh - 1, Math.floor((y * mh) / h));
    for (let x = 0; x < w; x++) out[y * w + x] = m[my * mw + Math.min(mw - 1, Math.floor((x * mw) / w))];
  }
  return out;
}

const area = areaMascara;

/** Bordas suaves: abaixo de 0,3 some, acima de 0,7 fica inteiro. */
const suavizar = (v: number) => {
  const t = Math.min(1, Math.max(0, (v - 0.3) / 0.4));
  return t * t * (3 - 2 * t);
};

function montarSaida(fonte: HTMLCanvasElement, mascara: Float32Array): string {
  const { width: w, height: h } = fonte;
  // Caixa em volta da peça
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mascara[y * w + x] > 0.5) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  // Aplica a máscara como transparência
  const ctx = fonte.getContext("2d")!;
  const px = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) px.data[i * 4 + 3] = Math.round(suavizar(mascara[i]) * 255);
  ctx.putImageData(px, 0, 0);

  // Centraliza a peça num quadro 3:4 com margem
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const margem = 0.06;
  const escala = Math.min((SAIDA.largura * (1 - 2 * margem)) / bw, (SAIDA.altura * (1 - 2 * margem)) / bh);
  const saida = document.createElement("canvas");
  saida.width = SAIDA.largura;
  saida.height = SAIDA.altura;
  const sctx = saida.getContext("2d")!;
  sctx.imageSmoothingQuality = "high";
  const dw = bw * escala, dh = bh * escala;
  sctx.drawImage(fonte, x0, y0, bw, bh, (SAIDA.largura - dw) / 2, (SAIDA.altura - dh) / 2, dw, dh);
  const webp = saida.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp") ? webp : saida.toDataURL("image/png");
}

/** Recorta a peça. Devolve null se não encontrar uma peça clara na foto (aí a foto original é usada).
   `foco`: onde a peça está dentro da imagem (sem a margem de respiro), para descartar pedaços de peças vizinhas. */
export async function removerFundo(img: HTMLImageElement, foco?: Foco): Promise<Recorte | null> {
  const fonte = paraCanvas(img);
  const { width: w, height: h } = fonte;
  const pixels = fonte.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;

  // 0) Fundo já limpo: flood-fill das bordas, sem rede neural
  const borda = analisarBorda(pixels, w, h);
  if (borda.limpo) {
    const m = manterFoco(preencherFundo(pixels, w, h, borda), w, h, foco);
    const a = area(m);
    // Se o fundo "vazou" para dentro da peça (peça branca em fundo branco) ou nada saiu, cai no removedor neural
    if (a >= 0.03 && a <= 0.95) return { dataUrl: montarSaida(fonte, m), metodo: "fundo limpo" };
  }

  const { corpo, objeto } = await carregarModelos();

  // 1) Foto da pessoa vestida: fica só a roupa. Recortes por caixa (kit, flat-lay, sapato no canto) nunca são de
  //    alguém vestindo, e o modelo de corpo confunde peças vizinhas: vão direto para o passo 2.
  let mascara: Float32Array | null = null;
  let metodo: MetodoRecorte = "roupa no corpo";
  if (!foco) {
    const r1 = corpo.segment(fonte);
    const m1 = r1.confidenceMasks?.[ROUPA];
    mascara = m1 ? ajustarMascara(m1.getAsFloat32Array(), m1.width, m1.height, w, h) : null;
    r1.close();
  }

  // 2) Peça no cabide ou esticada: recorta o objeto do centro (ou do centro do foco)
  if (!mascara || area(mascara) < 0.08) {
    const ponto = foco ? { x: (foco.x0 + foco.x1) / 2, y: (foco.y0 + foco.y1) / 2 } : { x: 0.5, y: 0.5 };
    const r2 = objeto.segment(fonte, { keypoint: ponto });
    // Fica com a máscara que marca o ponto central como peça
    const candidatas = (r2.confidenceMasks ?? []).map((m) => ajustarMascara(m.getAsFloat32Array(), m.width, m.height, w, h));
    const centro = Math.min(h - 1, Math.floor(ponto.y * h)) * w + Math.min(w - 1, Math.floor(ponto.x * w));
    mascara = candidatas.sort((a, b) => b[centro] - a[centro])[0] ?? null;
    r2.close();
    metodo = "peça solta";
  }

  if (!mascara) return null;
  // Buracos no meio da peça (estampa clara, listra branca) voltam a ser peça; pedaços de vizinhas saem
  mascara = manterFoco(fecharFuros(mascara, w, h), w, h, foco);
  const a = area(mascara);
  if (a < 0.03 || a > 0.97) return null;
  return { dataUrl: montarSaida(fonte, mascara), metodo };
}
