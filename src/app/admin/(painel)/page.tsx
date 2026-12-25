import Link from "next/link";
import { CabecalhoPagina, cartao, EstadoVazio } from "@/components/AdminUi";
import { Icone, type NomeIcone } from "@/components/Icone";
import { secoesPermitidas } from "@/lib/adminAcesso";
import { temPermissao } from "@/lib/auth";
import { carregarEstudoDoTime } from "@/lib/estudoDoTimeDados";
import { formatCents } from "@/lib/format";
import { getConfiguracaoLoja, seletivaAbertaAgora, vendasEstaoAbertas } from "@/lib/loja";
import { competenciaDoDia, hojeEmBrasilia, maiuscula, nomeDoMes } from "@/lib/mensalidades";
import { resumoDoMes } from "@/lib/mensalidadesPainel";
import { carregarPendencias, inscricoesAtuais } from "@/lib/pendencias";
import { prisma } from "@/lib/prisma";
import { agruparPorAtleta } from "@/lib/seletivaAtletas";
import { EDICAO_ATUAL } from "@/lib/seletivaEvento";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

type Tarefa = {
  icone: NomeIcone;
  tom: "erro" | "alerta" | "neutro";
  titulo: string;
  detalhe: string;
  acao: string;
  href: string;
};

const TONS = {
  erro: "bg-[#fce6e3] text-[#9b1c14]",
  alerta: "bg-[#fff0d2] text-[#7a4300]",
  neutro: "bg-[#e9edea] text-[#465149]",
};

const dataLonga = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Sao_Paulo",
});
const diaJogo = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function tempoParado(desde: Date | null) {
  if (!desde) return "Já pagos e sem andamento.";
  const dias = Math.floor((Date.now() - desde.getTime()) / 86_400_000);
  return dias < 1 ? "O mais antigo foi pago hoje." : `O mais antigo espera há ${plural(dias, "dia", "dias")}.`;
}

export default async function AdminInicioPage() {
  const session = await exigirPagina("");

  const pode = (secao: string) => temPermissao(session, secao);
  const secoes = secoesPermitidas(session.isMaster, session.permissoes);
  const hoje = hojeEmBrasilia();
  const mes = competenciaDoDia(hoje);
  const inicioDoMes = new Date(`${mes}-01T00:00:00-03:00`);

  const [pendencias, config, mensalidades, vendas, inscricoes, proximoJogo, estudo] = await Promise.all([
    carregarPendencias(secoes.join(",")),
    getConfiguracaoLoja(),
    pode("mensalidades") ? resumoDoMes(mes) : null,
    pode("pedidos")
      ? prisma.pedido.aggregate({
          where: { arquivadoEm: null, statusPedido: "pago", dataPagamento: { gte: inicioDoMes } },
          _count: { _all: true },
          _sum: { valorTotalCents: true },
        })
      : null,
    pode("seletiva") ? inscricoesAtuais() : null,
    pode("agenda")
      ? prisma.jogo.findFirst({ where: { ativo: true, dataHora: { gte: new Date() } }, orderBy: { dataHora: "asc" } })
      : null,
    pode("playbook") ? carregarEstudoDoTime() : null,
  ]);

  const tarefas: Tarefa[] = [];
  const { mensalidades: atraso, pedidos, rascunhos } = pendencias;
  if (atraso.atletas > 0) {
    tarefas.push({
      icone: "mensalidades",
      tom: "erro",
      titulo: plural(atraso.atletas, "atleta com mensalidade atrasada", "atletas com mensalidade atrasada"),
      detalhe: `${formatCents(atraso.valorCents)} em aberto.`,
      acao: "Cobrar",
      href: "/admin/mensalidades",
    });
  }
  if (pedidos.total > 0) {
    tarefas.push({
      icone: "loja",
      tom: "alerta",
      titulo: plural(pedidos.total, "pedido pago esperando produção", "pedidos pagos esperando produção"),
      detalhe: tempoParado(pedidos.maisAntigo),
      acao: "Ver pedidos",
      href: "/admin/pedidos",
    });
  }
  if (pendencias.estornados > 0) {
    tarefas.push({
      icone: "loja",
      tom: "erro",
      titulo: plural(pendencias.estornados, "pedido com o dinheiro devolvido", "pedidos com o dinheiro devolvido"),
      detalhe: "Confira antes de produzir ou entregar. Some daqui quando for arquivado.",
      acao: "Conferir",
      href: "/admin/pedidos?aba=cancelado",
    });
  }
  if (pendencias.seletiva > 0) {
    tarefas.push({
      icone: "seletiva",
      tom: "alerta",
      titulo: plural(pendencias.seletiva, "inscrito na seletiva não pagou", "inscritos na seletiva não pagaram"),
      detalhe: `Seletiva em ${EDICAO_ATUAL.data}.`,
      acao: "Ver inscritos",
      href: "/admin/seletiva?status=pendente",
    });
  }
  if (pendencias.convites > 0) {
    tarefas.push({
      icone: "atletas",
      tom: "alerta",
      titulo: plural(pendencias.convites, "cadastro para aprovar", "cadastros para aprovar"),
      detalhe: "Chegaram pelo link de convite.",
      acao: "Conferir",
      href: "/admin/atletas/convite",
    });
  }
  if (pendencias.cadastros > 0) {
    tarefas.push({
      icone: "atletas",
      tom: "alerta",
      titulo: plural(pendencias.cadastros, "cadastro de atleta incompleto", "cadastros de atleta incompletos"),
      detalhe: "Sem os dados completos a cobrança não sai.",
      acao: "Completar",
      href: "/admin/atletas?ver=incompletos",
    });
  }
  if (rascunhos.total > 0) {
    tarefas.push({
      icone: "site",
      tom: "neutro",
      titulo: plural(rascunhos.total, "notícia em rascunho", "notícias em rascunho"),
      detalhe: rascunhos.total === 1 ? "Ainda não aparece no site." : "Ainda não aparecem no site.",
      acao: "Revisar",
      href: "/admin/noticias",
    });
  }

  const numeros: { rotulo: string; valor: string; detalhe: string; progresso?: number }[] = [];
  if (mensalidades && mensalidades.total > 0) {
    numeros.push({
      rotulo: "Mensalidades recebidas",
      valor: formatCents(mensalidades.recebidoCents),
      detalhe: `de ${formatCents(mensalidades.previstoCents)}`,
      progresso: Math.round((mensalidades.recebidoCents / Math.max(mensalidades.previstoCents, 1)) * 100),
    });
  }
  if (vendas) {
    numeros.push({
      rotulo: "Vendas da loja",
      valor: formatCents(vendas._sum.valorTotalCents ?? 0),
      detalhe: `${plural(vendas._count._all, "pedido pago", "pedidos pagos")}, vendas ${vendasEstaoAbertas(config) ? "abertas" : "encerradas"}`,
    });
  }
  if (inscricoes) {
    const atletas = agruparPorAtleta(inscricoes);
    numeros.push({
      rotulo: "Seletiva",
      valor: plural(atletas.filter((a) => a.status === "pago").length, "confirmado", "confirmados"),
      detalhe: `de ${plural(atletas.length, "inscrito", "inscritos")}, inscrições ${seletivaAbertaAgora(config) ? "abertas" : "encerradas"}`,
    });
  }
  if (estudo && estudo.total > 0) {
    numeros.push({
      rotulo: "Playbook estudado",
      valor: `${estudo.porcento}%`,
      detalhe: estudo.porAtleta.length ? plural(estudo.porAtleta.length, "atleta devendo", "atletas devendo") : "todo mundo em dia",
    });
  }
  if (proximoJogo) {
    numeros.push({
      rotulo: "Próximo jogo",
      valor: diaJogo.format(proximoJogo.dataHora).replace(", ", " às "),
      detalhe: `contra ${proximoJogo.adversario}`,
    });
  }

  return (
    <div>
      <p className="text-sm text-painel-suave first-letter:uppercase">{dataLonga.format(new Date())}</p>
      <CabecalhoPagina titulo="O que precisa de você hoje" />

      {secoes.length === 0 ? (
        <div className={cartao}>
          <EstadoVazio icone="usuarios" titulo="Sua conta ainda não tem nenhuma seção liberada.">
            Fale com o administrador do painel.
          </EstadoVazio>
        </div>
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="para-resolver" className={`overflow-hidden ${cartao}`}>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 id="para-resolver" className="font-semibold">
                Para resolver
              </h2>
              {tarefas.length > 0 && (
                <span className="text-sm text-painel-suave">{plural(tarefas.length, "pendência", "pendências")}</span>
              )}
            </div>
            {tarefas.length === 0 ? (
              <div className="border-t border-painel-linha">
                <EstadoVazio icone="certo" titulo="Tudo em dia">
                  Quando algo precisar de você, aparece aqui.
                </EstadoVazio>
              </div>
            ) : (
              <ul>
                {tarefas.map((t) => (
                  <li
                    key={t.titulo}
                    className="relative flex items-center gap-4 border-t border-painel-linha px-5 py-4 transition-colors hover:bg-painel-fundo/70"
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${TONS[t.tom]}`}>
                      <Icone nome={t.icone} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-snug">{t.titulo}</p>
                      <p className="mt-0.5 text-sm text-painel-suave">{t.detalhe}</p>
                    </div>
                    <Link
                      href={t.href}
                      className="inline-flex min-h-11 shrink-0 items-center rounded-lg text-sm font-semibold text-forest-500 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-forest-500 sm:border sm:border-painel-controle sm:bg-white sm:px-4"
                    >
                      <span className="sr-only sm:not-sr-only">{t.acao}</span>
                      <Icone nome="direita" className="h-5 w-5 text-painel-suave sm:hidden" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {numeros.length > 0 && (
            <section aria-labelledby="mes-em-numeros" className={`p-5 ${cartao}`}>
              <h2 id="mes-em-numeros" className="mb-4 font-semibold">
                {maiuscula(nomeDoMes(mes))} em números
              </h2>
              <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:flex">
                {numeros.map((n, i) => (
                  <div
                    key={n.rotulo}
                    className={`min-w-0 ${n.progresso !== undefined ? "lg:flex-[1.6]" : "lg:flex-1"} ${
                      i > 0 ? "lg:border-l lg:border-painel-linha lg:pl-6" : ""
                    }`}
                  >
                    <dt className="text-sm text-painel-suave">{n.rotulo}</dt>
                    <dd className="mt-1 text-2xl font-bold leading-tight tabular-nums">{n.valor}</dd>
                    <dd className="mt-0.5 text-sm text-painel-suave">{n.detalhe}</dd>
                    {n.progresso !== undefined && (
                      <dd className="mt-2.5">
                        <div
                          role="img"
                          aria-label={`${n.progresso}% recebido`}
                          className="h-2 overflow-hidden rounded-full bg-[#e3e9e4]"
                        >
                          <div className="h-full rounded-full bg-forest-500" style={{ width: `${n.progresso}%` }} />
                        </div>
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
