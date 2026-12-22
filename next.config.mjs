/** @type {import('next').NextConfig} */

const emDesenvolvimento = process.env.NODE_ENV !== "production";

// Mercado Pago (Payment Brick e checkout) carrega scripts, estilos, iframes e
// chamadas de API de vários domínios do grupo.
const MERCADO_PAGO = [
  "https://*.mercadopago.com",
  "https://*.mercadopago.com.br",
  "https://*.mercadolibre.com",
  "https://*.mercadolivre.com",
  "https://*.mercadolivre.com.br",
  "https://*.mlstatic.com",
];

// Começa em modo Report-Only: o navegador só registra no console o que
// violaria a regra, sem bloquear nada. Depois de conferir que nada legítimo
// aparece, dá pra trocar o cabeçalho por Content-Security-Policy.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${emDesenvolvimento ? " 'unsafe-eval'" : ""} ${MERCADO_PAGO.join(" ")}`,
  `style-src 'self' 'unsafe-inline' ${MERCADO_PAGO.join(" ")}`,
  "img-src 'self' data: blob: https:",
  `font-src 'self' data: ${MERCADO_PAGO.join(" ")}`,
  `connect-src 'self' https://viacep.com.br https://*.r2.cloudflarestorage.com ${MERCADO_PAGO.join(" ")}`,
  `frame-src https://www.youtube-nocookie.com https://www.youtube.com ${MERCADO_PAGO.join(" ")}`,
  // Vídeos de jogada: endereços temporários do Cloudflare R2.
  "media-src 'self' blob: https://*.r2.cloudflarestorage.com",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${MERCADO_PAGO.join(" ")}`,
  "frame-ancestors 'none'",
].join("; ");

const nextConfig = {
  // Não anunciar a tecnologia do servidor (x-powered-by: Next.js).
  poweredByHeader: false,
  // A raiz é esta pasta, mesmo que exista outro package-lock.json acima dela.
  outputFileTracingRoot: import.meta.dirname,
  // Metadados sempre no <head>, para todo navegador. Por padrão o Next 15
  // manda essas tags no corpo das páginas montadas na hora, e aí o Chrome não
  // acha o manifesto (o site não pode ser instalado como app) e o iPhone não
  // pega o ícone nem o nome. Só a página de notícia busca dados para o título,
  // e ela precisa deles para mostrar a notícia, então quase não pesa.
  htmlLimitedBots: /.*/,
  images: {
    // Imagens de produto vêm do bucket público do Cloudflare R2 (domínio variável
    // conforme o bucket configurado) ou de /public em desenvolvimento local.
    unoptimized: true,
  },
  async headers() {
    const naoIndexar = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy-Report-Only", value: csp },
        ],
      },
      // Painel e APIs do admin fora dos buscadores.
      { source: "/admin", headers: naoIndexar },
      { source: "/admin/:path*", headers: naoIndexar },
      { source: "/api/admin/:path*", headers: naoIndexar },
      { source: "/atleta/:path*", headers: [...naoIndexar, { key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};

export default nextConfig;
