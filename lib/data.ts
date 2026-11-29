/* Modelo de dados da Vestille: cada peça guarda atributos estruturados,
   que o motor de regras usa para montar e vetar looks. */

/** Lugar da peça no palco do look. Vestido ocupa o lugar da parte de cima e dispensa a de baixo. */
export type Slot = "top" | "dress" | "bot" | "bl" | "shoe";

export type Categoria = "parte de cima" | "vestido" | "parte de baixo" | "blazer" | "sapato";
export type Padrao = "liso" | "listrado" | "xadrez" | "poá" | "estampado";
export type Estacao = "todas" | "calor" | "meia-estação" | "frio";
export type Status = "no guarda-roupa" | "a caminho";
/** Ocasiões são texto livre: cada pessoa pode usar o próprio vocabulário. */
export type Ocasiao = string;

export interface Peca {
  id: string;
  nome: string;
  categoria: Categoria;
  tipo_slot: Slot;
  /** Ex.: camiseta, saia lápis, legging, scarpin, tênis. */
  subcategoria: string;
  /** Cor principal, uma das chaves de CORES. */
  cor: string;
  padrao: Padrao;
  estacao: Estacao;
  ocasioes: Ocasiao[];
  status: Status;
  observacoes?: string;
  foto?: string;
  fotoPath?: string;
}

export type NovaPeca = Omit<Peca, "id">;

export type Loja = "Shopee" | "Mercado Livre";

export interface Desejo extends Peca {
  loja: Loja;
  preco: string;
}

export interface PecaNoLook extends Peca {
  falta?: boolean;
}

/* ---------- Regras personalizadas (tabela user_rules) ---------- */

/** Descreve um grupo de peças. Dentro de cada campo vale "qualquer um"; entre campos vale "todos". */
export interface Condicao {
  categoria?: Categoria[];
  tipo_slot?: Slot[];
  /** Casa se a subcategoria contém algum destes termos (ex.: "calça" pega "calça jeans"). */
  subcategoria?: string[];
  /** Exclui subcategorias que contêm algum destes termos (ex.: calça, exceto jeans). */
  exceto?: string[];
  cor?: string[];
  padrao?: Padrao[];
}

export interface RegraUsuaria {
  id: string;
  /** Ocasião em que a regra vale, ex.: "Igreja". */
  ocasiao: Ocasiao;
  /** exigir: o look precisa ter ao menos uma peça que case com algum alvo. vetar: nenhuma peça pode casar. */
  acao: "exigir" | "vetar";
  /** Alternativas: basta casar com uma delas. */
  alvo: Condicao[];
  mensagem?: string;
  ativa: boolean;
}

/* ---------- Vocabulário ---------- */

export const CATEGORIAS: Categoria[] = ["parte de cima", "vestido", "parte de baixo", "blazer", "sapato"];

export const SLOT_DA_CATEGORIA: Record<Categoria, Slot> = {
  "parte de cima": "top",
  vestido: "dress",
  "parte de baixo": "bot",
  blazer: "bl",
  sapato: "shoe",
};

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  "parte de cima": "Parte de cima",
  vestido: "Vestido",
  "parte de baixo": "Parte de baixo",
  blazer: "Blazer",
  sapato: "Sapato",
};

/** Sugestões para o campo subcategoria (a pessoa pode digitar outra). */
export const SUBCATEGORIAS: Record<Categoria, string[]> = {
  "parte de cima": ["camiseta", "blusa", "camisa", "regata", "polo", "suéter", "cardigã"],
  vestido: ["vestido", "vestido midi", "vestido longo", "macacão"],
  "parte de baixo": ["calça", "calça alfaiataria", "calça jeans", "pantalona", "legging", "saia", "saia lápis", "bermuda"],
  blazer: ["blazer", "jaqueta", "jaqueta jeans", "casaco", "colete"],
  sapato: ["scarpin", "slingback", "mocassim", "sapatilha", "mule", "sandália", "rasteira", "bota", "coturno", "tênis"],
};

export const PADROES: Padrao[] = ["liso", "listrado", "xadrez", "poá", "estampado"];
export const ESTACOES: Estacao[] = ["todas", "calor", "meia-estação", "frio"];
export const STATUS: Status[] = ["no guarda-roupa", "a caminho"];

export const OCASIOES: Ocasiao[] = ["Dia a dia", "Trabalho", "Reunião executiva", "Igreja", "Evento", "Passeio", "Uniforme"];

export const FILTROS = ["Tudo", ...CATEGORIAS.map((c) => ROTULO_CATEGORIA[c])];

export interface InfoCor {
  hex: string;
  /** Claro, médio ou escuro: usado nas regras de contraste. */
  tom: "claro" | "medio" | "escuro";
  /** Neutras combinam com quase tudo. */
  neutra: boolean;
}

export const CORES: Record<string, InfoCor> = {
  preto: { hex: "#1E1E1E", tom: "escuro", neutra: true },
  grafite: { hex: "#3A3B3E", tom: "escuro", neutra: true },
  chumbo: { hex: "#4A4B4F", tom: "escuro", neutra: true },
  cinza: { hex: "#9A9A9A", tom: "medio", neutra: true },
  branco: { hex: "#F4F4F2", tom: "claro", neutra: true },
  "off-white": { hex: "#EEE9DD", tom: "claro", neutra: true },
  creme: { hex: "#EADFC8", tom: "claro", neutra: true },
  bege: { hex: "#D9C6A5", tom: "claro", neutra: true },
  nude: { hex: "#D8B89C", tom: "claro", neutra: true },
  caramelo: { hex: "#B07A45", tom: "medio", neutra: true },
  marrom: { hex: "#6A4630", tom: "escuro", neutra: true },
  "azul-marinho": { hex: "#22304F", tom: "escuro", neutra: true },
  "azul-escuro": { hex: "#2C4570", tom: "escuro", neutra: true },
  azul: { hex: "#4E6E99", tom: "medio", neutra: false },
  "azul-claro": { hex: "#A9C4E4", tom: "claro", neutra: false },
  bordô: { hex: "#6E2335", tom: "escuro", neutra: false },
  vinho: { hex: "#5A1E2C", tom: "escuro", neutra: false },
  vermelho: { hex: "#B8352F", tom: "medio", neutra: false },
  rosa: { hex: "#E3A6B4", tom: "claro", neutra: false },
  pink: { hex: "#D6417F", tom: "medio", neutra: false },
  verde: { hex: "#3F7A4A", tom: "medio", neutra: false },
  "verde-oliva": { hex: "#6B6F3A", tom: "medio", neutra: false },
  "verde-água": { hex: "#8FD1C4", tom: "claro", neutra: false },
  "verde-sálvia": { hex: "#A3B49A", tom: "claro", neutra: false },
  dourado: { hex: "#C9A646", tom: "medio", neutra: true },
  prata: { hex: "#BFC3C7", tom: "claro", neutra: true },
};

export const NEUTRAS = Object.keys(CORES).filter((c) => CORES[c].neutra);

/* ---------- Ícones (só para peças sem foto: desenho da roupa, nunca de corpo) ---------- */

export type Forma = "camiseta" | "camisa" | "blazer" | "calca" | "saia" | "vestido" | "sapato";

export const SHAPES: Record<Forma, string> = {
  camiseta: '<path d="M30 15 42 10q8 8 16 0l12 5 18 15-10 12-8-6v54H30V36l-8 6-10-12z"/>',
  camisa:
    '<path d="M30 14 43 9l7 10 7-10 13 5 18 18-9 11-9-7v54H30V40l-9 7-9-11z"/><path d="M50 19v70" fill="none"/>',
  blazer:
    '<path d="M30 14 43 9l7 9 7-9 13 5 16 14 4 60H76V42l-6-4v52H30V38l-6 4v48H10l4-60z"/><path d="M50 18v72" fill="none"/>',
  calca: '<path d="M30 10h40l4 82H56L50 40l-6 52H26z"/>',
  saia: '<path d="M34 15h32l16 70H18z"/>',
  vestido: '<path d="M38 8h6q6 8 12 0h6l2 24 16 58H20l16-58z"/>',
  sapato: '<path d="M12 60V48q8-2 18 2l16 8q24 2 40 8 4 6 0 12H14q-4-6-2-18z"/>',
};

export function formaDaPeca(p: Pick<Peca, "tipo_slot" | "subcategoria">): Forma {
  const sub = p.subcategoria.toLowerCase();
  switch (p.tipo_slot) {
    case "shoe":
      return "sapato";
    case "bl":
      return "blazer";
    case "dress":
      return "vestido";
    case "bot":
      return sub.includes("saia") ? "saia" : "calca";
    default:
      return sub.includes("camisa") || sub.includes("polo") ? "camisa" : "camiseta";
  }
}

/* ---------- Exemplos do modo visitante (sem dados de nenhuma pessoa real) ---------- */

const ex = (
  id: string,
  nome: string,
  categoria: Categoria,
  subcategoria: string,
  cor: string,
  ocasioes: Ocasiao[],
  extra: Partial<Peca> = {},
): Peca => ({
  id,
  nome,
  categoria,
  tipo_slot: SLOT_DA_CATEGORIA[categoria],
  subcategoria,
  cor,
  padrao: "liso",
  estacao: "todas",
  ocasioes,
  status: "no guarda-roupa",
  ...extra,
});

export const PECAS_EXEMPLO: Peca[] = [
  ex("ex-1", "Camiseta branca", "parte de cima", "camiseta", "branco", ["Dia a dia", "Passeio", "Trabalho", "Igreja", "Reunião executiva"]),
  ex("ex-2", "Camisa de linho bege", "parte de cima", "camisa", "bege", ["Trabalho", "Dia a dia", "Passeio"], { estacao: "calor" }),
  ex("ex-3", "Camiseta bordô", "parte de cima", "camiseta", "bordô", ["Dia a dia", "Trabalho", "Reunião executiva", "Igreja"]),
  ex("ex-4", "Blusa listrada", "parte de cima", "blusa", "preto", ["Dia a dia", "Passeio"], { padrao: "listrado" }),
  ex("ex-5", "Jeans escuro", "parte de baixo", "calça jeans", "azul-escuro", ["Dia a dia", "Passeio", "Trabalho", "Uniforme"]),
  ex("ex-6", "Calça de alfaiataria preta", "parte de baixo", "calça alfaiataria", "preto", ["Trabalho", "Reunião executiva", "Evento", "Dia a dia", "Uniforme"]),
  ex("ex-7", "Saia lápis cinza", "parte de baixo", "saia lápis", "cinza", ["Trabalho", "Igreja", "Reunião executiva"]),
  ex("ex-15", "Polo de uniforme", "parte de cima", "polo", "azul-marinho", ["Uniforme", "Dia a dia"]),
  ex("ex-8", "Vestido midi azul-marinho", "vestido", "vestido midi", "azul-marinho", ["Igreja", "Evento", "Trabalho"]),
  ex("ex-9", "Blazer preto", "blazer", "blazer", "preto", ["Trabalho", "Reunião executiva", "Evento"]),
  ex("ex-10", "Jaqueta jeans", "blazer", "jaqueta jeans", "azul", ["Dia a dia", "Passeio"], { estacao: "meia-estação" }),
  ex("ex-11", "Tênis branco", "sapato", "tênis", "branco", ["Dia a dia", "Passeio"]),
  ex("ex-12", "Mocassim marrom", "sapato", "mocassim", "marrom", ["Trabalho", "Dia a dia", "Uniforme", "Passeio"]),
  ex("ex-13", "Scarpin preto", "sapato", "scarpin", "preto", ["Trabalho", "Reunião executiva", "Igreja", "Evento"]),
  ex("ex-14", "Sandália nude", "sapato", "sandália", "nude", ["Evento", "Igreja", "Passeio"], { estacao: "calor" }),
];

export const DESEJOS_EXEMPLO: Desejo[] = [
  { ...ex("ex-101", "Blazer de linho", "blazer", "blazer", "bege", ["Trabalho", "Evento"]), loja: "Shopee", preco: "R$ 129,90" },
  { ...ex("ex-102", "Saia plissada", "parte de baixo", "saia", "rosa", ["Evento", "Dia a dia"]), loja: "Mercado Livre", preco: "R$ 89,90" },
];

export function lojaUrl(loja: Loja, busca: string) {
  const q = encodeURIComponent(busca);
  return loja === "Shopee" ? `https://shopee.com.br/search?keyword=${q}` : `https://lista.mercadolivre.com.br/${q}`;
}
