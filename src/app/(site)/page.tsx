import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { HeroProdutos } from "@/components/HeroProdutos";
import { NoticiasDestaque } from "@/components/NoticiasDestaque";
import { VideosDestaque } from "@/components/VideosDestaque";
import { FacaParte } from "@/components/FacaParte";
import { formatDataHora } from "@/lib/format";
import { seletivaEstaAberta } from "@/lib/loja";
import { hojeEmBrasilia } from "@/lib/mensalidades";
import { EDICAO_ATUAL as seletiva, diaCurto, diasAte } from "@/lib/seletivaEvento";

export const dynamic = "force-dynamic";

const botaoSecundarioTopo =
  "rounded-md border border-chalk/50 bg-forest-900/40 px-4 py-3 text-center font-heading text-sm font-bold uppercase tracking-wide text-chalk backdrop-blur-sm transition hover:border-pitch hover:text-pitch sm:px-6";

export default async function HomePage() {
  const agora = new Date();

  const [noticias, videos, proximosJogos, seletivaAberta] = await Promise.all([
    prisma.noticia.findMany({
      // Data futura = agendada: só aparece quando a data chegar.
      where: { ativo: true, publicadoEm: { lte: agora } },
      orderBy: { publicadoEm: "desc" },
      take: 3,
    }),
    prisma.video.findMany({
      where: { ativo: true },
      orderBy: { ordem: "asc" },
      take: 4,
    }),
    prisma.jogo.findMany({
      where: { ativo: true, dataHora: { gte: agora } },
      orderBy: { dataHora: "asc" },
      take: 3,
    }),
    seletivaEstaAberta(),
  ]);

  // Com um atalho só, ele ocupa a linha inteira no celular.
  const umAtalhoSo = Number(seletivaAberta) + Number(proximosJogos.length > 0) === 1;
  // Contagem até o dia da seletiva; some depois que o dia passa.
  const diasParaSeletiva = diasAte(seletiva.dia, hojeEmBrasilia(agora));

  return (
    <div>
      <section className="relative min-h-[80vh] overflow-hidden bg-forest-800 sm:min-h-[88vh]">
        <video
          className="absolute inset-0 h-full w-full object-cover object-[center_25%]"
          src="/video/hero-goias.mp4"
          poster="/video/hero-goias-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-900/90 via-forest-900/70 to-forest-900/40" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-forest-900/80 to-transparent sm:h-32" />
        <div className="absolute inset-0 bg-hash-lines opacity-30" />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-10 sm:pt-14">
          <h1 className="max-w-3xl font-display text-6xl uppercase leading-[0.95] text-chalk sm:text-8xl">
            Goiás Futebol Americano
          </h1>
          <p className="mt-4 max-w-lg text-lg text-chalk/70">
            Paixão, Força e Determinação.
          </p>
          {/* No celular: Compre Agora na largura toda e os outros lado a lado. */}
          <div className="mt-8 grid max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:flex-wrap">
            <Link
              href="/loja"
              className="col-span-2 rounded-md bg-pitch px-6 py-3 text-center font-heading text-sm font-bold uppercase tracking-wide text-forest-900 transition hover:bg-pitch-400"
            >
              Compre Agora
            </Link>
            {/* Os outros caminhos só aparecem quando levam a algo: inscrições
                abertas e jogo marcado. */}
            {seletivaAberta && (
              <Link href="/seletiva" className={`${botaoSecundarioTopo} ${umAtalhoSo ? "col-span-2" : ""}`}>
                Seletiva
              </Link>
            )}
            {proximosJogos.length > 0 && (
              <Link href="/agenda" className={`${botaoSecundarioTopo} ${umAtalhoSo ? "col-span-2" : ""}`}>
                Ver agenda
              </Link>
            )}
          </div>
        </div>
      </section>

      {seletivaAberta && (
        <section className="border-b border-slate-200 bg-forest-700">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
            <div className="flex flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-8">
              <div className="min-w-0 sm:flex-1 sm:basis-[420px]">
                <p className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-pitch">
                  Inscrições abertas
                </p>
                <h2 className="mt-2 font-display text-3xl uppercase text-chalk sm:text-4xl">
                  {seletiva.titulo}
                </h2>
                <p className="mt-2 font-medium text-chalk">
                  {seletiva.data} · {seletiva.local}
                </p>
                <p className="mt-3 max-w-xl text-sm text-chalk/70">{seletiva.publico}</p>
              </div>
              {diasParaSeletiva >= 0 && (
                <div className="flex items-center gap-3.5 rounded-xl border border-pitch/35 bg-forest-900/35 px-5 py-3 sm:flex-none sm:px-6">
                  <p className="sr-only">
                    {diasParaSeletiva === 0
                      ? "A seletiva é hoje."
                      : `${diasParaSeletiva === 1 ? "Falta 1 dia" : `Faltam ${diasParaSeletiva} dias`} para a seletiva.`}
                  </p>
                  {diasParaSeletiva === 0 ? (
                    <span aria-hidden="true" className="font-display text-5xl uppercase leading-none text-pitch sm:text-6xl">
                      É hoje
                    </span>
                  ) : (
                    <>
                      <span aria-hidden="true" className="font-display text-6xl leading-none text-pitch sm:text-7xl">
                        {diasParaSeletiva}
                      </span>
                      <span aria-hidden="true" className="flex flex-col gap-0.5">
                        <span className="font-heading text-xs font-bold uppercase tracking-[0.2em] text-chalk/70">
                          {diasParaSeletiva === 1 ? "Falta" : "Faltam"}
                        </span>
                        <span className="font-heading text-lg font-bold uppercase leading-tight text-chalk sm:text-xl">
                          {diasParaSeletiva === 1 ? "dia" : "dias"}
                          <span className="sm:hidden"> para a seletiva</span>
                        </span>
                      </span>
                    </>
                  )}
                </div>
              )}
              <Link
                href="/seletiva"
                className="rounded-md bg-pitch px-6 py-3.5 text-center font-heading text-sm font-bold uppercase tracking-wide text-forest-900 transition hover:bg-pitch-400 sm:flex-none"
              >
                Inscreva-se Agora
              </Link>
            </div>
          </div>
        </section>
      )}

      <HeroProdutos />

      <section id="noticias" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
        <h2 className="font-heading text-sm font-bold uppercase tracking-widest text-forest-700">
          Notícias em destaque
        </h2>
        {noticias.length === 0 ? (
          <p className="mt-4 text-slate-500">Novidades em breve.</p>
        ) : (
          <NoticiasDestaque noticias={noticias} />
        )}
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="font-heading text-sm font-bold uppercase tracking-widest text-forest-700">
            Vídeos em destaque
          </h2>
          {videos.length === 0 ? (
            <p className="mt-4 text-slate-500">Vídeos em breve.</p>
          ) : (
            <VideosDestaque videos={videos.map((v) => ({ id: v.id, youtubeId: v.youtubeId, titulo: v.titulo }))} />
          )}
        </div>
      </section>

      {/* Na entressafra, sem jogo marcado, a seção some e volta sozinha. */}
      {proximosJogos.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="font-heading text-sm font-bold uppercase tracking-widest text-forest-700">
            Próximos jogos
          </h2>
          <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {proximosJogos.map((jogo) => (
              <div
                key={jogo.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-heading font-bold uppercase tracking-wide text-forest-800">
                    Goiás F.A. {jogo.mandante ? "x" : "@"} {jogo.adversario}
                  </p>
                  <p className="text-sm text-slate-500">{jogo.local}</p>
                </div>
                <p className="text-sm font-medium text-slate-600">
                  {formatDataHora(jogo.dataHora)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <FacaParte
        seletivaAberta={seletivaAberta}
        diaSeletiva={diaCurto(seletiva.dia)}
        publicoSeletiva={seletiva.publico}
      />
    </div>
  );
}
