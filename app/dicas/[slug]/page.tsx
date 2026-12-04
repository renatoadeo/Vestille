import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIAS, guiaPorSlug } from "@/lib/dicas";
import { MARCA_MAE, SITE, jsonLd } from "@/lib/seo";
import { ChamadaGuia, GuiaTopo } from "@/components/GuiaTopo";
import { Rodape } from "@/components/Rodape";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => GUIAS.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guiaPorSlug((await params).slug);
  if (!g) return {};
  const url = `${SITE}/dicas/${g.slug}`;
  return {
    title: g.titulo,
    description: g.descricao,
    alternates: { canonical: `/dicas/${g.slug}` },
    openGraph: {
      title: g.titulo,
      description: g.descricao,
      url,
      type: "article",
      siteName: "Vestille",
      locale: "pt_BR",
      publishedTime: g.publicado,
      images: [{ url: g.imagem.src, alt: g.imagem.alt }],
    },
    twitter: { card: "summary_large_image", title: g.titulo, description: g.descricao, images: [g.imagem.src] },
  };
}

export default async function GuiaPagina({ params }: Props) {
  const g = guiaPorSlug((await params).slug);
  if (!g) notFound();
  const url = `${SITE}/dicas/${g.slug}`;
  const dados = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.titulo,
      description: g.descricao,
      image: `${SITE}${g.imagem.src}`,
      datePublished: g.publicado,
      dateModified: g.publicado,
      inLanguage: "pt-BR",
      mainEntityOfPage: url,
      author: MARCA_MAE,
      publisher: MARCA_MAE,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Vestille", item: SITE },
        { "@type": "ListItem", position: 2, name: "Dicas de estilo", item: `${SITE}/dicas` },
        { "@type": "ListItem", position: 3, name: g.curto, item: url },
      ],
    },
  ];
  const outros = GUIAS.filter((o) => o.slug !== g.slug);

  return (
    <div className="landing guia-pagina">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(dados)} />
      <GuiaTopo />
      <main className="guia">
        <article>
          <p className="guia-trilha">
            <a href="/">Vestille</a> / <a href="/dicas">Dicas de estilo</a>
          </p>
          <h1>{g.titulo}</h1>
          <p className="guia-intro">{g.intro}</p>
          <figure className="quadro">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.imagem.src} alt={g.imagem.alt} decoding="async" width={430} height={573} />
          </figure>
          {g.blocos.map((b) => (
            <section key={b.titulo}>
              <h2>{b.titulo}</h2>
              {b.paragrafos.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {b.lista && (
                <ul>
                  {b.lista.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <ChamadaGuia texto={g.chamada} />
        </article>
        <nav className="guia-mais" aria-label="Outros guias">
          <p className="l-sobre">Leia também</p>
          <ul>
            {outros.map((o) => (
              <li key={o.slug}>
                <a href={`/dicas/${o.slug}`}>{o.titulo}</a>
              </li>
            ))}
          </ul>
        </nav>
      </main>
      <Rodape />
    </div>
  );
}
