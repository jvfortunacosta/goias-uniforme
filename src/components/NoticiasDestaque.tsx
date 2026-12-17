import Link from "next/link";

type Noticia = {
  id: string;
  titulo: string;
  resumo: string;
  imagemUrl: string | null;
  publicadoEm: Date;
};

const data = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

// O link cobre o cartão inteiro; o anel aparece no cartão quando o link tem foco.
const linkCartao =
  "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500";

/**
 * Imagem que serve pra qualquer formato (cartaz em pé ou arte deitada): a
 * imagem inteira na frente e uma cópia desfocada preenchendo o fundo.
 */
function ImagemNoticia({ src, alt, className }: { src: string; alt: string; className: string }) {
  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="relative h-full w-full object-contain" />
    </div>
  );
}

function Principal({ noticia, sozinha }: { noticia: Noticia; sozinha: boolean }) {
  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-shadow hover:shadow-md lg:flex-row ${
        sozinha ? "" : "lg:col-span-7"
      }`}
    >
      {noticia.imagemUrl && (
        <ImagemNoticia
          src={noticia.imagemUrl}
          alt={noticia.titulo}
          className="aspect-square w-full lg:aspect-[4/5] lg:w-[340px] lg:flex-none lg:self-stretch"
        />
      )}
      <div className="flex flex-1 flex-col gap-3 p-5 lg:p-7">
        <span className="self-start rounded bg-pitch px-2 py-1 font-heading text-[11px] font-bold uppercase tracking-[0.15em] text-forest-900">
          Mais recente
        </span>
        <p className="text-sm text-slate-600">{data(noticia.publicadoEm)}</p>
        <h3 className="font-heading text-xl font-bold uppercase leading-tight text-forest-800 lg:text-2xl">
          <Link href={`/noticias/${noticia.id}`} className={`${linkCartao} group-hover:text-forest-700`}>
            {noticia.titulo}
          </Link>
        </h3>
        <p className="text-slate-600 lg:text-base">{noticia.resumo}</p>
        <p aria-hidden="true" className="mt-auto pt-1 font-medium text-forest-700">
          Ler notícia →
        </p>
      </div>
    </article>
  );
}

/** Segunda notícia quando só há duas: compacta no celular, cartão com imagem em cima no computador. */
function Lateral({ noticia }: { noticia: Noticia }) {
  return (
    <article className="group relative flex items-start gap-3.5 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 transition-shadow hover:shadow-md lg:col-span-5 lg:flex-col lg:items-stretch lg:gap-0 lg:p-0">
      {noticia.imagemUrl && (
        <ImagemNoticia
          src={noticia.imagemUrl}
          alt={noticia.titulo}
          className="aspect-[16/10] w-[120px] flex-none rounded-lg lg:aspect-video lg:w-full lg:rounded-none"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:gap-2 lg:p-5">
        <p className="text-xs text-slate-600 lg:text-sm">{data(noticia.publicadoEm)}</p>
        <h3 className="font-heading text-sm font-bold uppercase leading-snug text-forest-800 lg:text-base">
          <Link href={`/noticias/${noticia.id}`} className={`${linkCartao} group-hover:text-forest-700`}>
            {noticia.titulo}
          </Link>
        </h3>
        <p className="hidden text-sm text-slate-600 lg:block">{noticia.resumo}</p>
        <p aria-hidden="true" className="text-sm font-medium text-forest-700 lg:mt-auto lg:pt-1">
          Ler notícia →
        </p>
      </div>
    </article>
  );
}

/** Notícias seguintes quando há três: compactas, uma embaixo da outra. */
function Compacta({ noticia }: { noticia: Noticia }) {
  return (
    <article className="group relative flex flex-1 items-center gap-3.5 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 transition-shadow hover:shadow-md lg:gap-5 lg:p-4">
      {noticia.imagemUrl && (
        <ImagemNoticia
          src={noticia.imagemUrl}
          alt={noticia.titulo}
          className="aspect-[16/10] w-[120px] flex-none rounded-lg lg:w-[168px]"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-xs text-slate-600 lg:text-sm">{data(noticia.publicadoEm)}</p>
        <h3 className="font-heading text-sm font-bold uppercase leading-snug text-forest-800 lg:text-base">
          <Link href={`/noticias/${noticia.id}`} className={`${linkCartao} group-hover:text-forest-700`}>
            {noticia.titulo}
          </Link>
        </h3>
        <p aria-hidden="true" className="text-sm font-medium text-forest-700">
          Ler notícia →
        </p>
      </div>
    </article>
  );
}

/** A mais recente em destaque e as outras ao lado; o desenho muda com a quantidade. */
export function NoticiasDestaque({ noticias }: { noticias: Noticia[] }) {
  const [principal, ...outras] = noticias;
  if (!principal) return null;
  return (
    <div className={`mt-4 grid grid-cols-1 gap-5 lg:gap-6 ${outras.length ? "lg:grid-cols-12" : ""}`}>
      <Principal noticia={principal} sozinha={outras.length === 0} />
      {outras.length === 1 && <Lateral noticia={outras[0]} />}
      {outras.length > 1 && (
        <div className="flex flex-col gap-5 lg:col-span-5 lg:gap-6">
          {outras.map((n) => (
            <Compacta key={n.id} noticia={n} />
          ))}
        </div>
      )}
    </div>
  );
}
