import type { Metadata, Viewport } from "next";

// Painel fora dos buscadores (o cabeçalho X-Robots-Tag do next.config cobre
// também as APIs; aqui vai a meta tag nas páginas).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // Fora de /admin: o cadeado do painel barraria o navegador de ler o arquivo.
  manifest: "/app/painel.webmanifest",
  appleWebApp: { capable: true, title: "Painel Goiás", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#f5f7f5" };

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen bg-painel-fundo text-painel-tinta">{children}</div>;
}
