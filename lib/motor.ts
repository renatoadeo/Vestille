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
export const eJeans = (p?: Peca | null) => /jeans/.test(sub(p));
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
    if (eSaia(l.bot) && estampada(l.bot) && estampada(l.top)) return "Saia estampada pede blusa lisa.";
    if (estampada(l.bl)) return `${est.find((p) => p !== l.bl)!.nome} com blazer ${l.bl!.padrao} mistura duas estampas. Use um blazer liso.`;
    return "Duas estampas no mesmo look competem. Deixe só uma.";
  },

  // Uniforme e legging
  (l) => (eUniforme(l.top) && l.bl ? "Polo de uniforme não pede blazer; use só com calça." : null),
  (l) => (eUniforme(l.top) && eSaia(l.bot) ? "Polo de uniforme pede calça, não saia." : null),
  (l) => (eLegging(l.bot) && (l.bl || eUniforme(l.top)) ? "Legging não combina com blazer nem com uniforme." : null),

  // Tom e contraste
  (l) =>
    l.bl?.cor === "preto" && [l.top, l.bot].some((p) => p?.cor === "azul-marinho")
      ? "Blazer preto com azul-marinho briga de tom."
      : null,
  (l) =>
    l.bl && l.bot && familia(l.bl) === familia(l.bot) && !["preto", "claro"].includes(familia(l.bl))
      ? `Blazer e ${eSaia(l.bot) ? "saia" : "calça"} no mesmo tom parecem a mesma cor e perdem o efeito.`
      : null,
  (l) => (l.bl && cinzaQualquer(l.bl) && cinzaQualquer(l.bot) ? "Blazer cinza com peça de baixo cinza fica tom sobre tom." : null),
  (l) =>
    l.top && l.bot && familia(l.top) === familia(l.bot) && !["preto", "claro", "cinza"].includes(familia(l.top))
      ? "Peça de cima e de baixo no mesmo tom ficam pesadas. Troque uma delas."
      : null,
  (l) =>
    l.bl && l.top && l.bot && [l.top, l.bot, l.bl].every((p) => p.cor === "preto" && !estampada(p))
      ? "Tudo preto sem cor perde o efeito. Use uma blusa de cor."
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
  (l) => (l.shoe && eLegging(l.bot) && !sapatoCasual(l.shoe) && !/sapatilha/.test(sub(l.shoe)) ? "Legging pede tênis, rasteira ou sapatilha." : null),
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
  if (eLegging(l.bot)) oc = oc.filter((o) => CASUAIS.includes(o));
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
  if (s.status === "a caminho") pts -= 1;
  return pts;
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

/** Looks válidos já com sapato. Sem sapato no guarda-roupa, o look não é sugerido. */
export function looksValidos(pecas: Peca[], regras: RegraUsuaria[] = [], filtro?: { ocasiao?: Ocasiao; com?: Peca }): Look[] {
  const out: Look[] = [];
  for (const c of combinacoes(pecas)) {
    if (filtro?.com && filtro.com.tipo_slot !== "shoe" && ![c.top, c.bot, c.bl].some((p) => p?.id === filtro.com!.id)) continue;
    if (REGRAS_UNIVERSAIS.some((r) => r(c))) continue;
    const oc = ocasioesDoLook(c, regras, false);
    if (!oc.length || (filtro?.ocasiao && !oc.includes(filtro.ocasiao))) continue;
    const alvo = filtro?.ocasiao ?? oc[0];
    let shoe: Peca | undefined;
    if (filtro?.com?.tipo_slot === "shoe") {
      const s = filtro.com;
      const ok = !REGRAS_SAPATO.some((r) => r({ ...c, shoe: s })) && !notaSapato({ ...c, shoe: s }, oc) && (!s.ocasioes.length || oc.some((o) => aceita(s, o)));
      if (!ok) continue;
      shoe = s;
    } else shoe = sugerirSapatos(c, pecas, regras, alvo, 1)[0];
    if (!shoe) continue;
    const palco = { ...c, shoe };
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
