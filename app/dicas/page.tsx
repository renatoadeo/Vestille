import type { Metadata } from "next";
import { GUIAS } from "@/lib/dicas";
import { IMAGEM_OG, SITE, jsonLd } from "@/lib/seo";
import { ChamadaGuia, GuiaTopo } from "@/components/GuiaTopo";
import { Rodape } from "@/components/Rodape";

const TITULO = "Dicas de estilo: como organizar o guarda-roupa e montar looks";
const DESCRICAO =
  "Guias práticos para organizar o guarda-roupa virtual, combinar peças básicas, montar um guarda-roupa cápsula e fazer a mala com poucas peças.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/dicas" },
  openGraph: { title: TITULO, description: DESCRICAO, url: `${SITE}/dicas`, type: "website", siteName: "Vestille", locale: "pt_BR", images: [IMAGEM_OG] },
};

export default function Dicas() {
  const lista = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: TITULO,
    description: DESCRICAO,
    url: `${SITE}/dicas`,
    inLanguage: "pt-BR",
    hasPart: GUIAS.map((g) => ({ "@type": "Article", headline: g.titulo, url: `${SITE}/dicas/${g.slug}` })),
  };
  return (
    <div className="landing guia-pagina">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(lista)} />
      <GuiaTopo />
      <main className="guia">
        <p className="guia-trilha">
          <a href="/">Vestille</a> / Dicas de estilo
        </p>
        <h1>Dicas para organizar o guarda-roupa e montar looks melhores</h1>
        <p className="guia-intro">
          Guias curtos, com método, para vestir bem usando o que você já tem: organizar, combinar, enxugar e viajar leve.
        </p>
        <ul className="guias-lista">
          {GUIAS.map((g) => (
            <li key={g.slug}>
              <a href={`/dicas/${g.slug}`}>
                <figure className="quadro">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.imagem.src} alt={g.imagem.alt} loading="lazy" decoding="async" width={430} height={573} />
                </figure>
                <div>
                  <h2>{g.titulo}</h2>
                  <p>{g.descricao}</p>
                  <span className="l-link">Ler o guia</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
        <ChamadaGuia texto="Coloque as dicas em prática com as suas próprias roupas." />
      </main>
      <Rodape />
    </div>
  );
}
