/* Valida o recorte de fotos sem navegador: fundo limpo por flood-fill, deduplicação e divisão de kits.
   Rodar: npm run validar:recorte */
import { comFolga, deduplicar, iou, planejarRecorte, type Caixa } from "../lib/caixas";
import { analisarBorda, fecharFuros, manterFoco, preencherFundo } from "../lib/fundo";

let falhas = 0;
const confere = (ok: boolean, nome: string, detalhe = "") => {
  console.log(`${ok ? "ok  " : "FALHA"} ${nome}${detalhe ? ` (${detalhe})` : ""}`);
  if (!ok) falhas++;
};

// ---------- imagens sintéticas ----------
type Cor = [number, number, number];
function imagem(w: number, h: number, fundo: Cor, ruido = 3, pinta: (x: number, y: number) => Cor | null) {
  const d = new Uint8ClampedArray(w * h * 4);
  let semente = 7;
  const rnd = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 2 * ruido;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = pinta(x, y) ?? fundo;
      const i = (y * w + x) * 4;
      d[i] = c[0] + rnd();
      d[i + 1] = c[1] + rnd();
      d[i + 2] = c[2] + rnd();
      d[i + 3] = 255;
    }
  return d;
}
const dentroElipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
/** Fração dos pixels da peça (segundo `ehPeca`) que ficaram opacos. */
function preservado(m: Float32Array, w: number, h: number, ehPeca: (x: number, y: number) => boolean) {
  let total = 0, ok = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ehPeca(x, y)) (total++, m[y * w + x] > 0.5 && ok++);
  return ok / total;
}
function fundoRemovido(m: Float32Array, w: number, h: number, ehPeca: (x: number, y: number) => boolean) {
  let total = 0, ok = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!ehPeca(x, y)) (total++, m[y * w + x] <= 0.5 && ok++);
  return ok / total;
}
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

const W = 600, H = 800;

// 1) Scarpin off-white em fundo branco de catálogo: palmilha quase branca no meio da peça
{
  const ehSapato = (x: number, y: number) => dentroElipse(x, y, 300, 420, 230, 110) || (x > 470 && x < 500 && y > 420 && y < 640);
  const palmilha = (x: number, y: number) => dentroElipse(x, y, 290, 400, 170, 60);
  const img = imagem(W, H, [252, 252, 250], 3, (x, y) => (palmilha(x, y) ? [246, 242, 236] : ehSapato(x, y) ? (dentroElipse(x, y, 300, 420, 222, 102) ? [238, 230, 216] : [214, 204, 188]) : null));
  const b = analisarBorda(img, W, H);
  confere(b.limpo, "scarpin off-white: fundo detectado como limpo", `uniformidade ${pct(b.uniformidade)}, tolerância ${b.tolerancia}`);
  const m = manterFoco(preencherFundo(img, W, H, b), W, H);
  confere(preservado(m, W, H, ehSapato) > 0.995, "scarpin off-white: peça inteira, sem furo na palmilha", pct(preservado(m, W, H, ehSapato)));
  confere(fundoRemovido(m, W, H, ehSapato) > 0.98, "scarpin off-white: fundo removido", pct(fundoRemovido(m, W, H, ehSapato)));
}

// 2) Sandália nude de tiras
{
  const tira = (x: number, y: number) => (Math.abs(y - 300) < 14 && x > 150 && x < 450) || (Math.abs(y - 380) < 14 && x > 150 && x < 450) || (Math.abs(x - 300) < 12 && y > 300 && y < 600);
  const sola = (x: number, y: number) => y >= 560 && y < 600 && x > 130 && x < 470;
  const ehSandalia = (x: number, y: number) => tira(x, y) || sola(x, y);
  const img = imagem(W, H, [255, 255, 255], 2, (x, y) => (sola(x, y) ? [232, 200, 172] : tira(x, y) ? [222, 184, 152] : null));
  const b = analisarBorda(img, W, H);
  const m = manterFoco(preencherFundo(img, W, H, b), W, H);
  confere(b.limpo && preservado(m, W, H, ehSandalia) > 0.995, "sandália nude: tiras e sola preservadas", pct(preservado(m, W, H, ehSandalia)));
}

// 3) Camisa listrada (listras brancas encostando no contorno) em fundo branco
{
  const ehCamisa = (x: number, y: number) => (x > 150 && x < 450 && y > 150 && y < 700) || (y > 150 && y < 330 && x > 60 && x < 540);
  const img = imagem(W, H, [250, 250, 250], 3, (x, y) => (ehCamisa(x, y) ? (Math.floor(y / 18) % 2 ? [242, 242, 240] : [30, 40, 90]) : null));
  const b = analisarBorda(img, W, H);
  const m = manterFoco(preencherFundo(img, W, H, b), W, H);
  confere(preservado(m, W, H, ehCamisa) > 0.97, "camisa listrada: listras brancas não viram buraco", pct(preservado(m, W, H, ehCamisa)));
  confere(fundoRemovido(m, W, H, ehCamisa) > 0.97, "camisa listrada: fundo removido", pct(fundoRemovido(m, W, H, ehCamisa)));
}

// 4) Foto de ambiente (fundo não uniforme): não usa o flood-fill
{
  const img = imagem(W, H, [200, 180, 150], 3, (x, y) => (x < 300 ? [90, 110, 60] : y < 400 ? [40, 40, 45] : null));
  confere(!analisarBorda(img, W, H).limpo, "foto de ambiente: cai no removedor neural");
}

// 5) Fundo cinza-escuro uniforme: não é "fundo limpo" (o flood-fill é só para fundo claro)
{
  const img = imagem(W, H, [60, 60, 60], 2, () => null);
  confere(!analisarBorda(img, W, H).limpo, "fundo escuro: cai no removedor neural");
}

// 6) Furo no meio da máscara neural é tampado; o vão entre as pernas (ligado à borda) fica
{
  const w = 200, h = 200;
  const m = new Float32Array(w * h);
  for (let y = 20; y < 200; y++) for (let x = 40; x < 160; x++) m[y * w + x] = 1;
  for (let y = 80; y < 100; y++) for (let x = 90; x < 110; x++) m[y * w + x] = 0; // furo
  for (let y = 120; y < 200; y++) for (let x = 95; x < 105; x++) m[y * w + x] = 0; // vão das pernas
  const f = fecharFuros(m, w, h);
  confere(f[90 * w + 100] === 1 && f[150 * w + 100] === 0, "máscara neural: furo tampado, vão das pernas mantido");
}

// 7) Pedaço de peça vizinha que entrou pela margem do recorte é descartado
{
  const w = 300, h = 300;
  const m = new Float32Array(w * h);
  for (let y = 50; y < 250; y++) for (let x = 50; x < 250; x++) m[y * w + x] = 1; // a peça
  for (let y = 100; y < 200; y++) for (let x = 275; x < 300; x++) m[y * w + x] = 1; // vizinha na margem
  for (let y = 40; y < 60; y++) for (let x = 120; x < 180; x++) m[y * w + x] = 1; // manga indo para a margem (ligada à peça)
  const f = manterFoco(m, w, h, { x0: 0.18, y0: 0.18, x1: 0.82, y1: 0.82 });
  confere(f[150 * w + 290] === 0 && f[150 * w + 150] === 1 && f[42 * w + 150] === 1, "kit: vizinha descartada, manga da peça mantida");
}

// ---------- caixas ----------
{
  const c: Caixa = [200, 300, 600, 500];
  const f = comFolga(c);
  const margem = (f[1] - c[1]) / (c[3] - c[1]);
  confere(Math.abs(margem + 0.14) < 1e-9 || Math.abs(margem - -0.14) < 1e-9, "margem de respiro de 14% de cada lado", f.join(","));
  confere(comFolga([0, 0, 1000, 1000]).every((v, i) => v === [0, 0, 1000, 1000][i]), "margem não passa da foto");
}

{
  const vestido = { categoria: "vestido", cor: "preto", subcategoria: "vestido midi", caixa: [100, 200, 900, 700] };
  const repetido = { ...vestido, caixa: [110, 210, 880, 690] };
  const sandalia = { categoria: "sapato", cor: "nude", subcategoria: "sandália", caixa: [700, 300, 950, 600] };
  const sandalia2 = { ...sandalia, cor: "bege", caixa: [705, 305, 950, 600] };
  const outroVestido = { ...vestido, cor: "vermelho", caixa: [100, 600, 900, 1000] };
  confere(iou(vestido.caixa as Caixa, repetido.caixa as Caixa) > 0.5, "IoU de caixas quase iguais > 0,5");
  const d = deduplicar([vestido, repetido, repetido, sandalia, sandalia2, outroVestido]);
  confere(d.length === 3, "deduplicação: 6 entradas viram 3 peças", d.map((p) => `${p.categoria}/${p.cor}`).join(", "));
  confere(deduplicar([{ ...vestido, caixa: undefined }, { ...vestido, caixa: undefined }]).length === 1, "deduplicação sem caixa: mesmos atributos viram um");
}

{
  // Modelo vestindo jaqueta + top + legging: um cartão só, foto inteira
  const look = [
    { categoria: "blazer", cor: "preto", caixa: [150, 200, 600, 800] },
    { categoria: "parte de cima", cor: "branco", caixa: [200, 380, 500, 620], principal: true },
    { categoria: "parte de baixo", cor: "preto", caixa: [500, 300, 950, 700] },
  ];
  const p1 = planejarRecorte(look, "pessoa vestindo");
  confere(p1.cartoes.length === 1 && p1.cartoes[0].caixa === null && p1.cartoes[0].peca?.categoria === "parte de cima", "pessoa vestindo: 1 cartão, peça principal, sem fatiar");
  // Mesmo se a IA errar o tipo, caixas sobrepostas impedem o fatiamento
  const p2 = planejarRecorte(look, "peças separadas");
  confere(p2.cartoes.length === 1, "caixas sobrepostas não são fatiadas mesmo com tipo errado");

  // Flat-lay com 3 peças lado a lado: 3 cartões, cada um com sua caixa
  const kit = [
    { categoria: "blazer", cor: "preto", caixa: [50, 50, 450, 450] },
    { categoria: "parte de cima", cor: "branco", caixa: [50, 550, 400, 950] },
    { categoria: "sapato", cor: "preto", caixa: [600, 300, 900, 700] },
  ];
  const p3 = planejarRecorte(kit, "peças separadas");
  confere(p3.cartoes.length === 3 && p3.cartoes.every((c) => c.caixa), "kit separado: 3 cartões recortados");
  // Kit com a mesma peça repetida
  confere(planejarRecorte([...kit, { ...kit[0], caixa: [55, 60, 445, 440] }], "peças separadas").cartoes.length === 3, "kit com repetição: continua 3 cartões");

  // Sapato pequeno no canto: recorta pela caixa; peça grande: foto inteira
  confere(!!planejarRecorte([{ categoria: "sapato", cor: "nude", caixa: [600, 600, 900, 900] }], "peça avulsa").cartoes[0].caixa, "peça avulsa pequena: recorta pela caixa");
  confere(planejarRecorte([{ categoria: "vestido", cor: "preto", caixa: [20, 100, 980, 900] }], "peça avulsa").cartoes[0].caixa === null, "peça avulsa grande: foto inteira");
  confere(planejarRecorte([], undefined).cartoes.length === 1, "sem leitura da IA: um cartão em branco");
}

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo.");
process.exit(falhas ? 1 : 0);
