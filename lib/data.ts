export type Tipo =
  | "camiseta"
  | "camisa"
  | "jaqueta"
  | "calca"
  | "saia"
  | "vestido"
  | "calcado"
  | "bolsa";

export type Ocasiao = "Dia a dia" | "Trabalho" | "Festa";

export interface Peca {
  id: string;
  nome: string;
  tipo: Tipo;
  cor: string;
  occ: Ocasiao[];
  foto?: string;
  fotoPath?: string;
}

export interface Desejo extends Peca {
  loja: Loja;
  preco: string;
}

export type Loja = "Shopee" | "Mercado Livre";

export interface PecaNoLook extends Peca {
  falta?: boolean;
}

export const SHAPES: Record<Tipo, string> = {
  camiseta: '<path d="M30 15 42 10q8 8 16 0l12 5 18 15-10 12-8-6v54H30V36l-8 6-10-12z"/>',
  camisa:
    '<path d="M30 14 43 9l7 10 7-10 13 5 18 18-9 11-9-7v54H30V40l-9 7-9-11z"/><path d="M50 19v70" fill="none"/>',
  jaqueta:
    '<path d="M30 14 43 9l7 9 7-9 13 5 16 14 4 60H76V42l-6-4v52H30V38l-6 4v48H10l4-60z"/><path d="M50 18v72" fill="none"/>',
  calca: '<path d="M30 10h40l4 82H56L50 40l-6 52H26z"/>',
  saia: '<path d="M34 15h32l16 70H18z"/>',
  vestido: '<path d="M38 8h6q6 8 12 0h6l2 24 16 58H20l16-58z"/>',
  calcado: '<path d="M12 60V48q8-2 18 2l16 8q24 2 40 8 4 6 0 12H14q-4-6-2-18z"/>',
  bolsa: '<path d="M22 40h56l6 48H16z"/><path d="M36 40q0-22 14-22t14 22" fill="none"/>',
};

export const TIPO_NOME: Record<Tipo, string> = {
  camiseta: "Camiseta",
  camisa: "Camisa",
  jaqueta: "Jaqueta/Blazer",
  calca: "Calça",
  saia: "Saia",
  vestido: "Vestido",
  calcado: "Calçado",
  bolsa: "Bolsa",
};

export const CATEGORIA: Record<Tipo, string> = {
  camiseta: "Parte de cima",
  camisa: "Parte de cima",
  jaqueta: "Casaco",
  calca: "Parte de baixo",
  saia: "Parte de baixo",
  vestido: "Vestido",
  calcado: "Calçado",
  bolsa: "Acessório",
};

export const GRUPO: Record<Tipo, "top" | "bottom" | "dress" | "shoe" | "casaco" | "acc"> = {
  camiseta: "top",
  camisa: "top",
  jaqueta: "casaco",
  calca: "bottom",
  saia: "bottom",
  vestido: "dress",
  calcado: "shoe",
  bolsa: "acc",
};

export const CORES: Record<string, string> = {
  preto: "#1E1E1E",
  branco: "#F4F4F2",
  bege: "#D9C6A5",
  cinza: "#9A9A9A",
  jeans: "#4E6E99",
  "azul-marinho": "#22304F",
  "verde-oliva": "#6B6F3A",
  caramelo: "#B07A45",
  marrom: "#6A4630",
  vinho: "#6E2335",
  rosa: "#E3A6B4",
  vermelho: "#B8352F",
};

export const NEUTRAS = ["preto", "branco", "bege", "cinza", "jeans", "azul-marinho", "caramelo", "marrom"];

export const OCASIOES: Ocasiao[] = ["Dia a dia", "Trabalho", "Festa"];

export const FILTROS = ["Tudo", "Parte de cima", "Parte de baixo", "Vestido", "Casaco", "Calçado", "Acessório"];

export const PECAS_EXEMPLO: Peca[] = [
  { id: "ex-1", nome: "Camiseta básica", tipo: "camiseta", cor: "branco", occ: ["Dia a dia"] },
  { id: "ex-2", nome: "Camisa de linho", tipo: "camisa", cor: "bege", occ: ["Trabalho", "Dia a dia"] },
  { id: "ex-3", nome: "Camiseta vinho", tipo: "camiseta", cor: "vinho", occ: ["Dia a dia"] },
  { id: "ex-4", nome: "Calça jeans reta", tipo: "calca", cor: "jeans", occ: ["Dia a dia"] },
  { id: "ex-5", nome: "Calça de alfaiataria", tipo: "calca", cor: "preto", occ: ["Trabalho", "Festa"] },
  { id: "ex-6", nome: "Saia midi", tipo: "saia", cor: "verde-oliva", occ: ["Trabalho", "Dia a dia"] },
  { id: "ex-7", nome: "Vestido midi", tipo: "vestido", cor: "azul-marinho", occ: ["Festa", "Trabalho"] },
  { id: "ex-8", nome: "Jaqueta jeans", tipo: "jaqueta", cor: "jeans", occ: ["Dia a dia"] },
  { id: "ex-9", nome: "Tênis branco", tipo: "calcado", cor: "branco", occ: ["Dia a dia"] },
  { id: "ex-10", nome: "Mocassim", tipo: "calcado", cor: "marrom", occ: ["Trabalho"] },
  { id: "ex-11", nome: "Sandália de tiras", tipo: "calcado", cor: "preto", occ: ["Festa"] },
  { id: "ex-12", nome: "Bolsa estruturada", tipo: "bolsa", cor: "caramelo", occ: ["Trabalho", "Festa"] },
];

export const DESEJOS_EXEMPLO: Desejo[] = [
  { id: "ex-101", nome: "Blazer de linho", tipo: "jaqueta", cor: "bege", occ: ["Trabalho", "Festa"], loja: "Shopee", preco: "R$ 129,90" },
  { id: "ex-102", nome: "Saia plissada", tipo: "saia", cor: "rosa", occ: ["Festa", "Dia a dia"], loja: "Mercado Livre", preco: "R$ 89,90" },
];

export function lojaUrl(loja: Loja, busca: string) {
  const q = encodeURIComponent(busca);
  return loja === "Shopee" ? `https://shopee.com.br/search?keyword=${q}` : `https://lista.mercadolivre.com.br/${q}`;
}
