import type { MetadataRoute } from "next";
import { GUIAS } from "@/lib/dicas";
import { SITE } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const ultimo = GUIAS.map((g) => g.publicado).sort().at(-1);
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1, images: [`${SITE}/og-vestille.jpg`, `${SITE}/images/landing/hero-closet.jpg`] },
    { url: `${SITE}/dicas`, lastModified: ultimo, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE}/termos`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/privacidade`, changeFrequency: "yearly", priority: 0.2 },
    ...GUIAS.map((g) => ({
      url: `${SITE}/dicas/${g.slug}`,
      lastModified: g.publicado,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      images: [`${SITE}${g.imagem.src}`],
    })),
  ];
}
