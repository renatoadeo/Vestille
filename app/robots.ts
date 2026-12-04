import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/* As telas da conta (closet, looks, mala) ficam atrás de # e de login, então não viram páginas no Google.
   Bloqueia a API e os arquivos internos do app. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/mediapipe/", "/sw.js"] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
