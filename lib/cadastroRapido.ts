/* Cadastro sem foto: peças básicas para marcar e uma leitura local de listas escritas
   ("1 blazer preto, 2 camisas brancas…"). A leitura local é o plano B quando a IA não está disponível
   (visitante sem conta, cota gratuita esgotada): pega quantidade, tipo, cor, padrão e ocasião por palavras-chave. */
import { OCASIOES, SLOT_DA_CATEGORIA, type Categoria, type Estacao, type NovaPeca, type Ocasiao } from "./data";
import { desenhoDaPeca, type Desenho } from "./ilustracao";
import { normalizarCor, normalizarPadrao } from "./normalizar";

const sem = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/** Ocasiões em que cada tipo de peça costuma caber; a pessoa ajusta depois. */
const OCASIOES_DO_DESENHO: Record<Desenho, Ocasiao[]> = {
  camiseta: ["Dia a dia", "Passeio"],
  regata: ["Dia a dia", "Passeio"],
  polo: ["Dia a dia", "Passeio", "Trabalho"],
  blusa: ["Dia a dia", "Trabalho", "Passeio"],
  camisa: ["Trabalho", "Reunião executiva", "Dia a dia", "Igreja"],
  sueter: ["Dia a dia", "Trabalho", "Passeio"],
  cardiga: ["Dia a dia", "Trabalho", "Passeio"],
  blazer: ["Trabalho", "Reunião executiva", "Evento", "Igreja"],
  jaqueta: ["Dia a dia", "Passeio"],
  casaco: ["Trabalho", "Dia a dia", "Passeio"],
  calca: ["Trabalho", "Reunião executiva", "Evento", "Igreja"],
  jeans: ["Dia a dia", "Passeio", "Trabalho"],
  pantalona: ["Trabalho", "Evento", "Passeio"],
  legging: ["Dia a dia"],
  bermuda: ["Dia a dia", "Passeio"],
  saia: ["Dia a dia", "Igreja", "Passeio"],
  "saia-lapis": ["Trabalho", "Reunião executiva", "Igreja"],
  "saia-midi": ["Igreja", "Evento", "Trabalho"],
  vestido: ["Evento", "Igreja", "Passeio"],
  "vestido-reto": ["Evento", "Trabalho", "Igreja"],
  macacao: ["Evento", "Passeio"],
  tenis: ["Dia a dia", "Passeio"],
  scarpin: ["Trabalho", "Reunião executiva", "Evento", "Igreja"],
  mocassim: ["Trabalho", "Dia a dia", "Passeio"],
  bota: ["Dia a dia", "Trabalho", "Passeio"],
  sandalia: ["Passeio", "Evento", "Igreja"],
  sapatilha: ["Dia a dia", "Trabalho", "Igreja"],
  bolsa: ["Dia a dia", "Trabalho", "Passeio", "Evento"],
};

const ESTACAO_DO_DESENHO: Partial<Record<Desenho, Estacao>> = {
  regata: "calor",
  bermuda: "calor",
  sandalia: "calor",
  sueter: "frio",
  casaco: "frio",
  bota: "frio",
  cardiga: "meia-estação",
  jaqueta: "meia-estação",
};

export function ocasioesPadrao(p: Pick<NovaPeca, "tipo_slot" | "subcategoria">): Ocasiao[] {
  return OCASIOES_DO_DESENHO[desenhoDaPeca(p)];
}

/** Monta uma peça completa a partir do essencial; o resto vem dos padrões do tipo. */
export function pecaRapida(nome: string, categoria: Categoria, subcategoria: string, cor: string, extra: Partial<NovaPeca> = {}): NovaPeca {
  const base = { tipo_slot: SLOT_DA_CATEGORIA[categoria], subcategoria };
  const desenho = desenhoDaPeca(base);
  return {
    nome,
    categoria,
    ...base,
    cor,
    padrao: "liso",
    estacao: ESTACAO_DO_DESENHO[desenho] ?? "todas",
    ocasioes: OCASIOES_DO_DESENHO[desenho],
    status: "no guarda-roupa",
    ...extra,
  };
}

/* ---------- Peças básicas (closet vazio) ---------- */

export interface Basica {
  id: string;
  peca: NovaPeca;
}

const b = (id: string, nome: string, categoria: Categoria, sub: string, cor: string, extra?: Partial<NovaPeca>): Basica => ({
  id,
  peca: pecaRapida(nome, categoria, sub, cor, extra),
});

/** As peças curinga que quase todo guarda-roupa tem. */
export const BASICAS: Basica[] = [
  b("camiseta-branca", "Camiseta branca", "parte de cima", "camiseta", "branco", { ocasioes: ["Dia a dia", "Passeio", "Trabalho"] }),
  b("camiseta-preta", "Camiseta preta", "parte de cima", "camiseta", "preto", { ocasioes: ["Dia a dia", "Passeio", "Trabalho"] }),
  b("camisa-social", "Camisa social branca", "parte de cima", "camisa", "branco"),
  b("camisa-azul", "Camisa azul-clara", "parte de cima", "camisa", "azul-claro", { ocasioes: ["Trabalho", "Dia a dia", "Passeio"] }),
  b("sueter-cinza", "Suéter cinza", "parte de cima", "suéter", "cinza"),
  b("blazer-preto", "Blazer preto", "blazer", "blazer", "preto"),
  b("jaqueta-jeans", "Jaqueta jeans", "blazer", "jaqueta jeans", "azul"),
  b("trench-bege", "Trench coat bege", "blazer", "casaco", "bege", { estacao: "meia-estação" }),
  b("calca-jeans", "Calça jeans", "parte de baixo", "calça jeans", "azul-escuro"),
  b("calca-alfaiataria", "Calça de alfaiataria preta", "parte de baixo", "calça alfaiataria", "preto"),
  b("saia-midi", "Saia midi preta", "parte de baixo", "saia midi", "preto"),
  b("vestido-preto", "Vestido preto", "vestido", "vestido tubinho", "preto"),
  b("tenis-branco", "Tênis branco", "sapato", "tênis", "branco"),
  b("scarpin-preto", "Scarpin preto", "sapato", "scarpin", "preto"),
  b("mocassim-marrom", "Mocassim marrom", "sapato", "mocassim", "marrom"),
];

/* ---------- Leitura local de listas ---------- */

/** Do mais específico para o mais genérico: "camiseta" antes de "camisa", "calça jeans" antes de "calça". */
const TIPOS: [RegExp, Categoria, string][] = [
  [/macac(ao|oes|aozinho)/, "vestido", "macacão"],
  [/vestid\w* (midi)/, "vestido", "vestido midi"],
  [/vestid\w* long/, "vestido", "vestido longo"],
  [/tubinho|pretinho/, "vestido", "vestido tubinho"],
  [/vestid/, "vestido", "vestido"],
  [/jaqueta\w* jeans/, "blazer", "jaqueta jeans"],
  [/blazer|palet/, "blazer", "blazer"],
  [/jaqueta|bomber|corta.?vento/, "blazer", "jaqueta"],
  [/casac|sobretudo|trench|parka/, "blazer", "casaco"],
  [/colete/, "blazer", "colete"],
  [/cardig/, "parte de cima", "cardigã"],
  [/sueter|tricot|trico\b|moletom|blusa de (la|frio)/, "parte de cima", "suéter"],
  [/camiset|t-?shirt/, "parte de cima", "camiseta"],
  [/polo/, "parte de cima", "polo"],
  [/regat/, "parte de cima", "regata"],
  [/camis/, "parte de cima", "camisa"],
  [/blus|cropped|top\b|body\b/, "parte de cima", "blusa"],
  [/calca\w* jeans|\bjeans\b/, "parte de baixo", "calça jeans"],
  [/alfaiataria|calca\w* social|calca\w* de (linho|sarja)/, "parte de baixo", "calça alfaiataria"],
  [/pantalona|wide leg/, "parte de baixo", "pantalona"],
  [/legging/, "parte de baixo", "legging"],
  [/bermud|short/, "parte de baixo", "bermuda"],
  [/saia\w* lapis/, "parte de baixo", "saia lápis"],
  [/saia\w* (midi|long|plissad)/, "parte de baixo", "saia midi"],
  [/saia/, "parte de baixo", "saia"],
  [/calca/, "parte de baixo", "calça"],
  [/tenis/, "sapato", "tênis"],
  [/scarpin|salto/, "sapato", "scarpin"],
  [/slingback/, "sapato", "slingback"],
  [/mocassi|loafer|oxford|sapato social|dockside/, "sapato", "mocassim"],
  [/coturno/, "sapato", "coturno"],
  [/bota/, "sapato", "bota"],
  [/rasteir|chinelo/, "sapato", "rasteira"],
  [/sandali/, "sapato", "sandália"],
  [/sapatilh/, "sapato", "sapatilha"],
  [/\bmule/, "sapato", "mule"],
  [/sapato/, "sapato", "mocassim"],
];

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
// Mais longas primeiro, para "uma" não ser lida como "um" + "a"
const PALAVRA_NUMERO = Object.keys(NUMEROS)
  .sort((a, b) => b.length - a.length)
  .join("|");

const OCASIAO_POR_PALAVRA: [RegExp, Ocasiao][] = [
  [/trabalh|escritorio|social/, "Trabalho"],
  [/reuni|executiv/, "Reunião executiva"],
  [/festa|evento|casamento|formatura|balada/, "Evento"],
  [/igreja|culto|missa/, "Igreja"],
  [/passeio|praia|viagem|fim de semana/, "Passeio"],
  [/uniforme/, "Uniforme"],
];

/** Plural simples para o nome: "camisas brancas" vira "camisa branca". */
function singular(frase: string): string {
  const fixas = /^(jeans|tenis|tênis|lapis|lápis|mais|meus|minhas|mocassins)$/i;
  return frase
    .split(/\s+/)
    .map((p) => {
      if (/^mocassins$/i.test(p)) return p.slice(0, -2) + "m";
      if (fixas.test(p) || p.length < 4) return p;
      if (/ões$/i.test(p)) return p.slice(0, -3) + "ão";
      if (/eres$/i.test(p)) return p.slice(0, -2);
      if (/[aeiouáéíóúâêô]s$/i.test(p)) return p.slice(0, -1);
      return p;
    })
    .join(" ");
}

/** Separa a lista em itens: vírgula, ponto e vírgula, linha, "+" ou " e " antes de uma quantidade. */
export function separarItens(texto: string): string[] {
  return dividirNoE(
    texto
    .split(new RegExp(`[,;\\n+•]|\\s+e\\s+(?=(?:\\d+|${PALAVRA_NUMERO})\\s)|\\.\\s+`, "i"))
      .map((t) => (t ?? "").trim().replace(/\.$/, ""))
      .filter((t) => t.length > 1),
  );
}

/** "sandália caramelo e bota marrom" são duas peças; "camisa preta e branca" é uma: só divide quando os dois lados citam uma peça. */
function dividirNoE(trechos: string[]): string[] {
  const temPeca = (t: string) => TIPOS.some(([re]) => re.test(sem(t)));
  return trechos.flatMap((t) => {
    const partes = t.split(/\s+e\s+/i);
    const saida: string[] = [];
    for (const parte of partes) {
      if (saida.length && !temPeca(parte)) saida[saida.length - 1] += ` e ${parte}`;
      else saida.push(parte);
    }
    // Um começo sem peça ("tenho") gruda no seguinte
    if (saida.length > 1 && !temPeca(saida[0])) saida.splice(0, 2, `${saida[0]} e ${saida[1]}`);
    return saida;
  });
}

export interface ItemLido {
  quantidade: number;
  peca: NovaPeca;
  /** A cor não veio no texto: o cartão pede para conferir. */
  semCor?: boolean;
}

/** Lê um item ("2 camisas brancas") ou devolve null se não reconhecer uma roupa ou sapato. */
export function lerItem(trecho: string): ItemLido | null {
  let t = trecho
    .trim()
    .replace(/^[-–•*]\s*/, "")
    .replace(/^(e\s+)?(eu\s+)?(tenho|possuo|comprei|uso)\s+/i, "");
  let quantidade = 1;
  const num = new RegExp(`^(\\d+|${PALAVRA_NUMERO})\\s*(x\\s+)?`, "i").exec(sem(t));
  if (num) {
    quantidade = Math.min(10, Math.max(1, NUMEROS[num[1]] ?? parseInt(num[1], 10)));
    t = t.slice(num[0].length).trim();
  }
  const s = sem(t);
  const tipo = TIPOS.find(([re]) => re.test(s));
  if (!tipo) return null;
  const [, categoria, subcategoria] = tipo;
  const corLida = normalizarCor(t);
  const cor = corLida ?? (subcategoria.includes("jeans") ? "azul" : "preto");
  const ocasioesLidas = OCASIAO_POR_PALAVRA.filter(([re]) => re.test(s)).map(([, o]) => o);
  let nome = quantidade > 1 ? singular(t) : t;
  nome = nome.replace(/\s+(para|pra|de|do)\s+(o\s+|a\s+)?(trabalho|festa|igreja|evento|passeio|praia)\b.*$/i, "");
  nome = nome.charAt(0).toUpperCase() + nome.slice(1);
  const extra: Partial<NovaPeca> = { padrao: normalizarPadrao(t) };
  if (/linho|regata|bermuda|short/.test(s)) extra.estacao = "calor";
  if (/\bla\b|tricot|trico\b|couro|veludo|l[aã] /.test(s)) extra.estacao = "frio";
  if (ocasioesLidas.length) extra.ocasioes = OCASIOES.filter((o) => ocasioesLidas.includes(o));
  return { quantidade, peca: pecaRapida(nome, categoria, subcategoria, cor, extra), ...(corLida ? {} : { semCor: true }) };
}

/** Lista inteira: devolve o que reconheceu e os trechos que não entendeu. */
export function lerListaLocal(texto: string): { itens: ItemLido[]; ignorados: string[] } {
  const itens: ItemLido[] = [];
  const ignorados: string[] = [];
  for (const trecho of separarItens(texto)) {
    const lido = lerItem(trecho);
    if (lido) itens.push(lido);
    else ignorados.push(trecho);
  }
  return { itens, ignorados };
}

/** Repete cada item pela quantidade, numerando os nomes iguais ("Camisa branca 2"). Máximo de 40 peças por lista. */
export function expandir(itens: { quantidade: number; peca: NovaPeca }[]): NovaPeca[] {
  const saida: NovaPeca[] = [];
  for (const { quantidade, peca } of itens)
    for (let i = 0; i < quantidade && saida.length < 40; i++) saida.push(quantidade > 1 ? { ...peca, nome: `${peca.nome} ${i + 1}` } : peca);
  return saida;
}
