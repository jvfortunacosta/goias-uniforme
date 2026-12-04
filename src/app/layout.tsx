import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fontes guardadas no próprio projeto (subconjunto latino, cobre todos os
// acentos do português). Antes elas vinham do Google Fonts na hora do build,
// e a Vercel às vezes recebia respostas diferentes nas duas etapas do build:
// o HTML e o CSS ficavam com nomes de classe diferentes e o site inteiro caía
// na fonte padrão do navegador (Times).
const inter = localFont({
  src: "../fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});
const montserrat = localFont({
  src: "../fonts/montserrat-latin.woff2",
  weight: "600 800",
  variable: "--font-montserrat",
  display: "swap",
});
const anton = localFont({
  src: "../fonts/anton-latin.woff2",
  weight: "400",
  variable: "--font-anton",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://goiasfa.vercel.app"),
  title: "Goiás F.A. - Futebol Americano",
  description: "Site oficial do Goiás F.A.: notícias, agenda, seletiva e loja de uniformes.",
  openGraph: {
    title: "Goiás F.A. - Futebol Americano",
    description: "Site oficial do Goiás F.A.: notícias, agenda, seletiva e loja de uniformes.",
    siteName: "Goiás F.A.",
    locale: "pt_BR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body
        className={`${inter.variable} ${montserrat.variable} ${anton.variable} font-sans antialiased bg-chalk text-ink`}
      >
        {children}
      </body>
    </html>
  );
}
