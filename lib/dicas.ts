/* Guias de estilo indexáveis em /dicas. Cada guia responde a uma busca real e termina com um convite para testar o Vestille.
   Para criar um guia novo: acrescente um objeto aqui. A página, o sitemap e o rodapé pegam a lista sozinhos. */

export type Bloco = { titulo: string; paragrafos: string[]; lista?: string[] };

export type Guia = {
  slug: string;
  titulo: string;
  /** Título curto para links e cartões. */
  curto: string;
  descricao: string;
  publicado: string;
  imagem: { src: string; alt: string };
  intro: string;
  blocos: Bloco[];
  chamada: string;
};

export const GUIAS: Guia[] = [
  {
    slug: "como-organizar-guarda-roupa-virtual",
    titulo: "Como organizar o guarda-roupa virtual em uma tarde",
    curto: "Como organizar o guarda-roupa virtual",
    descricao:
      "Passo a passo para criar seu guarda-roupa virtual: o que cadastrar primeiro, como fotografar as roupas, como separar por categoria e como manter tudo em ordem.",
    publicado: "2026-12-04",
    imagem: {
      src: "/images/landing/hero-closet.jpg",
      alt: "Closet arquitetônico em tons de pedra, com roupas neutras penduradas por cor e sapatos alinhados na prateleira",
    },
    intro:
      "Um guarda-roupa virtual é a lista visual de tudo o que você tem, sempre no bolso. Ele mostra o que combina, o que está parado e o que falta, e acaba com a sensação de ter o armário cheio e nada para vestir. Não precisa de um fim de semana inteiro: com método, uma tarde resolve.",
    blocos: [
      {
        titulo: "1. Comece pelo que você mais usa",
        paragrafos: [
          "Abra o armário e separe as peças que saíram da gaveta nas últimas semanas. São elas que vão gerar os primeiros looks, então cadastre essas antes de tudo. Cinco a dez peças já bastam para ver combinações.",
          "Deixe peças de festa, de frio intenso e de ocasiões raras para uma segunda rodada. Assim o closet virtual nasce útil desde o primeiro dia.",
        ],
      },
      {
        titulo: "2. Fotografe com fundo neutro e luz natural",
        paragrafos: [
          "Uma parede clara, a cama ou o chão funcionam bem. Estique a peça, fotografe de cima e evite sombras fortes. No Vestille o fundo é removido no próprio celular, então a foto não precisa ser perfeita.",
          "Se a roupa foi comprada on-line, um print do pedido resolve: a leitura automática lê o print e cadastra cada item comprado.",
        ],
        lista: [
          "Camisetas e camisas: esticadas, com a gola visível.",
          "Calças e saias: dobradas ao meio na vertical para caber na foto.",
          "Sapatos: o par lado a lado, de cima ou de perfil.",
        ],
      },
      {
        titulo: "3. Organize por categoria, cor e ocasião",
        paragrafos: [
          "Categoria diz onde a peça entra no look: em cima, embaixo, por cima (blazer, jaqueta) ou nos pés. Cor ajuda a enxergar a paleta do armário. Ocasião separa trabalho, dia a dia, noite e eventos.",
          "Com essas três informações, qualquer combinação fica fácil de achar. A leitura automática do Vestille preenche tudo sozinha e você só confere.",
        ],
      },
      {
        titulo: "4. Revise uma vez por mês",
        paragrafos: [
          "Peças que ficam paradas por meses são candidatas a doação, conserto ou a um look novo que você ainda não testou. O Raio-X do guarda-roupa mostra quais peças são as mais versáteis e quais nunca entraram num look.",
        ],
      },
    ],
    chamada: "Cadastre suas primeiras cinco peças e veja os looks aparecerem.",
  },
  {
    slug: "como-combinar-pecas-basicas",
    titulo: "Como combinar peças básicas para montar looks diferentes",
    curto: "Como combinar peças básicas",
    descricao:
      "Regras simples de cor, proporção e terceira peça para transformar camisetas, calças e camisas básicas em dezenas de looks para o trabalho e o dia a dia.",
    publicado: "2026-12-04",
    imagem: {
      src: "/images/landing/step-flatlay.jpg",
      alt: "Flat-lay de peças básicas de alfaiataria sobre mesa de pedra: blazer, calça, camisa, camiseta branca e sapatos",
    },
    intro:
      "Peças básicas são as que combinam com quase tudo: camiseta branca, camisa clara, calça escura, jeans reto, blazer neutro e um sapato confortável. O segredo não é ter muitas, e sim saber cruzá-las. Com dez básicos bem escolhidos dá para montar mais de trinta looks.",
    blocos: [
      {
        titulo: "Monte uma base neutra",
        paragrafos: [
          "Escolha duas ou três cores neutras para a base: preto, branco, cinza, bege, marinho ou marrom. Elas conversam entre si e deixam qualquer cor de destaque mais elegante.",
        ],
        lista: [
          "Cima: camiseta branca, camiseta preta, camisa clara, tricô fino.",
          "Baixo: calça de alfaiataria escura, jeans reto, saia midi neutra.",
          "Terceira peça: blazer, jaqueta jeans ou cardigã.",
          "Sapatos: tênis branco, mocassim ou bota de couro.",
        ],
      },
      {
        titulo: "Use a regra das três cores",
        paragrafos: [
          "Um look equilibrado costuma ter no máximo três cores: duas neutras e uma de destaque, ou três tons da mesma família. Tons próximos (bege, caramelo e marrom) criam um visual sofisticado sem esforço.",
          "Estampas entram melhor uma por vez, acompanhadas de peças lisas que repetem uma das cores da estampa.",
        ],
      },
      {
        titulo: "Varie com a terceira peça e o sapato",
        paragrafos: [
          "A mesma camiseta com jeans vira look de trabalho com um blazer e mocassim, e vira look de fim de semana com jaqueta e tênis. Trocar só a terceira peça e o sapato muda a ocasião do look inteiro.",
        ],
      },
      {
        titulo: "Deixe a ocasião e o clima decidirem",
        paragrafos: [
          "Antes de escolher, responda duas perguntas: para onde vou e como está o tempo? Tecidos leves e peças curtas para o calor, camadas para o frio, alfaiataria para reuniões. O filtro “O que vestir hoje?” do Vestille faz exatamente isso com as suas peças.",
        ],
      },
    ],
    chamada: "Marque os básicos que você já tem e receba os looks prontos.",
  },
  {
    slug: "guarda-roupa-capsula",
    titulo: "Guarda-roupa cápsula: como montar com o que você já tem",
    curto: "Guarda-roupa cápsula com o que você já tem",
    descricao:
      "O que é um guarda-roupa cápsula, quantas peças ter e como escolher as peças certas do seu próprio armário, sem precisar comprar nada novo.",
    publicado: "2026-12-04",
    imagem: {
      src: "/images/landing/step-editorial.jpg",
      alt: "Retrato editorial numa galeria de pedra com look cápsula: blazer bege, camisa branca e calça marinho",
    },
    intro:
      "O guarda-roupa cápsula é uma seleção enxuta de peças que combinam entre si. Menos escolhas, mais looks e manhãs mais rápidas. A boa notícia: ele quase sempre já está dentro do seu armário, escondido entre peças que você não usa.",
    blocos: [
      {
        titulo: "Quantas peças ter",
        paragrafos: [
          "Não existe número mágico. Uma cápsula de 25 a 35 itens por estação, contando sapatos, costuma cobrir trabalho, fim de semana e um jantar. O que importa é que quase toda peça de cima combine com quase toda peça de baixo.",
        ],
      },
      {
        titulo: "Como escolher do seu armário",
        paragrafos: ["Separe as peças que passam nos quatro testes abaixo. O que sobrar fica guardado fora da cápsula até a próxima estação."],
        lista: [
          "Você usou nos últimos três meses e se sentiu bem.",
          "Combina com pelo menos três outras peças.",
          "Está em bom estado e no seu tamanho atual.",
          "Serve para a sua rotina real, não para a rotina que você gostaria de ter.",
        ],
      },
      {
        titulo: "Descubra a sua paleta",
        paragrafos: [
          "Olhe as cores que mais aparecem nas peças que você ama. Essa é a sua paleta natural. O Raio-X do Vestille mostra a paleta real do seu armário e as peças que mais se repetem nos looks.",
        ],
      },
      {
        titulo: "Teste por uma semana",
        paragrafos: [
          "Planeje sete looks sem repetir peças usando só a cápsula. Se faltar algo, anote: essa é a próxima compra consciente, e não um impulso. O planejador da semana do Vestille monta os sete dias para você.",
        ],
      },
    ],
    chamada: "Monte sua cápsula e planeje a semana sem repetir peças.",
  },
  {
    slug: "mala-de-viagem-com-poucas-pecas",
    titulo: "Mala de viagem com poucas peças: como montar looks para vários dias",
    curto: "Mala de viagem com poucas peças",
    descricao:
      "Como escolher poucas peças que combinam entre si para viajar só com bagagem de mão, com uma lista de conferência para não esquecer nada.",
    publicado: "2026-12-04",
    imagem: {
      src: "/images/landing/step-luggage.jpg",
      alt: "Mala de bordo aberta com roupas neutras dobradas e um par de sapatos ao lado, pronta para viagem",
    },
    intro:
      "Viajar com pouca roupa é mais fácil do que parece quando as peças conversam entre si. Com uma base de cores neutras, oito a doze peças rendem looks diferentes para uma semana inteira, e tudo cabe na bagagem de mão.",
    blocos: [
      {
        titulo: "Planeje pelos dias, não pelas peças",
        paragrafos: [
          "Liste os dias e o que vai acontecer em cada um: passeio, reunião, jantar, praia. Depois escolha os looks, e só então as peças. Assim você leva o que vai usar, e não o que talvez use.",
        ],
      },
      {
        titulo: "Uma fórmula que funciona",
        paragrafos: ["Para cinco a sete dias, esta base costuma bastar:"],
        lista: [
          "4 peças de cima que combinam com todas as de baixo.",
          "2 ou 3 peças de baixo neutras.",
          "1 terceira peça (blazer, jaqueta ou cardigã) para o frio e a noite.",
          "2 pares de sapato: um confortável para andar e um mais arrumado.",
        ],
      },
      {
        titulo: "Repita peças, não looks",
        paragrafos: [
          "A mesma calça aparece três vezes com peças de cima diferentes e ninguém percebe. Peças lisas e neutras são as que mais rendem; deixe a cor de destaque para uma ou duas peças.",
        ],
      },
      {
        titulo: "Confira antes de fechar a mala",
        paragrafos: [
          "Uma lista de conferência evita esquecer o sapato do jantar ou levar duas peças iguais. No Vestille, a mala inteligente escolhe poucas peças do seu closet, monta os looks de cada dia e gera o checklist.",
        ],
      },
    ],
    chamada: "Monte sua próxima mala com as peças do seu closet.",
  },
];

export const guiaPorSlug = (slug: string) => GUIAS.find((g) => g.slug === slug);
