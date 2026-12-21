/* Motor de regras da Vestille.
   Trabalha só com os atributos das peças (categoria, slot, subcategoria, cor, padrão, estação, ocasiões),
   nunca com ids fixos, e aceita regras pessoais por usuária (tabela user_rules). */
import { CORES, type Condicao, type Ocasiao, type Peca, type RegraUsuaria, type Slot } from "./data";

/* ---------------- Palco do look ---------------- */

/** Os 4 lugares do look. "top" recebe parte de cima ou vestido; com vestido, "bot" fica vazio. */
export interface Palco {
  top?: Peca | null;
  bot?: Peca | null;
  bl?: Peca | null;
  shoe?: Peca | null;
  /** Acessório: entra no palco por escolha da pessoa e não muda as regras de combinação. */
  bag?: Peca | null;
}

export type LugarDoPalco = keyof Palco;

export const lugarDaPeca = (p: Pick<Peca, "tipo_slot">): LugarDoPalco => (p.tipo_slot === "dress" ? "top" : (p.tipo_slot as Exclude<Slot, "dress">));

const roupas = (l: Palco) => [l.top, l.bot, l.bl].filter(Boolean) as Peca[];
const todas = (l: Palco) => [l.top, l.bot, l.bl, l.shoe, l.bag].filter(Boolean) as Peca[];
const eVestido = (p?: Peca | null) => p?.tipo_slot === "dress";
export const completo = (l: Palco) => !!l.top && (eVestido(l.top) || !!l.bot);

/* ---------------- Características tiradas dos atributos ---------------- */

const sem = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
const sub = (p?: Peca | null) => (p ? sem(`${p.subcategoria} ${p.nome}`) : "");

export const estampada = (p?: Peca | null) => !!p && p.padrao !== "liso";
export const eLegging = (p?: Peca | null) => /legging/.test(sub(p));
export const eUniforme = (p?: Peca | null) => !!p && /polo|uniforme/.test(sub(p));
export const eSaia = (p?: Peca | null) => !!p && p.tipo_slot === "bot" && /saia/.test(sub(p));
/** Jeans marrom barrel conta como jeans: trabalho casual, dia a dia e passeio, nunca igreja. */
export const eBarrel = (p?: Peca | null) => !!p && (p.id === "bot-barrel-marrom" || (p.tipo_slot === "bot" && /barrel/.test(sub(p))));
export const eJeans = (p?: Peca | null) => /jeans/.test(sub(p)) || eBarrel(p);
/** Calça (não saia): jeans, alfaiataria, barrel, legging, pantalona. */
export const eCalca = (p?: Peca | null) => !!p && p.tipo_slot === "bot" && !eSaia(p);
export const eAlfaiataria = (p?: Peca | null) =>
  !!p && (eVestido(p) || /alfaiataria|social|pregas|pantalona|saia lapis/.test(sub(p)) || (p.tipo_slot === "bot" && /^calca$/.test(sem(p.subcategoria))));
export const sapatoFechado = (p?: Peca | null) => /scarpin|slingback|mocassim|sapatilha|bota|coturno|oxford|loafer|tenis/.test(sub(p));
export const sapatoCasual = (p?: Peca | null) => /tenis|rasteira|chinelo|papete/.test(sub(p));
export const sapatoSocial = (p?: Peca | null) => /scarpin|slingback|mule|sandalia|mocassim/.test(sub(p)) || botaLonga(p);
/** Bota de cano longo: acima do tornozelo até o joelho. Sem a informação, bota conta como de cano curto. */
export const botaLonga = (p?: Peca | null) => /bota/.test(sub(p)) && /cano longo|longa|montaria|over|acima do joelho/.test(sub(p));
export const botaCurta = (p?: Peca | null) => /bota|coturno|botina/.test(sub(p)) && !botaLonga(p);

/** Famílias de cor para as regras de tom sobre tom. */
const FAMILIA: Record<string, string> = {
  preto: "preto",
  grafite: "cinza-escuro",
  chumbo: "cinza-escuro",
  cinza: "cinza",
  prata: "cinza",
  branco: "claro",
  "off-white": "claro",
  creme: "claro",
  bege: "claro",
  nude: "claro",
  caramelo: "caramelo",
  marrom: "marrom",
  "azul-marinho": "marinho",
  "azul-escuro": "marinho",
  azul: "azul",
  "azul-claro": "azul",
  bordô: "vermelho",
  vinho: "vermelho",
  vermelho: "vermelho",
  pink: "vermelho",
  rosa: "vermelho",
  verde: "verde",
  "verde-oliva": "verde",
  "verde-água": "verde",
  "verde-sálvia": "verde",
  dourado: "dourado",
};
// Jeans funciona como neutro: combina com quase tudo, em qualquer tom de azul.
export const familia = (p?: Peca | null) => (p ? (eJeans(p) ? "jeans" : (FAMILIA[p.cor] ?? p.cor)) : "");
const neutra = (p?: Peca | null) => !!p && (eJeans(p) || (CORES[p.cor]?.neutra ?? true));
const tom = (p?: Peca | null) => (p ? (CORES[p.cor]?.tom ?? "medio") : "medio");
const cinzaQualquer = (p?: Peca | null) => ["cinza", "cinza-escuro"].includes(familia(p));
const rosado = (p?: Peca | null) => ["rosa", "pink", "vermelho"].includes(p?.cor ?? "");

/* ---------------- Peças-chave do pacote da Lígia (19/12/2026) ----------------
   Reconhecidas pelo id do catálogo ou pelos atributos, para valer também nas peças cadastradas no app. */

const ePreto = (p?: Peca | null) => !!p && p.cor === "preto";
const eCafe = (p?: Peca | null) => !!p && (["marrom", "caramelo"].includes(familia(p)) || /cafe/.test(sub(p)));
/** Vestido azul liso. */
export const eVestAzulLiso = (p?: Peca | null) =>
  !!p && (p.id === "vest-azul-liso" || (eVestido(p) && familia(p) === "azul" && p.padrao === "liso"));
/** Vestido listrado. */
export const eVestListrado = (p?: Peca | null) => !!p && (p.id === "vest-listrado" || (eVestido(p) && p.padrao === "listrado"));
/** Blazer príncipe-de-gales café (xadrez marrom). */
const eBlazerPrincipeCafe = (p?: Peca | null) =>
  !!p && p.tipo_slot === "bl" && (/principe/.test(sub(p)) || p.padrao === "xadrez") && eCafe(p);
const eSaiaPiedDePouleCinza = (p?: Peca | null) => eSaia(p) && /pied|pdp/.test(sub(p) + p!.id) && cinzaQualquer(p);

/* Sapatos prioritários: confortáveis, de salto bloco baixo ou baixo. */
const eSlingback = (s?: Peca | null) => /slingback/.test(sub(s)) && !/sapatilha/.test(sub(s));
export const eSlingbackCafe = (s?: Peca | null) => eSlingback(s) && (/cafe/.test(sub(s)) || s!.cor === "marrom");
export const eSlingbackOffWhite = (s?: Peca | null) => eSlingback(s) && (/off.?white/.test(sub(s)) || ["off-white", "creme", "branco"].includes(s!.cor));
export const eSlingbackPretoBaixo = (s?: Peca | null) => eSlingback(s) && s!.cor === "preto" && /baixo|bloco/.test(sub(s));
const confortavel = (s?: Peca | null) => /salto baixo|salto bloco|bloco|baixo|sapatilha|rasteira|tenis|mocassim/.test(sub(s));

/** Roupas do look só em preto liso. */
const pretoTotal = (l: Palco) => roupas(l).length > 0 && roupas(l).every((p) => ePreto(p) && !estampada(p));
/** Look claro ou de tons quentes (creme, bege, caramelo, marrom, bordô, vinho...). */
const claroOuQuente = (l: Palco) => roupas(l).some((p) => (["claro", "caramelo", "marrom", "vermelho", "dourado"].includes(familia(p)) && !eJeans(p)) || eBarrel(p));
/** Pede o café: marrom, caramelo, cetim, poá ou barrel. */
const pedeCafe = (l: Palco) => roupas(l).some((p) => eCafe(p) || /cetim/.test(sub(p)) || p.padrao === "poá" || eBarrel(p));

/* ---------------- Regras universais ---------------- */

/** Cada regra devolve um motivo curto quando veta, ou null. A primeira que vetar explica o "Evite". */
type Regra = (l: Palco) => string | null;

export const REGRAS_UNIVERSAIS: Regra[] = [
  // Estrutura
  (l) => (eVestido(l.top) && l.bot ? "Vestido já é a peça principal: dispensa a parte de baixo." : null),

  // Estampas
  (l) => {
    const est = roupas(l).filter(estampada);
    if (est.length < 2) return null;
    if (eSaia(l.bot) && estampada(l.bot) && estampada(l.bl)) return "Saia estampada com blazer estampado: use um blazer liso.";
    if (eSaia(l.bot) && estampada(l.bot) && estampada(l.top)) return "Saia estampada pede blusa lisa.";
    if (estampada(l.bl)) return `${est.find((p) => p !== l.bl)!.nome} com blazer ${l.bl!.padrao} mistura duas estampas. Use um blazer liso.`;
    return "Duas estampas no mesmo look competem. Deixe só uma.";
  },

  // Uniforme e legging
  (l) => (eUniforme(l.top) && l.bl ? "Polo de uniforme não pede blazer; use só com calça." : null),
  (l) => (eUniforme(l.top) && eSaia(l.bot) ? "Polo de uniforme pede calça, não saia." : null),
  (l) => (eLegging(l.bot) && (l.bl || eUniforme(l.top)) ? "Legging não combina com blazer nem com uniforme." : null),
  (l) => (eVestListrado(l.top) && l.bl && (estampada(l.bl) || !["preto", "cinza"].includes(familia(l.bl))) ? "Vestido listrado pede blazer liso cinza ou preto." : null),
  (l) => (eCalca(l.bot) && (familia(l.bot) === "marrom" || l.bot!.cor === "marrom") && eBlazerPrincipeCafe(l.bl) ? "Calça marrom com blazer príncipe-de-gales café pesa o look. Use outro blazer." : null),
  (l) => (eSaiaPiedDePouleCinza(l.bot) && l.bl && cinzaQualquer(l.bl) ? "Saia pied-de-poule cinza com blazer cinza some no tom. Use o blazer preto." : null),

  // Tom e contraste
  (l) =>
    l.bl?.cor === "preto" && [l.top, l.bot].some((p) => p?.cor === "azul-marinho")
      ? "Blazer preto com azul-marinho briga de tom."
      : null,
  (l) =>
    l.bl && l.bot && familia(l.bl) === familia(l.bot) && !["preto", "claro"].includes(familia(l.bl))
      ? `Blazer e ${eSaia(l.bot) ? "saia" : "calça"} no mesmo tom parecem a mesma cor e perdem o efeito.`
      : null,
  (l) => (l.bl && cinzaQualquer(l.bl) && [l.top, l.bot].some(cinzaQualquer) ? "Blazer cinza com grafite, chumbo ou cinza fica tom sobre tom." : null),
  (l) =>
    l.top && l.bot && familia(l.top) === familia(l.bot) && !["preto", "claro", "cinza"].includes(familia(l.top))
      ? "Peça de cima e de baixo no mesmo tom ficam pesadas. Troque uma delas."
      : null,
  (l) =>
    l.bl && l.top && l.bot && [l.top, l.bot, l.bl].every((p) => tom(p) === "claro")
      ? "Tudo em tons claros fica apagado. Traga uma peça escura."
      : null,
  (l) =>
    l.top && l.bot && !neutra(l.top) && !neutra(l.bot) && familia(l.top) !== familia(l.bot)
      ? `${l.bot.nome} pede uma blusa neutra: branco, creme, preto ou cinza.`
      : null,
  (l) => (rosado(l.top) && ["marrom", "caramelo"].includes(familia(l.bot)) ? "Rosa ou vermelho com caramelo ou marrom fica sem harmonia." : null),
];

/** Regras que envolvem o sapato (usadas ao validar e ao sugerir sapatos). */
export const REGRAS_SAPATO: Regra[] = [
  (l) => (l.shoe && eLegging(l.bot) && !/tenis/.test(sub(l.shoe)) ? "Legging pede tênis (All Star ou Fila)." : null),
  (l) => (l.shoe && pretoTotal(l) && ePreto(l.shoe) && (!l.bag || ePreto(l.bag)) ? "Tudo preto sem ponto de cor perde o efeito. Traga uma peça de cor." : null),
  (l) =>
    l.shoe &&
    eSlingbackOffWhite(l.shoe) &&
    (pretoTotal(l) || eUniforme(l.top) || eLegging(l.bot) || eJeans(l.bot) || (eVestido(l.top) && ePreto(l.top) && /midi/.test(sub(l.top))))
      ? "O slingback off-white não vai com preto total, polo, legging, jeans ou vestido midi preto."
      : null,
  (l) => (l.shoe && l.bl && /tenis/.test(sub(l.shoe)) ? "Blazer com tênis de corrida não combina; use um sapato fechado." : null),
  (l) => (l.shoe && roupas(l).some((p) => p.estacao === "frio") && l.shoe.estacao === "calor" ? "Peça de frio com sandália ou rasteira não combina." : null),
  (l) => (l.shoe && l.shoe.estacao === "frio" && roupas(l).some((p) => p.estacao === "calor") ? "Bota com peça de calor não combina." : null),
];

/* Sapatos que a pessoa pode escolher, mas que o Vestille não indicaria: a escolha fica livre e vem só uma nota. */
const OCASIOES_FORMAIS = ["Igreja", "Reunião executiva", "Evento"];

export function notaSapato(l: Palco, ocasioes: Ocasiao[] = []): string | null {
  const s = l.shoe;
  if (!s) return null;
  const adequado = /scarpin|slingback|mule|sandalia/.test(sub(s)) || botaLonga(s);
  if (/saia lapis/.test(sub(l.bot)) && !adequado)
    return "Com saia lápis, scarpin, slingback ou bota de cano longo valorizam mais o look. Se quiser, troque o sapato.";
  const formal = ocasioes.find((o) => OCASIOES_FORMAIS.includes(o));
  if (formal && botaCurta(s)) return `Para ${formal.toLowerCase()}, scarpin, slingback ou bota de cano longo costumam ficar mais adequados. Se quiser, troque o sapato.`;
  return null;
}

export function vetosUniversais(l: Palco): string[] {
  return [...REGRAS_UNIVERSAIS, ...REGRAS_SAPATO].map((r) => r(l)).filter((m): m is string => !!m);
}

/* ---------------- Regras pessoais ---------------- */

export function casa(p: Peca, c: Condicao) {
  const s = sem(p.subcategoria);
  return (
    (!c.categoria?.length || c.categoria.includes(p.categoria)) &&
    (!c.tipo_slot?.length || c.tipo_slot.includes(p.tipo_slot)) &&
    (!c.subcategoria?.length || c.subcategoria.some((t) => s.includes(sem(t)))) &&
    !c.exceto?.some((t) => s.includes(sem(t))) &&
    (!c.cor?.length || c.cor.includes(p.cor)) &&
    (!c.padrao?.length || c.padrao.includes(p.padrao))
  );
}

const falaDeSapato = (r: RegraUsuaria) => r.alvo.every((c) => c.categoria?.includes("sapato") || c.tipo_slot?.includes("shoe"));

/** Motivo pelo qual o look não serve para a ocasião segundo as regras da pessoa, ou null. */
export function vetoPessoal(l: Palco, ocasiao: Ocasiao, regras: RegraUsuaria[], comSapato = true): string | null {
  const pecas = todas(l);
  for (const r of regras) {
    if (!r.ativa || r.ocasiao !== ocasiao) continue;
    if (!comSapato && falaDeSapato(r)) continue;
    const algum = pecas.some((p) => r.alvo.some((c) => casa(p, c)));
    if (r.acao === "vetar" && algum) return r.mensagem ?? `${ocasiao}: este look tem uma peça que você vetou.`;
    if (r.acao === "exigir" && !algum) return r.mensagem ?? `${ocasiao}: falta uma peça que você exige.`;
  }
  return null;
}

/* ---------------- Ocasiões ---------------- */

const CASUAIS = ["Dia a dia", "Passeio"];

/** Ocasiões vizinhas: uma peça que serve para uma também serve para a outra. */
const VIZINHAS: Record<string, string[]> = {
  Passeio: ["Dia a dia"],
  "Dia a dia": ["Passeio"],
  Evento: ["Reunião executiva"],
};
const aceita = (p: Peca, o: Ocasiao) => p.ocasioes.includes(o) || (VIZINHAS[o] ?? []).some((v) => p.ocasioes.includes(v));

/** Ocasiões em que o conjunto de roupas funciona: o que todas as peças aceitam, menos o que as regras tiram. */
export function ocasioesDoLook(l: Palco, regras: RegraUsuaria[] = [], comSapato = true): Ocasiao[] {
  const rs = roupas(l);
  if (!rs.length) return [];
  const candidatas = [...new Set(rs.flatMap((p) => [...p.ocasioes, ...Object.keys(VIZINHAS)]))];
  let oc = candidatas.filter((o) => rs.every((p) => aceita(p, o)));
  if (eLegging(l.bot)) oc = oc.filter((o) => o === "Passeio"); // legging: só passeio
  if (eBarrel(l.bot)) oc = oc.filter((o) => ["Trabalho", "Dia a dia", "Passeio"].includes(o)); // barrel = jeans casual
  if (eCalca(l.bot)) oc = oc.filter((o) => o !== "Igreja"); // igreja: sempre saia ou vestido
  if (!eUniforme(l.top)) oc = oc.filter((o) => o !== "Uniforme");
  return oc.filter((o) => !vetoPessoal(l, o, regras, comSapato));
}

/* ---------------- Sapato ---------------- */

function pontuarSapato(l: Palco, s: Peca, ocasiao?: Ocasiao): number {
  let pts = 0;
  const formal = !!l.bl || eAlfaiataria(l.bot) || eVestido(l.top);
  if (l.top && s.cor === l.top.cor && !neutra(s)) pts += 4; // sapato repete a cor de destaque
  if (familia(s) === familia(l.top) && !neutra(s)) pts += 2;
  if (neutra(s)) pts += 1;
  if (l.bl && sapatoFechado(s) && !sapatoCasual(s)) pts += 3;
  if (formal && sapatoSocial(s)) pts += 1;
  if (l.bl && /scarpin|slingback/.test(sub(s))) pts += 1;
  if (eSaia(l.bot) && /scarpin|slingback|mule/.test(sub(s))) pts += 1;
  if (formal && sapatoCasual(s)) pts -= 4;
  if (eJeans(l.bot) && /mocassim|sapatilha|bota|coturno/.test(sub(s))) pts += 2;
  if (eUniforme(l.top) && /mocassim|sapatilha/.test(sub(s))) pts += 3;
  if (ocasiao && CASUAIS.includes(ocasiao) && (sapatoCasual(s) || /rasteira|sapatilha|mocassim/.test(sub(s)))) pts += 1;
  if (ocasiao && !CASUAIS.includes(ocasiao) && sapatoCasual(s)) pts -= 3;
  if (familia(l.bot) === "claro" && /bicolor|nude/.test(sub(s) + s.cor)) pts += 2;
  // Pacote da Lígia: prioridade aos confortáveis de salto bloco baixo ou baixo
  if (confortavel(s)) pts += 1;
  if (eSlingbackCafe(s)) pts += (claroOuQuente(l) ? 5 : 0) + (pedeCafe(l) ? 4 : 0);
  if (eSlingbackOffWhite(s) && claroOuQuente(l)) pts += 4;
  if (eSlingbackPretoBaixo(s)) pts += claroOuQuente(l) && !roupas(l).some(ePreto) ? 1 : 4;
  // Peças com sapato definido
  if (eVestAzulLiso(l.top))
    pts += /sapatilha/.test(sub(s)) && familia(s) === "caramelo" ? 20 : (/sandalia/.test(sub(s)) && s.cor === "nude") || /mule/.test(sub(s)) ? 12 : 0;
  if (eVestListrado(l.top)) pts += /sandalia/.test(sub(s)) && s.cor === "prata" ? 20 : /sandalia/.test(sub(s)) && s.cor === "nude" ? 12 : 0;
  if (s.status === "a caminho") pts -= 1;
  return pts;
}

/* ---------------- Bolsa ---------------- */

/** Bolsas que saíram do acervo (hobo marrom-chocolate, monogramas e mochila): não são mais sugeridas nem mostradas. */
export const bolsaAposentada = (p?: Peca | null) => !!p && p.tipo_slot === "bag" && /hobo|monograma|mochila/.test(sub(p));
const eBolsaBege = (b: Peca) => /estruturada|taupe/.test(sub(b)) || ["bege", "nude"].includes(b.cor);
const eTotePreta = (b: Peca) => ePreto(b) && /tote/.test(sub(b));
const eCrossbodyPreta = (b: Peca) => ePreto(b) && /crossbody|transversal/.test(sub(b));

function pontuarBolsa(l: Palco, b: Peca, ocasiao?: Ocasiao): number {
  const rs = roupas(l);
  const casual = eLegging(l.bot) || eJeans(l.bot) || ocasiao === "Passeio";
  const escuro = rs.some((p) => ["preto", "cinza", "cinza-escuro"].includes(familia(p)) || ["bordô", "vinho", "branco"].includes(p.cor));
  const quenteOuMarinho = rs.some((p) => (["caramelo", "marrom", "marinho", "dourado"].includes(familia(p)) || ["bege", "creme", "nude"].includes(p.cor)) && !eJeans(p));
  const formal = ["Trabalho", "Reunião executiva", "Igreja"].includes(ocasiao ?? "");
  if (eCrossbodyPreta(b)) return casual ? 10 : -10;
  if (casual) return -5;
  let pts = 0;
  if (eBolsaBege(b)) pts += (formal ? 3 : 0) + (quenteOuMarinho ? 4 : 0);
  if (eTotePreta(b)) pts += (escuro ? 4 : 0) + (pretoTotal(l) ? 2 : 0) + (eSaia(l.bot) && /lapis/.test(sub(l.bot)) && l.bl ? 2 : 0) + (eUniforme(l.top) && ePreto(l.top) ? 3 : 0);
  return pts;
}

/** A bolsa que melhor fecha o look (entre as que seguem no acervo), ou undefined. */
export function sugerirBolsa(l: Palco, pecas: Peca[], ocasiao?: Ocasiao): Peca | undefined {
  const melhor = pecas
    .filter((p) => p.tipo_slot === "bag" && !bolsaAposentada(p))
    .map((b) => ({ b, pts: pontuarBolsa(l, b, ocasiao) }))
    .filter((x) => x.pts > 0)
    .sort((a, b) => b.pts - a.pts || a.b.nome.localeCompare(b.b.nome))[0];
  return melhor?.b;
}

/** Sapatos que funcionam com o look (o primeiro é o principal). */
export function sugerirSapatos(l: Palco, pecas: Peca[], regras: RegraUsuaria[] = [], ocasiao?: Ocasiao, limite = 3): Peca[] {
  const sapatos = pecas.filter((p) => p.tipo_slot === "shoe");
  return sapatos
    .filter((s) => !ocasiao || !s.ocasioes.length || aceita(s, ocasiao))
    .filter((s) => {
      const com = { ...l, shoe: s };
      return !REGRAS_SAPATO.some((r) => r(com)) && !notaSapato(com, ocasiao ? [ocasiao] : []) && (!ocasiao || !vetoPessoal(com, ocasiao, regras));
    })
    .map((s) => ({ s, pts: pontuarSapato(l, s, ocasiao) }))
    .sort((a, b) => b.pts - a.pts || a.s.nome.localeCompare(b.s.nome))
    .slice(0, limite)
    .map((x) => x.s);
}

/* ---------------- Veredito ---------------- */

export interface Veredito {
  estado: "incompleto" | "ok" | "evite";
  /** Um motivo curto (Evite) ou uma dica (Combina). */
  motivo: string;
  ocasioes: Ocasiao[];
  sapatos: Peca[];
  /** Nota consultiva sobre o sapato escolhido (não impede nada). */
  nota?: string | null;
}

function dica(l: Palco, oc: Ocasiao[]): string {
  if (eUniforme(l.top)) return "Look de dia de uniforme: mantém a postura sem perder a elegância.";
  if (eLegging(l.bot)) return "Look de passeio, confortável e descontraído.";
  if (eVestido(l.top)) return l.bl ? "Vestido com blazer passa autoridade sem esforço." : "Vestido sozinho fica elegante para igreja e eventos.";
  if (l.bl && eAlfaiataria(l.bot)) return "Alfaiataria com blazer: autoridade para trabalho e reuniões.";
  if (eSaia(l.bot)) return "Saia com scarpin ou slingback fechado fica elegante e versátil.";
  if (eJeans(l.bot)) return "Jeans serve para trabalho casual e para passear.";
  if (!l.bl && oc.includes("Trabalho")) return "Sem blazer o look fica mais leve. Adicione um para o trabalho.";
  return "Cores e peças em harmonia.";
}

/** Avalia o que está no palco: Combina ou Evite, com motivo, ocasiões e sapatos indicados. */
export function avaliar(l: Palco, pecas: Peca[], regras: RegraUsuaria[] = [], ocasiao?: Ocasiao): Veredito {
  if (!completo(l)) return { estado: "incompleto", motivo: "Escolha uma peça de cima e uma de baixo, ou um vestido.", ocasioes: [], sapatos: [] };
  const vetos = vetosUniversais(l);
  if (vetos.length) return { estado: "evite", motivo: vetos[0], ocasioes: [], sapatos: [] };
  if (ocasiao) {
    const pessoal = vetoPessoal(l, ocasiao, regras, !!l.shoe);
    if (pessoal) return { estado: "evite", motivo: pessoal, ocasioes: [], sapatos: [] };
  }
  const ocasioes = ocasioesDoLook(l, regras, !!l.shoe);
  const sapatos = sugerirSapatos({ ...l, shoe: null }, pecas, regras, ocasiao ?? ocasioes[0]);
  return { estado: "ok", motivo: dica(l, ocasioes), ocasioes, sapatos, nota: notaSapato(l, ocasioes) };
}

/* ---------------- Combinações ---------------- */

export interface Look {
  palco: Palco;
  ocasioes: Ocasiao[];
  motivo: string;
}

/** Todas as combinações de roupas (sem sapato): cima × baixo × (sem blazer ou cada blazer), mais vestidos × blazers. */
export function* combinacoes(pecas: Peca[]): Generator<Palco> {
  const de = (s: Slot) => pecas.filter((p) => p.tipo_slot === s);
  const blazers: (Peca | null)[] = [null, ...de("bl")];
  for (const top of de("top")) for (const bot of de("bot")) for (const bl of blazers) yield { top, bot, bl };
  for (const top of de("dress")) for (const bl of blazers) yield { top, bot: null, bl };
}

/** Filtro de looks: ocasião e uma ou mais peças que precisam estar no look ("Looks com esta peça"). */
export interface FiltroLooks {
  ocasiao?: Ocasiao;
  com?: Peca;
  /** Várias peças escolhidas ao mesmo tempo (uma por lugar do palco). */
  comTodas?: Peca[];
}

/** Looks válidos já com sapato (e bolsa, quando alguma do acervo fecha o look). Sem sapato no guarda-roupa, o look não é sugerido. */
export function looksValidos(pecas: Peca[], regras: RegraUsuaria[] = [], filtro?: FiltroLooks): Look[] {
  const out: Look[] = [];
  const fixas = [...(filtro?.com ? [filtro.com] : []), ...(filtro?.comTodas ?? [])];
  const roupaFixa = fixas.filter((p) => !["shoe", "bag"].includes(p.tipo_slot));
  const sapatoFixo = fixas.find((p) => p.tipo_slot === "shoe");
  const bolsaFixa = fixas.find((p) => p.tipo_slot === "bag");
  for (const c of combinacoes(pecas)) {
    if (roupaFixa.some((f) => ![c.top, c.bot, c.bl].some((p) => p?.id === f.id))) continue;
    if (REGRAS_UNIVERSAIS.some((r) => r(c))) continue;
    const oc = ocasioesDoLook(c, regras, false);
    if (!oc.length || (filtro?.ocasiao && !oc.includes(filtro.ocasiao))) continue;
    const alvo = filtro?.ocasiao ?? oc[0];
    let shoe: Peca | undefined;
    if (sapatoFixo) {
      const s = sapatoFixo;
      const ok = !REGRAS_SAPATO.some((r) => r({ ...c, shoe: s })) && !notaSapato({ ...c, shoe: s }, oc) && (!s.ocasioes.length || oc.some((o) => aceita(s, o)));
      if (!ok) continue;
      shoe = s;
    } else shoe = sugerirSapatos(c, pecas, regras, alvo, 1)[0];
    if (!shoe) continue;
    const bag = bolsaFixa ?? sugerirBolsa({ ...c, shoe }, pecas, alvo);
    const palco: Palco = { ...c, shoe, ...(bag ? { bag } : {}) };
    if (REGRAS_SAPATO.some((r) => r(palco))) continue;
    const finais = oc.filter((o) => !vetoPessoal(palco, o, regras) && (!shoe!.ocasioes.length || aceita(shoe!, o)));
    if (!finais.length) continue;
    out.push({ palco, ocasioes: finais, motivo: dica(palco, finais) });
  }
  return out;
}

/** "Looks com esta peça": até `limite` looks variados, já com sapato e ocasiões. */
export function looksComPeca(peca: Peca, pecas: Peca[], regras: RegraUsuaria[] = [], limite = 8, ocasiao?: Ocasiao): Look[] {
  return variar(looksValidos(pecas, regras, { com: peca, ocasiao }), limite);
}

/** "Looks com estas peças": todas as escolhidas ao mesmo tempo (2 ou mais). `temFoto` põe na frente os looks com foto real salva. */
export function looksComPecas(
  escolhidas: Peca[],
  pecas: Peca[],
  regras: RegraUsuaria[] = [],
  limite = 8,
  temFoto?: (l: Look) => boolean,
): Look[] {
  const todos = looksValidos(pecas, regras, { comTodas: escolhidas });
  if (!temFoto) return variar(todos, limite);
  const comFoto = todos.filter(temFoto);
  return [...comFoto, ...variar(todos.filter((l) => !temFoto(l)), Math.max(0, limite - comFoto.length))].slice(0, Math.max(limite, comFoto.length));
}

/** Escolhe looks diferentes entre si: evita repetir a mesma peça muitas vezes. */
export function variar(looks: Look[], limite: number): Look[] {
  const usados = new Map<string, number>();
  const nota = (l: Look) => todas(l.palco).reduce((s, p) => s + (usados.get(p.id) ?? 0), 0) - l.ocasioes.length * 0.1;
  const restantes = [...looks];
  const out: Look[] = [];
  while (out.length < limite && restantes.length) {
    restantes.sort((a, b) => nota(a) - nota(b));
    const l = restantes.shift()!;
    out.push(l);
    todas(l.palco).forEach((p) => usados.set(p.id, (usados.get(p.id) ?? 0) + 1));
  }
  return out;
}

/** Peças que gerariam veto se entrassem no palco atual (para esmaecer na vitrine). */
export function pecasVetadas(l: Palco, pecas: Peca[]): Set<string> {
  const vetadas = new Set<string>();
  const temAlgo = todas(l).length > 0;
  if (!temAlgo) return vetadas;
  for (const p of pecas) {
    const lugar = lugarDaPeca(p);
    if (l[lugar]?.id === p.id) continue;
    const teste: Palco = { ...l, [lugar]: p };
    if (eVestido(p)) teste.bot = null;
    if (lugar === "bot" && eVestido(l.top)) continue; // trocar a parte de baixo tira o vestido: não é veto
    if ([...REGRAS_UNIVERSAIS, ...REGRAS_SAPATO].some((r) => r(teste))) vetadas.add(p.id);
  }
  return vetadas;
}
