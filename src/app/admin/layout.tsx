import type { Metadata } from "next";

// Painel fora dos buscadores (o cabeçalho X-Robots-Tag do next.config cobre
// também as APIs; aqui vai a meta tag nas páginas).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen bg-painel-fundo text-painel-tinta">{children}</div>;
}
