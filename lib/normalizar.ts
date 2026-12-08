/* Converte textos livres (planilhas, respostas da IA, dados antigos do aparelho)
   para o vocabulário fixo do modelo de peças. */
import {
  CATEGORIAS,
  CORES,
  nomeDaPeca,
  SLOT_DA_CATEGORIA,
  type Categoria,
  type Estacao,
  type NovaPeca,
  type Padrao,
  type Status,
} from "./data";

const sem = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

const SINONIMOS_COR: [RegExp, string][] = [
  [/off.?white/, "off-white"],
  [/marfim|creme|perola/, "creme"],
  [/(cinza )?chumbo/, "chumbo"],
  [/grafite/, "grafite"],
  [/(azul.?)?marinho/, "azul-marinho"],
  [/azul (escuro|petroleo)|jeans escuro/, "azul-escuro"],
  [/azul (claro|bebe|celeste)/, "azul-claro"],
  [/azul/, "azul"],
  [/bordo|marsala/, "bordô"],
  [/vinho/, "vinho"],
  [/pink|fucsia|magenta/, "pink"],
  [/rosa/, "rosa"],
  [/vermelh/, "vermelho"],
  [/verde.?agua|turquesa/, "verde-água"],
  [/(verde.?)?(salvia|menta)/, "verde-sálvia"],
  [/(verde.?)?(oliva|militar)/, "verde-oliva"],
  [/verde/, "verde"],
  [/caramelo|camelo|conhaque/, "caramelo"],
  [/marrom|cafe|chocolate/, "marrom"],
  [/nude/, "nude"],
  [/bege|areia|kaki|caqui/, "bege"],
  [/dourad/, "dourado"],
  [/prata|prateado/, "prata"],
  [/cinza/, "cinza"],
  [/branc/, "branco"],
  [/pret/, "preto"],
];

/** Devolve a cor do vocabulário, ou null se não reconhecer. Em cores mistas ("preto e branco") vale a primeira. */
export function normalizarCor(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const t = sem(texto);
  if (CORES[texto.trim()]) return texto.trim();
  let melhor: { cor: string; pos: number } | null = null;
  for (const [re, cor] of SINONIMOS_COR) {
    const m = t.match(re);
    if (m && m.index !== undefined && (!melhor || m.index < melhor.pos)) melhor = { cor, pos: m.index };
  }
  return melhor?.cor ?? null;
}

export function normalizarPadrao(texto: string | null | undefined): Padrao {
  const t = sem(texto ?? "");
  if (/listr|riscad/.test(t)) return "listrado";
  if (/xadrez|principe|pied|tweed|tartan|vichy/.test(t)) return "xadrez";
  if (/poa|bolinh/.test(t)) return "poá";
  if (/estamp|floral|abstrat|animal|onca|zebra/.test(t)) return "estampado";
  return "liso";
}

export function normalizarEstacao(texto: string | null | undefined): Estacao {
  const t = sem(texto ?? "");
  if (/meia/.test(t)) return "meia-estação";
  if (/calor|verao/.test(t)) return "calor";
  if (/frio|inverno/.test(t)) return "frio";
  return "todas";
}

export function normalizarStatus(texto: string | null | undefined): Status {
  return /caminho/.test(sem(texto ?? "")) ? "a caminho" : "no guarda-roupa";
}

export function normalizarCategoria(texto: string | null | undefined): Categoria | null {
  const t = sem(texto ?? "");
  const exata = CATEGORIAS.find((c) => sem(c) === t);
  if (exata) return exata;
  if (/bolsa|mochila|clutch|\btote\b|carteira/.test(t)) return "bolsa";
  if (/vestido|macacao/.test(t)) return "vestido";
  if (/blazer|jaqueta|casaco|colete|terceira/.test(t)) return "blazer";
  if (/sapato|calcado|tenis|sandalia|scarpin|bota|mocassim|rasteira|sapatilha|mule|slingback|coturno/.test(t)) return "sapato";
  if (/calca|saia|short|bermuda|legging|pantalona|baixo/.test(t)) return "parte de baixo";
  if (/camis|blusa|regata|polo|top|cima|sueter|cardiga|body/.test(t)) return "parte de cima";
  return null;
}

/** Modelo antigo (até nov/2026), ainda salvo no aparelho de quem usou sem login. */
const TIPO_ANTIGO: Record<string, [Categoria, string] | null> = {
  camiseta: ["parte de cima", "camiseta"],
  camisa: ["parte de cima", "camisa"],
  jaqueta: ["blazer", "jaqueta"],
  calca: ["parte de baixo", "calça"],
  saia: ["parte de baixo", "saia"],
  vestido: ["vestido", "vestido"],
  calcado: ["sapato", "sapato"],
  bolsa: null,
};

interface PecaAntiga {
  id: string;
  nome: string;
  tipo?: string;
  cor?: string;
  occ?: string[];
  foto?: string;
  fotoPath?: string;
}

/** Converte uma peça do modelo antigo. Bolsas saem, porque não têm lugar no palco do look. */
export function daPecaAntiga<T extends PecaAntiga>(p: T): (NovaPeca & { id: string }) | null {
  if (!p.tipo) return null;
  const conv = TIPO_ANTIGO[p.tipo];
  if (!conv) return null;
  const [categoria, subcategoria] = conv;
  const cor = p.cor === "jeans" ? "azul" : (normalizarCor(p.cor) ?? "preto");
  return {
    ...(p as object),
    id: p.id,
    nome: p.nome,
    categoria,
    tipo_slot: SLOT_DA_CATEGORIA[categoria],
    subcategoria,
    cor,
    padrao: "liso",
    estacao: "todas",
    ocasioes: p.occ ?? [],
    status: "no guarda-roupa",
    foto: p.foto,
    fotoPath: p.fotoPath,
  };
}

/** Entrada livre (planilha, IA): tenta montar uma peça válida e diz o que faltou. */
export function normalizarPeca(raw: Record<string, unknown>): { peca: NovaPeca | null; avisos: string[] } {
  const avisos: string[] = [];
  const txt = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");
  const categoria = normalizarCategoria(txt("categoria")) ?? normalizarCategoria(txt("subcategoria"));
  if (!categoria) return { peca: null, avisos: ["Não deu para saber a categoria da peça."] };
  const cor = normalizarCor(txt("cor") || txt("cor_principal"));
  if (!cor) avisos.push(`Cor "${txt("cor") || txt("cor_principal")}" não reconhecida; confira.`);
  const lista = raw.ocasioes_possiveis ?? raw.ocasioes;
  const ocasioes = Array.isArray(lista) ? lista.filter((o): o is string => typeof o === "string") : [];
  return {
    avisos,
    peca: {
      nome: nomeDaPeca({ nome: txt("nome"), categoria, subcategoria: txt("subcategoria") || categoria, cor: cor ?? "preto" }),
      categoria,
      tipo_slot: SLOT_DA_CATEGORIA[categoria],
      subcategoria: txt("subcategoria") || categoria,
      cor: cor ?? "preto",
      padrao: normalizarPadrao(txt("padrao") || txt("estampa")),
      estacao: normalizarEstacao(txt("estacao") || txt("estacao_inferida")),
      ocasioes,
      status: normalizarStatus(txt("status")),
      observacoes: txt("observacoes") || undefined,
    },
  };
}
