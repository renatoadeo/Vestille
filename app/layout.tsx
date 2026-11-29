import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { RegistrarSW } from "@/components/RegistrarSW";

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
  metadataBase: new URL("https://vestille.com.br"),
  title: "Vestille",
  description: "Monte seu look com as roupas que você já tem.",
  applicationName: "Vestille",
  appleWebApp: { capable: true, title: "Vestille", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192" }],
    apple: "/apple-touch-icon.png",
  },
  authors: [{ name: "Mercadoria Livre", url: "https://mercadorialivre.com.br" }],
  creator: "Mercadoria Livre",
  publisher: "Mercadoria Livre",
  openGraph: {
    title: "Vestille — Monte seu look",
    description: "Monte seu look com as roupas que você já tem. Um produto Mercadoria Livre.",
    url: "https://vestille.com.br",
    siteName: "Vestille",
    locale: "pt_BR",
    type: "website",
  },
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
    <html lang="pt-BR" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
