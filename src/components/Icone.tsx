// Ícones do painel: traço único, 24x24, herdam a cor do texto.
const DESENHOS = {
  inicio: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  mensalidades: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </>
  ),
  atletas: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 5a3.5 3.5 0 0 1 0 6.5M18 14.8c2 .7 3.2 2.5 3.5 5.2" />
    </>
  ),
  seletiva: (
    <>
      <path d="M6 3h12v4a6 6 0 0 1-12 0zM12 13v5M8 21h8" />
      <path d="M6 5H3a4 4 0 0 0 3.5 4M18 5h3a4 4 0 0 1-3.5 4" />
    </>
  ),
  loja: <path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0z" />,
  site: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 9h10M7 13h10M7 17h5" />
    </>
  ),
  ajustes: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  usuarios: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </>
  ),
  mais: (
    <>
      <circle cx="5" cy="12" r="1.2" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="19" cy="12" r="1.2" />
    </>
  ),
  playbook: (
    <>
      <rect x="4.5" y="4" width="15" height="17" rx="2" />
      <path d="M9 4V3h6v1M8 9.5l3 3m0-3-3 3" />
      <circle cx="15.5" cy="15.5" r="2" />
      <path d="M10.5 15.5h2.5" />
    </>
  ),
  videos: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10 9v6l5-3z" />
    </>
  ),
  aula: (
    <>
      <path d="m12 4 10 5-10 5L2 9z" />
      <path d="M6 11.2V16c1.6 1.7 3.6 2.5 6 2.5s4.4-.8 6-2.5v-4.8M22 9v6" />
    </>
  ),
  adicionar: <path d="M12 5v14M5 12h14" />,
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  filtro: <path d="M4 6h16M7 12h10M10 18h4" />,
  whatsapp: (
    <>
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </>
  ),
  email: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </>
  ),
  certo: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  relogio: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  alerta: (
    <>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  lapis: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  direita: <path d="m9 5 7 7-7 7" />,
  esquerda: <path d="m15 5-7 7 7 7" />,
  abaixo: <path d="m6 9 6 6 6-6" />,
} as const;

export type NomeIcone = keyof typeof DESENHOS;

export function Icone({ nome, className = "h-5 w-5" }: { nome: NomeIcone; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
