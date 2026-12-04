import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { TextoFormatado } from "@/components/TextoFormatado";

export const dynamic = "force-dynamic";

// Só aparece no site notícia publicada e com data de publicação já chegada
// (data futura = agendada).
async function carregar(id: string) {
  const noticia = await prisma.noticia.findUnique({ where: { id } });
  if (!noticia || !noticia.ativo || noticia.publicadoEm > new Date()) return null;
  return noticia;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const noticia = await carregar((await params).id);
  return noticia
    ? { title: `${noticia.titulo} - Goiás F.A.`, description: noticia.resumo }
    : { title: "Notícia não encontrada - Goiás F.A." };
}

const dataPublicacao = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

export default async function NoticiaPage({ params }: { params: Promise<{ id: string }> }) {
  const noticia = await carregar((await params).id);
  if (!noticia) notFound();

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/#noticias" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-forest-700 hover:underline">
        <span aria-hidden="true">←</span> Voltar
      </Link>
      <p className="mt-4 text-sm text-slate-600">
        <time dateTime={noticia.publicadoEm.toISOString()}>{dataPublicacao.format(noticia.publicadoEm)}</time>
      </p>
      <h1 className="mt-1 font-heading text-3xl font-bold uppercase leading-tight tracking-wide text-forest-800 sm:text-4xl">
        {noticia.titulo}
      </h1>
      <p className="mt-3 text-lg text-slate-700">{noticia.resumo}</p>
      {noticia.imagemUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={noticia.imagemUrl}
          alt=""
          className="mt-6 w-full rounded-xl border border-slate-200 bg-slate-100 object-contain"
        />
      )}
      <TextoFormatado texto={noticia.conteudo} className="mt-6 text-base leading-relaxed text-slate-800" />
    </article>
  );
}
