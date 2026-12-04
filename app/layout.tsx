import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { RegistrarSW } from "@/components/RegistrarSW";
import { DESCRICAO_HOME, IMAGEM_OG, JSONLD_APP, SITE, TITULO_HOME, jsonLd } from "@/lib/seo";

/* Roda antes de a página aparecer: quem tem sessão salva ou abriu uma seção (#guarda-roupa, link do e-mail)
   não vê a página inicial piscar enquanto o app confere a conta. Sem JavaScript, a página inicial aparece normalmente. */
const ESCONDER_INICIAL = `try{var d=document.documentElement,h=location.hash.length>1,s=false;for(var i=0;i<localStorage.length;i++){if(/^sb-.+-auth-token$/.test(localStorage.key(i)||"")){s=true;break}}if(location.pathname==="/"&&(h||s))d.dataset.app="1"}catch(e){}`;

// Fontes salvas no projeto (licença OFL), para o build não depender do Google Fonts
const cormorant = localFont({
  src: [
    { path: "./fonts/cormorantgaramond-normal.woff2", weight: "500 600", style: "normal" },
    { path: "./fonts/cormorantgaramond-italic.woff2", weight: "500", style: "italic" },
  ],
  variable: "--font-cormorant",
});
const jakarta = localFont({ src: "./fonts/plusjakartasans-normal.woff2", weight: "400 600", variable: "--font-jakarta" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITULO_HOME, template: "%s | Vestille" },
  description: DESCRICAO_HOME,
  keywords: [
    "guarda-roupa virtual",
    "organizador de guarda-roupa",
    "montar looks",
    "combinar roupas",
    "criador de looks com IA",
    "closet virtual",
    "app de looks",
    "guarda-roupa cápsula",
  ],
  applicationName: "Vestille",
  appleWebApp: { capable: true, title: "Vestille", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192" }],
    apple: "/apple-touch-icon.png",
  },
  authors: [{ name: "Mercadoria Livre", url: "https://mercadorialivre.com.br" }],
  creator: "Mercadoria Livre",
  publisher: "Mercadoria Livre",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    title: TITULO_HOME,
    description: DESCRICAO_HOME,
    url: SITE,
    siteName: "Vestille",
    locale: "pt_BR",
    type: "website",
    images: [IMAGEM_OG],
  },
  twitter: { card: "summary_large_image", title: TITULO_HOME, description: DESCRICAO_HOME, images: [IMAGEM_OG.url] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF9F6",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${cormorant.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ESCONDER_INICIAL }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(JSONLD_APP)} />
      </head>
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
