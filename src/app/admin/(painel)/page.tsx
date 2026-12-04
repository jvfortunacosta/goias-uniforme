import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAdminSession, temPermissao } from "@/lib/auth";
import { formatCents } from "@/lib/format";
import { getConfiguracaoLoja, seletivaAbertaAgora, vendasEstaoAbertas } from "@/lib/loja";
import { agruparPorAtleta } from "@/lib/seletivaAtletas";
import { filtroDaEdicao, EDICAO_ATUAL } from "@/lib/seletivaEvento";

export const dynamic = "force-dynamic";

// Início do dia no horário de Brasília (UTC-3, sem horário de verão).
function inicioDeHoje() {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return new Date(`${hoje}T00:00:00-03:00`);
}

type Indicador = { rotulo: string; valor: string; detalhe?: string; destaque?: boolean };

function Bloco({
  titulo,
  href,
  acao,
  estado,
  indicadores,
}: {
  titulo: string;
  href: string;
  acao: string;
  estado?: { texto: string; aberto: boolean };
  indicadores: Indicador[];
}) {
  const id = `inicio-${titulo.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id={id} className="font-heading text-lg font-bold uppercase tracking-wide text-forest-800">
            {titulo}
          </h2>
          {estado && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                estado.aberto ? "bg-pitch-50 text-forest-700" : "bg-slate-100 text-slate-700"
              }`}
            >
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${estado.aberto ? "bg-pitch-600" : "bg-slate-500"}`} />
              {estado.texto}
            </span>
          )}
        </div>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-forest-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          {acao} <span aria-hidden="true">&nbsp;→</span>
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {indicadores.map((ind) => (
          <div key={ind.rotulo} className={`rounded-lg p-3 ${ind.destaque ? "bg-amber-50" : "bg-slate-50"}`}>
            <dt className="text-xs font-medium text-slate-600">{ind.rotulo}</dt>
            <dd className="mt-1 font-display text-2xl tabular-nums text-forest-700">{ind.valor}</dd>
            {ind.detalhe && <dd className="text-xs text-slate-600">{ind.detalhe}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

const dataLonga = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Sao_Paulo",
});
const dataHoraJogo = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export default async function AdminInicioPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const pode = (secao: string) => temPermissao(session, secao);
  const hoje = inicioDeHoje();
  const config = await getConfiguracaoLoja();
  const blocos: React.ReactNode[] = [];

  if (pode("pedidos")) {
    // Pedidos arquivados (testes, descartados) não entram em nenhuma contagem.
    const [criadosHoje, pagosHoje, aguardandoProducao, pendentes] = await Promise.all([
      prisma.pedido.count({ where: { arquivadoEm: null, dataCriacao: { gte: hoje } } }),
      prisma.pedido.findMany({
        where: { arquivadoEm: null, statusPedido: "pago", dataPagamento: { gte: hoje } },
        select: { valorTotalCents: true },
      }),
      prisma.pedido.count({ where: { arquivadoEm: null, statusPedido: "pago", statusOperacional: null } }),
      prisma.pedido.count({
        where: {
          arquivadoEm: null,
          statusPedido: { in: ["aguardando_pagamento", "aguardando_pix", "processando"] },
          dataCriacao: { gte: hoje },
        },
      }),
    ]);
    const aberta = vendasEstaoAbertas(config);
    blocos.push(
      <Bloco
        key="loja"
        titulo="Loja"
        href="/admin/pedidos"
        acao="Ver pedidos"
        estado={{ texto: aberta ? "Vendas abertas" : "Vendas encerradas", aberto: aberta }}
        indicadores={[
          { rotulo: "Pedidos hoje", valor: String(criadosHoje), detalhe: `${pendentes} aguardando pagamento` },
          { rotulo: "Pagos hoje", valor: String(pagosHoje.length) },
          { rotulo: "Recebido hoje", valor: formatCents(pagosHoje.reduce((t, p) => t + p.valorTotalCents, 0)) },
          {
            rotulo: "A produzir",
            valor: String(aguardandoProducao),
            detalhe: "pedidos pagos sem andamento",
            destaque: aguardandoProducao > 0,
          },
        ]}
      />
    );
  }

  if (pode("seletiva")) {
    const inscricoes = await prisma.inscricaoSeletiva.findMany({
      where: { excluidoEm: null, ...filtroDaEdicao(EDICAO_ATUAL) },
    });
    const atletas = agruparPorAtleta(inscricoes);
    const aberta = seletivaAbertaAgora(config);
    blocos.push(
      <Bloco
        key="seletiva"
        titulo="Seletiva"
        href="/admin/seletiva"
        acao="Ver inscrições"
        estado={{ texto: aberta ? "Inscrições abertas" : "Inscrições encerradas", aberto: aberta }}
        indicadores={[
          { rotulo: "Inscrições hoje", valor: String(inscricoes.filter((i) => i.criadoEm >= hoje).length) },
          {
            rotulo: "Pagas hoje",
            valor: String(inscricoes.filter((i) => i.statusPagamento === "pago" && i.dataPagamento && i.dataPagamento >= hoje).length),
          },
          { rotulo: "Atletas confirmados", valor: String(atletas.filter((a) => a.status === "pago").length) },
          { rotulo: "Pendentes", valor: String(atletas.filter((a) => a.status === "pendente").length) },
        ]}
      />
    );
  }

  if (pode("noticias") || pode("agenda") || pode("videos")) {
    const [proximoJogo, publicadas, rascunhos, videos] = await Promise.all([
      pode("agenda")
        ? prisma.jogo.findFirst({ where: { ativo: true, dataHora: { gte: new Date() } }, orderBy: { dataHora: "asc" } })
        : null,
      pode("noticias") ? prisma.noticia.count({ where: { ativo: true } }) : 0,
      pode("noticias") ? prisma.noticia.count({ where: { ativo: false } }) : 0,
      pode("videos") ? prisma.video.count({ where: { ativo: true } }) : 0,
    ]);
    const indicadores: Indicador[] = [];
    if (pode("agenda")) {
      indicadores.push({
        rotulo: "Próximo jogo",
        valor: proximoJogo ? dataHoraJogo.format(proximoJogo.dataHora) : "-",
        detalhe: proximoJogo ? `contra ${proximoJogo.adversario}` : "nenhum jogo marcado",
      });
    }
    if (pode("noticias")) {
      indicadores.push({ rotulo: "Notícias publicadas", valor: String(publicadas) });
      indicadores.push({ rotulo: "Rascunhos", valor: String(rascunhos) });
    }
    if (pode("videos")) indicadores.push({ rotulo: "Vídeos no site", valor: String(videos) });
    const primeiro = pode("noticias") ? "/admin/noticias" : pode("agenda") ? "/admin/agenda" : "/admin/videos";
    blocos.push(
      <Bloco key="conteudo" titulo="Conteúdo" href={primeiro} acao="Gerenciar conteúdo" indicadores={indicadores} />
    );
  }

  const primeiroNome = session.nome.trim().split(/\s+/)[0] || "equipe";

  return (
    <div>
      <p className="text-sm text-slate-600 first-letter:uppercase">{dataLonga.format(new Date())}</p>
      <h1 className="mb-6 min-w-0 break-words font-heading text-2xl font-bold uppercase tracking-wide text-forest-800">
        Olá, {primeiroNome}
      </h1>
      {blocos.length > 0 ? (
        <div className="space-y-5">{blocos}</div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-slate-600">
          Sua conta ainda não tem nenhuma seção liberada. Fale com o administrador.
        </p>
      )}
    </div>
  );
}
