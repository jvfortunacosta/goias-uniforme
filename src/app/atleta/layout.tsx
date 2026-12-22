import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Área do atleta · Goiás F.A.",
  robots: { index: false, follow: false },
};

export default function AtletaLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-painel-fundo text-painel-tinta">{children}</div>;
}
