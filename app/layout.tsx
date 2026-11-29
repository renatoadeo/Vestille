import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { RegistrarSW } from "@/components/RegistrarSW";

// Fontes salvas no projeto (licença OFL), para o build não depender do Google Fonts
const bodoni = localFont({ src: "./fonts/bodonimoda.woff2", weight: "500 600", variable: "--font-bodoni" });
const jost = localFont({ src: "./fonts/jost.woff2", weight: "400 600", variable: "--font-jost" });

export const metadata: Metadata = {
  metadataBase: new URL("https://vestille.com.br"),
  title: "Vestille",
  description: "Monte seu look com as roupas que você já tem.",
  applicationName: "Vestille",
  appleWebApp: { capable: true, title: "Vestille", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBFBF9" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${bodoni.variable} ${jost.variable}`}>
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
