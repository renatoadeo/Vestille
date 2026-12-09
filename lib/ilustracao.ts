/* Ilustrações editoriais das peças sem foto: desenho plano da roupa, de frente, como num flat-lay de estúdio.
   A silhueta é preenchida com a cor da peça (e o padrão, quando há), com contorno de 1px e costuras em traço fino.
   Tudo é SVG gerado no aparelho: não custa cota de IA, abre na hora e fica nítido em qualquer tamanho.
   viewBox 0 0 100 100; a peça ocupa o centro, com respiro nas bordas. */
import type { Peca } from "./data";

export type Desenho =
  | "camiseta"
  | "regata"
  | "polo"
  | "blusa"
  | "camisa"
  | "sueter"
  | "cardiga"
  | "blazer"
  | "jaqueta"
  | "casaco"
  | "calca"
  | "jeans"
  | "pantalona"
  | "legging"
  | "bermuda"
  | "saia"
  | "saia-lapis"
  | "saia-midi"
  | "vestido"
  | "vestido-reto"
  | "macacao"
  | "tenis"
  | "scarpin"
  | "mocassim"
  | "bota"
  | "sandalia"
  | "sapatilha"
  | "bolsa";

/** corpo: silhuetas preenchidas; costura: linhas de detalhe; pesponto: costura tracejada (jeans). */
interface Figura {
  corpo: string;
  costura?: string;
  pesponto?: string;
  /** Botões e ilhoses: círculos preenchidos com a cor da costura. */
  botoes?: [number, number][];
  /** Enquadramento próprio (sapatos são baixos: o recorte os aproxima). */
  vb?: string;
}

const manga = {
  curta: "M35 14Q50 23 65 14L83 21 92 37 80 43 74 37V90H26V37L20 43 8 37 17 21Z",
  longa: "M36 13Q50 22 64 13L81 19Q86 40 90 72L80 74 74 42V90H26V42L20 74 10 72Q14 40 19 19Z",
};

export const FIGURAS: Record<Desenho, Figura> = {
  camiseta: {
    corpo: manga.curta,
    costura: "M38 15.5Q50 25 62 15.5M14 33.5 23 39M86 33.5 77 39M26 86H74",
  },
  regata: {
    corpo: "M37 9H42Q50 31 58 9H63Q64 26 74 32V90H26V32Q36 26 37 9Z",
    costura: "M26 86H74",
  },
  polo: {
    corpo: manga.curta,
    costura: "M35 14 41 23 50 20 59 23 65 14M50 20V36M14 33.5 23 39M86 33.5 77 39M26 86H74",
    botoes: [
      [50, 26],
      [50, 32],
    ],
  },
  blusa: {
    corpo: "M36 13Q44 14 50 30Q56 14 64 13L80 20 90 36 79 42 72 35Q74 62 78 90H22Q26 62 28 35L21 42 10 36 20 20Z",
    costura: "M36 13Q44 16 50 30Q56 16 64 13M28 46Q50 50 72 46",
  },
  camisa: {
    corpo: "M36 12 44 9 50 17 56 9 64 12 81 19Q86 40 90 72L80 74 74 42V92H26V42L20 74 10 72Q14 40 19 19Z",
    costura: "M44 9 40 18 50 21M56 9 60 18 50 21M50 21V92M12 66 21 68M88 66 79 68M60 34H68",
    botoes: [
      [50, 30],
      [50, 42],
      [50, 54],
      [50, 66],
      [50, 78],
    ],
  },
  sueter: {
    corpo: manga.longa,
    costura:
      "M39 14.5Q50 25 61 14.5M26 84H74M30 84V90M36 84V90M42 84V90M48 84V90M54 84V90M60 84V90M66 84V90M11.5 66 20.5 68M88.5 66 79.5 68",
  },
  cardiga: {
    corpo: manga.longa,
    costura: "M36 13 50 44V90M64 13 50 44M26 84H74M11.5 66 20.5 68M88.5 66 79.5 68",
    botoes: [
      [50, 52],
      [50, 62],
      [50, 72],
    ],
  },
  blazer: {
    corpo: "M34 12 44 9 50 15 56 9 66 12 82 20Q86 46 88 76L78 77 74 44V92H26V44L22 77 12 76Q14 46 18 20Z",
    costura: "M44 9 40 22 46 25 50 52M56 9 60 22 54 25 50 52M50 52 49 92M29 68H41M59 68H71M60 38H68M13.5 70 22.5 71M86.5 70 77.5 71",
    botoes: [
      [50, 60],
      [49.6, 70],
    ],
  },
  jaqueta: {
    corpo: "M35 12 44 9 50 15 56 9 65 12 81 19Q86 42 88 70L78 71 74 42V82H26V42L22 71 12 70Q14 42 19 19Z",
    costura: "M44 9 40 19 50 22M56 9 60 19 50 22M50 22V82M26 75H74M31 32H45V42H31ZM55 32H69V42H55Z",
    pesponto: "M28 73H72M32 36H44M56 36H68",
    botoes: [
      [50, 30],
      [50, 50],
      [50, 64],
      [38, 37.5],
      [62, 37.5],
    ],
  },
  casaco: {
    corpo: "M35 10 44 7 50 13 56 7 65 10 81 18Q86 46 88 74L78 75 74 42 78 96H22L26 42 22 75 12 74Q14 46 19 18Z",
    costura: "M44 7 39 22 46 25 51 50M56 7 61 22 54 25 51 50M51 50 52 96M29 50H71M26 66H40M60 66H74",
    botoes: [
      [57, 58],
      [57, 70],
      [43, 58],
      [43, 70],
    ],
  },
  calca: {
    corpo: "M30 8H70L76 94H56L50 34 44 94H24Z",
    costura: "M30 14H70M38 20 34 92M62 20 66 92M50 14V30",
  },
  jeans: {
    corpo: "M30 8H70L76 94H56L50 34 44 94H24Z",
    costura: "M30 14H70M31 14Q37 24 43 14M69 14Q63 24 57 14M50 14V28Q49 33 45 33",
    pesponto: "M31 16Q37 27 45 16M69 16Q63 27 55 16M52 16V30Q51 36 46 35M25.4 88H43.6M56.4 88H74.6",
    botoes: [[50, 11]],
  },
  pantalona: {
    corpo: "M32 8H68L84 94H54L50 36 46 94H16Z",
    costura: "M32 14H68M40 22 30 92M60 22 70 92",
  },
  legging: {
    corpo: "M34 8H66L64 94H54L50 30 46 94H36Z",
    costura: "M34 14H66",
  },
  bermuda: {
    corpo: "M30 18H70L76 68H54L50 44 46 68H24Z",
    costura: "M30 24H70M31 24Q37 32 43 24M69 24Q63 32 57 24M50 24V38M25 63H45M55 63H75",
  },
  saia: {
    corpo: "M34 14H66L82 84H18Z",
    costura: "M34 20H66M50 20V28",
  },
  "saia-lapis": {
    corpo: "M34 12H66L69 88H31Z",
    costura: "M34 18H66M50 74V88M40 18V30M60 18V30",
  },
  "saia-midi": {
    corpo: "M35 10H65L78 94H22Z",
    costura: "M35 16H65M42 16 34 94M50 16V94M58 16 66 94",
  },
  vestido: {
    corpo: "M39 8H44Q50 16 56 8H61L62 30Q64 35 60 39L80 92H20L40 39Q36 35 38 30Z",
    costura: "M39.5 39H60.5M44 8Q50 19 56 8",
  },
  "vestido-reto": {
    corpo: "M37 8H44Q50 17 56 8H63L66 28 63 42 67 92H33L37 42 34 28Z",
    costura: "M44 8Q50 20 56 8M36 42H64M50 80V92",
  },
  macacao: {
    corpo: "M38 8H44Q50 17 56 8H62L64 30 62 40H70L76 94H56L50 56 44 94H24L30 40H38L36 30Z",
    costura: "M30 40H70M44 8Q50 20 56 8M50 40V52",
  },
  tenis: {
    vb: "4 26 92 66",
    corpo: "M10 70Q8 54 20 52L38 47Q46 42 54 48L78 58Q92 60 92 69V76H10Z",
    costura: "M10 70H92M40 50 46 60M46 48 52 58M52 50 56 57M66 54Q70 62 78 64M18 54Q24 62 22 70",
    botoes: [[16, 74]],
  },
  scarpin: {
    vb: "12 26 88 74",
    corpo: "M20 44Q17 58 21 66V84H25L30 70Q48 70 64 78H90Q96 77 94 72Q88 64 72 62Q58 62 50 60Q36 56 28 44Z",
    costura: "M30 70Q48 67 64 75H92",
  },
  mocassim: {
    vb: "4 30 92 62",
    corpo: "M10 66Q12 52 24 52L50 54Q72 52 88 60Q95 67 90 74H12Q8 72 10 66Z",
    costura: "M44 54Q58 60 76 56M54 60H64M12 70H90",
  },
  bota: {
    vb: "12 4 82 82",
    corpo: "M26 12H48L50 56Q70 58 86 64Q93 70 88 78H22L24 50Z",
    costura: "M27 18H48M22 72H88M44 12V54",
    botoes: [[24, 78]],
  },
  sandalia: {
    vb: "4 36 92 54",
    corpo:
      "M10 72Q10 68 16 68H86Q93 68 92 74Q90 78 84 78H14Q10 77 10 72ZM28 68Q38 46 52 68H47Q38 54 33 68ZM56 68Q66 49 80 68H75Q66 56 61 68ZM16 68Q18 56 30 56V60Q22 60 20 68Z",
    costura: "M12 74H90",
  },
  bolsa: {
    vb: "4 6 92 92",
    corpo: "M32 40Q32 12 50 12Q68 12 68 40H63Q63 18 50 18Q37 18 37 40ZM16 40H84L90 88H10Z",
    costura: "M17 52H83M12 80H88",
    botoes: [[50, 52]],
  },
  sapatilha: {
    vb: "4 34 92 58",
    corpo: "M10 68Q10 58 22 58L48 62Q70 58 88 64Q94 70 88 76H14Q9 74 10 68Z",
    costura: "M48 62Q60 66 74 62M12 72H90M62 60 66 66 70 60",
  },
};

const tem = (s: string, ...termos: string[]) => termos.some((t) => s.includes(t));

/** Escolhe o desenho pela subcategoria (e pelo nome, quando a subcategoria é genérica). */
export function desenhoDaPeca(p: Pick<Peca, "tipo_slot" | "subcategoria"> & { nome?: string }): Desenho {
  const s = `${p.subcategoria} ${p.nome ?? ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  switch (p.tipo_slot) {
    case "bag":
      return "bolsa";
    case "shoe":
      if (tem(s, "tenis")) return "tenis";
      if (tem(s, "bota", "coturno")) return "bota";
      if (tem(s, "sandalia", "rasteira", "chinelo")) return "sandalia";
      if (tem(s, "mocassim", "loafer", "oxford", "social", "dockside")) return "mocassim";
      if (tem(s, "sapatilha", "mule")) return "sapatilha";
      return "scarpin";
    case "bl":
      if (tem(s, "casaco", "sobretudo", "trench")) return "casaco";
      if (tem(s, "jaqueta", "colete", "bomber")) return "jaqueta";
      if (tem(s, "cardiga")) return "cardiga";
      return "blazer";
    case "dress":
      if (tem(s, "macacao")) return "macacao";
      if (tem(s, "tubinho", "reto", "preto basico", "pretinho")) return "vestido-reto";
      return "vestido";
    case "bot":
      if (tem(s, "saia")) return tem(s, "lapis") ? "saia-lapis" : tem(s, "midi", "longa", "plissad") ? "saia-midi" : "saia";
      if (tem(s, "bermuda", "short")) return "bermuda";
      if (tem(s, "legging")) return "legging";
      if (tem(s, "pantalona", "wide")) return "pantalona";
      if (tem(s, "jeans")) return "jeans";
      return "calca";
    default:
      if (tem(s, "regata")) return "regata";
      if (tem(s, "polo")) return "polo";
      if (tem(s, "cardiga")) return "cardiga";
      if (tem(s, "sueter", "tricot", "trico", "moletom", "malha")) return "sueter";
      if (tem(s, "camisa") && !tem(s, "camiseta")) return "camisa";
      if (tem(s, "blusa", "bata")) return "blusa";
      return "camiseta";
  }
}

/** Luminância relativa de "#RRGGBB" (0 escuro, 1 claro): decide a cor das costuras. */
export function luminancia(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
