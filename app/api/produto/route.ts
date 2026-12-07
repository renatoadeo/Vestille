/* Lista de desejos: a pessoa cola o link de um produto (Shopee, Shein, Mercado Livre ou outra loja)
   e esta rota devolve o título, a foto e o preço da peça, já classificada pelo Gemini nos atributos do Vestille.
   - Lê as metatags og:title, og:image e preço (e o JSON-LD de produto) da página.
   - Se a loja bloquear o navegador comum, tenta de novo como os robôs de prévia de link (WhatsApp/Facebook),
     que as lojas costumam liberar para o compartilhamento funcionar.
   - Mercado Livre: se a página falhar, usa a API pública de itens.
   - Último plano B: o nome da peça sai do próprio endereço (Shopee e Shein põem o nome do produto no link).
   Só para quem está logado, e só endereços públicos (nada de IPs internos), para não virar um proxy aberto. */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { autenticar, CAMPOS_PECA, chamarGemini, limpar, SUBCATEGORIAS_TEXTO, textoDe } from "@/lib/gemini";
import { lojaDoLink, SLOT_DA_CATEGORIA, type Loja, type NovaPeca } from "@/lib/data";
import { tituloDoEndereco } from "@/lib/link";

export const runtime = "nodejs";
export const maxDuration = 60;

const NAVEGADOR =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ROBOS_DE_PREVIA = ["WhatsApp/2.24.24.76 A", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"];
const MAX_HTML = 1_500_000;
const MAX_IMAGEM = 4 * 1024 * 1024;

/* ---------------- Rede segura ---------------- */

function ipPrivado(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return ipPrivado(v.slice(7));
    return v === "::1" || v === "::" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function enderecoPublico(u: URL): Promise<boolean> {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.port && !["80", "443"].includes(u.port)) return false;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
  if (isIP(host)) return !ipPrivado(host);
  try {
    const ips = await lookup(host, { all: true });
    return ips.length > 0 && ips.every((x) => !ipPrivado(x.address));
  } catch {
    return false;
  }
}

/** fetch que segue até 6 redirecionamentos conferindo cada endereço. */
async function buscar(url: string, ua: string, aceitar: string, ms = 9000): Promise<{ resposta: Response; final: string } | null> {
  let atual = url;
  for (let i = 0; i < 6; i++) {
    let u: URL;
    try {
      u = new URL(atual);
    } catch {
      return null;
    }
    if (!(await enderecoPublico(u))) return null;
    let resposta: Response;
    try {
      resposta = await fetch(u, {
        redirect: "manual",
        headers: { "User-Agent": ua, Accept: aceitar, "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.6" },
        signal: AbortSignal.timeout(ms),
      });
    } catch {
      return null;
    }
    const destino = resposta.headers.get("location");
    if (resposta.status >= 300 && resposta.status < 400 && destino) {
      atual = new URL(destino, u).toString();
      continue;
    }
    return { resposta, final: u.toString() };
  }
  return null;
}

async function lerTexto(r: Response, limite: number): Promise<string> {
  const leitor = r.body?.getReader();
  if (!leitor) return "";
  const partes: Uint8Array[] = [];
  let total = 0;
  while (total < limite) {
    const { done, value } = await leitor.read();
    if (done || !value) break;
    partes.push(value);
    total += value.length;
  }
  leitor.cancel().catch(() => {});
  return new TextDecoder("utf-8").decode(Buffer.concat(partes));
}

/* ---------------- Leitura das metatags ---------------- */

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodificar = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();

function meta(html: string, ...nomes: string[]): string {
  for (const nome of nomes) {
    const esc = nome.replace(/[.:]/g, "\\$&");
    const r1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${esc}["'][^>]*?content=["']([^"']*)["']`, "i").exec(html);
    const r2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:property|name|itemprop)=["']${esc}["']`, "i").exec(html);
    const v = (r1 ?? r2)?.[1];
    if (v?.trim()) return decodificar(v);
  }
  return "";
}

interface Lido {
  titulo: string;
  imagem: string;
  preco: string;
}

/** Produto descrito em JSON-LD (schema.org/Product). */
function jsonLd(html: string): Partial<Lido> {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const raiz = JSON.parse(m[1]);
      const fila = Array.isArray(raiz) ? [...raiz] : [raiz, ...(raiz["@graph"] ?? [])];
      for (const n of fila) {
        const tipo = [n?.["@type"]].flat().join(" ");
        if (!/Product/i.test(tipo)) continue;
        const img = [n.image].flat()[0];
        const oferta = [n.offers].flat()[0];
        const valor = oferta?.price ?? oferta?.lowPrice;
        return {
          titulo: typeof n.name === "string" ? decodificar(n.name) : "",
          imagem: typeof img === "string" ? img : (img?.url ?? ""),
          preco: valor != null ? formatarPreco(String(valor)) : "",
        };
      }
    } catch {}
  }
  return {};
}

function formatarPreco(v: string): string {
  if (!v) return "";
  if (/R\$/.test(v)) return v.trim();
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "";
}

function lerPagina(html: string, base: string): Lido {
  const ld = jsonLd(html);
  const titulo =
    meta(html, "og:title", "twitter:title") || ld.titulo || decodificar(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
  let imagem = meta(html, "og:image:secure_url", "og:image", "twitter:image", "twitter:image:src") || ld.imagem || "";
  try {
    if (imagem) imagem = new URL(imagem, base).toString();
  } catch {
    imagem = "";
  }
  const preco = formatarPreco(meta(html, "product:price:amount", "og:price:amount", "price")) || ld.preco || "";
  return { titulo: limparTitulo(titulo), imagem, preco };
}

/** Tira o nome da loja e os penduricalhos do título. */
function limparTitulo(t: string): string {
  return t
    .replace(/\s*[|\-–]\s*(Shopee Brasil|Shopee|SHEIN.*|Mercado Livre.*|MercadoLivre.*)$/i, "")
    .replace(/^(Comprar|Compre)\s+/i, "")
    .trim()
    .slice(0, 200);
}

/** Páginas de bloqueio ("Access denied", captcha, login) não contam como produto. */
const bloqueio = (t: string) => !t || /access denied|captcha|robot|verif|account|just a moment|attention required|login|entrar|página não encontrada|404/i.test(t);

/** Página genérica da loja (a home ou a tela de "confirme que é você"), que as lojas mandam para servidores
    em vez da página do produto: o título é só o nome da loja ou o slogan, ou não tem nada a ver com o link. */
const GENERICO =
  /^(mercado ?li(vre|bre)|shopee|shein)( brasil)?(\.com)?(\.br)?$|ofertas incr[ií]veis|melhores pre[çc]os|is mainly design|compre online|fashion clothing|frete gr[áa]tis|tudo o que voc[êe] precisa/i;
const palavras = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4),
  );
function generico(titulo: string, ...links: string[]): boolean {
  if (!titulo || GENERICO.test(titulo)) return true;
  const doLink = palavras(links.map(tituloDoEndereco).join(" "));
  if (doLink.size < 2) return false; // link curto, sem nome: não dá para comparar
  const doTitulo = palavras(titulo);
  return ![...doLink].some((w) => doTitulo.has(w));
}

/** Mercado Livre: API pública de itens, quando a página não responde. */
async function mercadoLivreApi(url: string): Promise<Lido | null> {
  const id = /MLB-?(\d{6,})/i.exec(url)?.[1];
  if (!id) return null;
  const r = await buscar(`https://api.mercadolibre.com/items/MLB${id}`, NAVEGADOR, "application/json", 6000);
  if (!r?.resposta.ok) return null;
  try {
    const j = (await r.resposta.json()) as { title?: string; price?: number; pictures?: { secure_url?: string }[]; thumbnail?: string };
    if (!j.title) return null;
    return { titulo: j.title, imagem: j.pictures?.[0]?.secure_url ?? j.thumbnail ?? "", preco: j.price ? formatarPreco(String(j.price)) : "" };
  } catch {
    return null;
  }
}

async function baixarImagem(url: string): Promise<string | null> {
  const r = await buscar(url, NAVEGADOR, "image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8", 8000);
  if (!r?.resposta.ok) return null;
  const tipo = (r.resposta.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!/^image\/(jpeg|png|webp|gif)$/.test(tipo)) return null;
  const leitor = r.resposta.body?.getReader();
  if (!leitor) return null;
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done || !value) break;
    total += value.length;
    if (total > MAX_IMAGEM) {
      leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
  }
  return `data:${tipo};base64,${Buffer.concat(partes).toString("base64")}`;
}

/* ---------------- Classificação pelo Gemini ---------------- */

const ESQUEMA_PRODUTO = {
  type: "OBJECT",
  required: ["roupa"],
  properties: {
    roupa: { type: "BOOLEAN", description: "true se o produto é uma roupa ou um sapato." },
    peca: { type: "OBJECT", required: Object.keys(CAMPOS_PECA), properties: CAMPOS_PECA },
  },
};

async function classificar(chave: string, titulo: string, imagem: string | null): Promise<{ peca: NovaPeca | null; roupa: boolean }> {
  const partes: unknown[] = [];
  const m = imagem && /^data:(image\/[a-z]+);base64,(.+)$/.exec(imagem);
  if (m && m[1] !== "image/gif") partes.push({ inlineData: { mimeType: m[1], data: m[2] } });
  partes.push({ text: `Título do produto na loja: ${titulo || "(sem título)"}` });
  const pedido = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: `Você cataloga peças para um guarda-roupa digital brasileiro. Recebe o título (e às vezes a foto) de um produto de loja on-line.
Diga se é roupa ou sapato e preencha a peça principal. "nome" curto, em português, com tipo e cor (não copie o título enorme da loja).
Use só os valores permitidos no esquema; escolha a cor mais próxima. Subcategorias de referência:
${SUBCATEGORIAS_TEXTO()}
Jaquetas, casacos e coletes vão em "blazer". Macacão vai em "vestido". Num conjunto, descreva a peça de cima.`,
        },
      ],
    },
    contents: [{ role: "user", parts: partes }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: ESQUEMA_PRODUTO },
  });
  const r = await chamarGemini(chave, pedido);
  if ("erro" in r) return { peca: null, roupa: true };
  try {
    const j = JSON.parse(textoDe(r.dados)) as { roupa?: boolean; peca?: Record<string, unknown> };
    const p = j.peca ? limpar(j.peca) : null;
    if (!p) return { peca: null, roupa: j.roupa !== false };
    const { caixa: _c, principal: _p, ...dados } = p;
    return {
      roupa: j.roupa !== false,
      peca: { ...dados, ocasioes: dados.ocasioes.length ? dados.ocasioes : ["Dia a dia"], tipo_slot: SLOT_DA_CATEGORIA[dados.categoria], status: "no guarda-roupa" },
    };
  } catch {
    return { peca: null, roupa: true };
  }
}

/* ---------------- Rota ---------------- */

export async function POST(req: Request) {
  const negado = await autenticar(req);
  if (negado) return negado;
  let corpo: { url?: string };
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  // O texto de compartilhar das lojas vem com frase antes do link: pega só o endereço
  const url = /https?:\/\/[^\s"'<>]+/i.exec(corpo.url ?? "")?.[0];
  if (!url || url.length > 2000) return Response.json({ erro: "Cole o link do produto (começa com https://)." }, { status: 400 });

  let final = url;
  let lido: Lido = { titulo: "", imagem: "", preco: "" };
  let fonte: "pagina" | "previa" | "api" | "endereco" = "pagina";

  // 1) Como navegador; 2) como robô de prévia de link (WhatsApp, Facebook)
  for (const [i, ua] of [NAVEGADOR, ...ROBOS_DE_PREVIA].entries()) {
    const r = await buscar(url, ua, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8");
    if (!r) continue;
    final = r.final;
    if (!r.resposta.ok) continue;
    const pagina = lerPagina(await lerTexto(r.resposta, MAX_HTML), r.final);
    const valida = !bloqueio(pagina.titulo) && !generico(pagina.titulo, url, r.final);
    if (valida && (pagina.imagem || i === ROBOS_DE_PREVIA.length)) {
      lido = pagina;
      fonte = i ? "previa" : "pagina";
      break;
    }
    if (!lido.titulo && valida) lido = pagina; // guarda o que deu, tenta achar a foto no próximo
  }

  const loja: Loja = lojaDoLink(final) === "Outra loja" ? lojaDoLink(url) : lojaDoLink(final);
  if ((!lido.titulo || !lido.imagem) && loja === "Mercado Livre") {
    const api = await mercadoLivreApi(final).then((x) => x ?? mercadoLivreApi(url));
    if (api && !generico(api.titulo, url, final)) {
      lido = { titulo: lido.titulo || api.titulo, imagem: lido.imagem || api.imagem, preco: lido.preco || api.preco };
      fonte = "api";
    }
  }
  if (!lido.titulo) {
    // O link que a pessoa colou vem primeiro: o redirecionamento pode ser para a tela de verificação da loja
    lido.titulo = [tituloDoEndereco(url), tituloDoEndereco(final)].find((t) => t && !bloqueio(t)) ?? "";
    fonte = "endereco";
  }
  if (!lido.titulo) return Response.json({ erro: "A loja não deixou ler este link. Mande um print ou descreva a peça.", loja }, { status: 422 });

  const imagem = lido.imagem ? await baixarImagem(lido.imagem) : null;
  const chave = process.env.GEMINI_API_KEY;
  const { peca, roupa } = chave ? await classificar(chave, lido.titulo, imagem) : { peca: null, roupa: true };

  return Response.json({
    titulo: lido.titulo,
    preco: lido.preco,
    loja,
    url: final.length <= 600 ? final : url,
    imagem,
    peca,
    roupa,
    aviso:
      fonte === "endereco"
        ? "A loja não abriu a página do produto para o Vestille: o nome veio do próprio link e a foto ficou de fora. Para ter a foto, mande um print do produto."
        : !imagem
          ? "Não consegui baixar a foto do produto; usei uma ilustração."
          : undefined,
  });
}
