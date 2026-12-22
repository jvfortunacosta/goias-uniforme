import type { Metadata, Viewport } from "next";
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
  // Web app: dá para instalar o site na tela do celular ou do computador. A
  // área do atleta e o painel têm cada um o seu, que abre direto neles.
  manifest: "/app/site.webmanifest",
  appleWebApp: { capable: true, title: "Goiás F.A.", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#001f0b" };

// Guarda o pedido de instalação do navegador mesmo que ele chegue antes de a
// página terminar de carregar (src/components/InstalarApp.tsx). Na área do
// atleta e no painel o site mostra o próprio botão, então ali o aviso
// automático do navegador fica de fora.
const PEDIDO_DE_INSTALACAO = `window.addEventListener("beforeinstallprompt",function(e){if(/^\\/(atleta|admin)(\\/|$)/.test(location.pathname))e.preventDefault();window.__pedidoInstalacao=e;});`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <script dangerouslySetInnerHTML={{ __html: PEDIDO_DE_INSTALACAO }} />
      </head>
      <body
        className={`${inter.variable} ${montserrat.variable} ${anton.variable} font-sans antialiased bg-chalk text-ink`}
      >
        {children}
      </body>
    </html>
  );
}
