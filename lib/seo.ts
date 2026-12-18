/* Textos e dados estruturados usados pelo Google e pelas prévias de link (WhatsApp, Instagram, LinkedIn).
   As perguntas do FAQ aparecem na página inicial e no JSON-LD com o mesmo texto, como o Google exige. */

export const SITE = "https://vestille.com.br";
export const TITULO_HOME = "Vestille — Organizador de Guarda-Roupa Virtual e Criador de Looks com IA";
export const DESCRICAO_HOME =
  "Monte looks com as roupas que você já tem. O Vestille organiza seu guarda-roupa virtual, cataloga as peças com IA e sugere combinações para o seu dia, o clima e a ocasião. Grátis.";
export const IMAGEM_OG = { url: "/og-vestille.jpg", width: 1200, height: 630, alt: "Vestille: guarda-roupa virtual e criador de looks com IA" };

export const MARCA_MAE = {
  "@type": "Organization",
  name: "Mercadoria Livre",
  legalName: "MERCADORIA LIVRE TECNOLOGIA E SERVICOS DIGITAIS LTDA",
  taxID: "70.757.974/0001-08",
  url: "https://mercadorialivre.com.br",
  address: { "@type": "PostalAddress", addressLocality: "Presidente Prudente", addressRegion: "SP", addressCountry: "BR" },
} as const;

export const FAQ: { pergunta: string; resposta: string }[] = [
  {
    pergunta: "Como o Vestille combina as peças do meu guarda-roupa?",
    resposta:
      "Um motor de regras próprio monta cada look com peça de cima, peça de baixo (ou vestido), terceira peça opcional e sapato. Ele considera a harmonia das cores, a ocasião e o clima do dia, e evita combinações que não funcionam. Você pode pedir um look para hoje ou partir de uma peça específica para ver tudo o que combina com ela.",
  },
  {
    pergunta: "Preciso tirar foto de todas as minhas roupas?",
    resposta:
      "Não. Você pode fotografar as peças (o fundo é removido no próprio celular), enviar prints de pedidos de lojas on-line, escrever uma lista do que tem para a leitura automática cadastrar, ou marcar peças básicas prontas com ilustração. Dá para trocar a ilustração por uma foto quando quiser.",
  },
  {
    pergunta: "O Vestille é gratuito?",
    resposta:
      "Sim. Criar a conta e usar o closet, os looks, o planejador da semana, a mala de viagem e o Raio-X do guarda-roupa é grátis. Você entra com e-mail e senha ou com um link enviado por e-mail.",
  },
  {
    pergunta: "Como funciona o cadastro automático das roupas?",
    resposta:
      "A leitura automática lê a foto ou o print e preenche nome, categoria, cor, padrão, estação e ocasiões de cada peça. Em fotos com várias roupas, cada peça vira um cadastro separado. Você só confere e ajusta o que quiser antes de salvar.",
  },
  {
    pergunta: "Funciona no celular?",
    resposta:
      "Sim. O Vestille funciona no navegador do iPhone, do Android e do computador, e pode ser instalado na tela inicial do celular como um aplicativo, sem passar por loja.",
  },
  {
    pergunta: "Minhas fotos ficam públicas?",
    resposta:
      "Não. As fotos e o guarda-roupa ficam guardados de forma privada na sua conta. Só você vê o seu closet.",
  },
];

export const JSONLD_APP = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Vestille",
  alternateName: "Vestille — Monte seu look",
  url: SITE,
  description: DESCRICAO_HOME,
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Web, iOS, Android",
  inLanguage: "pt-BR",
  image: `${SITE}${IMAGEM_OG.url}`,
  offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
  featureList: [
    "Guarda-roupa virtual com fotos, prints de pedidos ou lista escrita",
    "Cadastro automático das peças com inteligência artificial",
    "Criador de looks por cor, ocasião e clima",
    "Planejador de looks da semana",
    "Mala de viagem com checklist",
    "Raio-X do guarda-roupa com peças paradas e mais versáteis",
  ],
  publisher: MARCA_MAE,
  creator: MARCA_MAE,
};

export const JSONLD_FAQ = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({
    "@type": "Question",
    name: f.pergunta,
    acceptedAnswer: { "@type": "Answer", text: f.resposta },
  })),
};

/** Serializa JSON-LD para <script>, escapando "<" para não fechar a tag por engano. */
export const jsonLd = (dados: unknown) => ({ __html: JSON.stringify(dados).replace(/</g, "\\u003c") });
