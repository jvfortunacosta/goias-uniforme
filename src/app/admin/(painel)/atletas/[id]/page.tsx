import Link from "next/link";
import { notFound } from "next/navigation";
import { botaoSecundario, CabecalhoPagina, cartao, linkAcao, Selo, tituloSecao } from "@/components/AdminUi";
import { AcordosDoAtleta } from "@/components/AcordosDoAtleta";
import { AcessoDoAtleta } from "@/components/AcessoDoAtleta";
import { BotaoCobrar } from "@/components/BotaoCobrar";
import { BotaoRegistrarPagamento } from "@/components/BotaoRegistrarPagamento";
import { DebitoNaFicha } from "@/components/DebitoNaFicha";
import { Icone, type NomeIcone } from "@/components/Icone";
import { MesesDoAtleta, type MesFicha } from "@/components/MesesDoAtleta";
import { dadosPagador, getConfiguracaoMensalidade, valorDoAtleta } from "@/lib/cobranca";
import { estadoDoDebito } from "@/lib/debitoAutomatico";
import { formatarCpf, formatarTelefone } from "@/lib/contato";
import { formatCents, formatDataHora } from "@/lib/format";
import {
  competenciaDoDia,
  diaCompleto,
  ehMenor,
  hojeEmBrasilia,
  idadeEm,
  listarFaltas,
  mesEAno,
  nomeDoMes,
  paraDia,
  pendenciasDoCadastro,
  situacaoDa,
  somarMeses,
} from "@/lib/mensalidades";
import { rotuloModalidade, rotuloUnidade } from "@/lib/playbook";
import { acessosDaFicha } from "@/lib/convite";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const ICONE_HISTORICO: Record<string, NomeIcone> = {
  email: "email",
  whatsapp: "whatsapp",
  pagamento: "certo",
  cobranca: "mensalidades",
  cadastro: "lapis",
};
const HISTORICO_CURTO = 12;

function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-painel-suave">{rotulo}</dt>
      <dd className="mt-0.5 break-words text-[15px]">{children}</dd>
    </div>
  );
}
const Falta = () => <span className="font-medium text-[#7a4300]">Falta preencher</span>;

export default async function FichaAtletaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ano?: string; historico?: string }>;
}) {
  await exigirPagina("atletas");
  const [{ id }, { ano: anoPedido, historico: verHistorico }] = await Promise.all([params, searchParams]);
  const tudo = verHistorico === "tudo";
  const [atleta, historico] = await Promise.all([
    prisma.atleta.findUnique({
      where: { id },
      include: {
        plano: true,
        mensalidades: { orderBy: { competencia: "asc" } },
        acordos: { orderBy: { criadoEm: "desc" }, include: { parcelas: { orderBy: { numero: "asc" } } } },
      },
    }),
    prisma.historicoAtleta.findMany({
      where: { atletaId: id },
      orderBy: { criadoEm: "desc" },
      take: tudo ? 500 : HISTORICO_CURTO + 1,
    }),
  ]);
  if (!atleta) notFound();

  const hoje = hojeEmBrasilia();
  const atual = competenciaDoDia(hoje);
  const dados = dadosPagador(atleta);
  const menor = ehMenor(dados, hoje);
  const faltas = pendenciasDoCadastro(dados, hoje);
  const valorCents = valorDoAtleta(atleta);
  const debito = estadoDoDebito(atleta);
  const diaVencimento = debito === "desligado" ? 0 : (await getConfiguracaoMensalidade()).diaVencimento;

  const mensalidades = atleta.mensalidades.map((m) => {
    const vencimento = paraDia(m.vencimento);
    return { ...m, vencimento, situacao: situacaoDa({ status: m.status, vencimento }, hoje) };
  });
  const atrasadas = mensalidades.filter((m) => m.situacao === "atrasada");
  const abertas = mensalidades
    .filter((m) => m.status === "aberta")
    .map((m) => ({
      id: m.id,
      competencia: m.competencia,
      valorCents: m.valorCents,
      atrasada: m.situacao === "atrasada",
    }));
  const devido = atrasadas.reduce((t, m) => t + m.valorCents, 0);

  const limite = somarMeses(atual, 12);
  const primeiroAno = Number([atleta.cobrarDesde, mensalidades[0]?.competencia ?? atual, atual].sort()[0].slice(0, 4));
  const ultimoAno = Number(limite.slice(0, 4));
  const ano = Math.min(Math.max(Number(anoPedido) || Number(atual.slice(0, 4)), primeiroAno), ultimoAno);
  const meses: MesFicha[] = Array.from({ length: 12 }, (_, i) => {
    const competencia = `${ano}-${String(i + 1).padStart(2, "0")}`;
    const m = mensalidades.find((x) => x.competencia === competencia);
    return {
      competencia,
      mensalidade: m
        ? {
            id: m.id,
            situacao: m.situacao,
            valorCents: m.valorCents,
            vencimento: m.vencimento,
            pagoEm: m.pagoEm && paraDia(m.pagoEm),
            forma: m.formaPagamento,
            manual: m.pagoManualmente,
            link: m.linkPagamento,
          }
        : null,
      podeLancar: valorCents > 0 && competencia >= atleta.cobrarDesde && competencia <= limite,
    };
  });
  const linkAno = (a: number) => `/admin/atletas/${id}?ano=${a}`;
  const setaAno =
    "inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

  return (
    <div>
      <CabecalhoPagina
        titulo={atleta.nome}
        voltar={{ href: "/admin/atletas", rotulo: "Atletas" }}
        acoes={
          <>
            <Link href={`/admin/atletas/${id}/editar`} className={`${botaoSecundario} max-sm:!px-3`}>
              <Icone nome="lapis" className="h-[18px] w-[18px]" />
              <span className="max-sm:sr-only">Editar</span>
            </Link>
            {abertas.length > 0 && (
              <>
                <BotaoRegistrarPagamento
                  key={abertas.map((m) => m.id).join()}
                  atletaId={id}
                  meses={abertas}
                  hoje={hoje}
                />
                <BotaoCobrar atletaId={id} nome={atleta.nome} destaque />
              </>
            )}
          </>
        }
      >
        <span>
          {atleta.plano.nome}, {valorCents > 0 ? `${formatCents(valorCents)} por mês` : "sem mensalidade"}
          {atleta.valorEspecialCents !== null && " (valor especial)"}
        </span>
        {!atleta.ativo && <Selo tom="neutro">Inativo</Selo>}
        {debito === "ligado" && <Selo tom="info">Débito no cartão</Selo>}
        {atleta.ativo && mensalidades.length > 0 && atrasadas.length === 0 && <Selo tom="sucesso">Em dia</Selo>}
      </CabecalhoPagina>

      {atrasadas.length > 0 && (
        <section
          aria-label="Em aberto"
          className="mb-6 flex items-center gap-4 rounded-2xl border border-[#f0bdb7] bg-[#fdf0ee] px-5 py-4 text-[#7d160f]"
        >
          <Icone nome="alerta" className="h-6 w-6" />
          <p className="text-[15px]">
            <strong className="block text-lg font-bold leading-tight tabular-nums">{formatCents(devido)} em aberto</strong>
            {atrasadas.length === 1
              ? `Mensalidade de ${mesEAno(atrasadas[0].competencia)} não paga.`
              : `${atrasadas.length} meses não pagos: ${listarFaltas(
                  atrasadas.map((m) => ({
                    texto: m.competencia.slice(0, 4) === atual.slice(0, 4) ? nomeDoMes(m.competencia) : mesEAno(m.competencia),
                  }))
                )}.`}
          </p>
        </section>
      )}

      {faltas.length > 0 && (
        <p className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-[#fff0d2] px-5 py-2.5 text-[15px] text-[#7a4300]">
          <span>
            Falta no cadastro: {listarFaltas(faltas)}.
            {faltas.some((f) => f.bloqueia) && " Sem isso o link de pagamento não sai."}
          </span>
          <Link
            href={`/admin/atletas/${id}/editar`}
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2"
          >
            Completar
          </Link>
        </p>
      )}

      <section aria-labelledby="ficha-meses" className={`mb-6 p-5 ${cartao}`}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="ficha-meses" className={tituloSecao}>
            Mensalidades
          </h2>
          <nav aria-label="Ano" className="-mr-2 flex items-center">
            {ano > primeiroAno ? (
              <Link href={linkAno(ano - 1)} scroll={false} aria-label={`Ver ${ano - 1}`} className={setaAno}>
                <Icone nome="esquerda" className="h-[18px] w-[18px]" />
              </Link>
            ) : (
              <span className="h-11 w-11" />
            )}
            <span className="min-w-12 text-center font-semibold tabular-nums">{ano}</span>
            {ano < ultimoAno ? (
              <Link href={linkAno(ano + 1)} scroll={false} aria-label={`Ver ${ano + 1}`} className={setaAno}>
                <Icone nome="direita" className="h-[18px] w-[18px]" />
              </Link>
            ) : (
              <span className="h-11 w-11" />
            )}
          </nav>
        </div>
        <MesesDoAtleta atletaId={id} meses={meses} valorAtualCents={valorCents} hoje={hoje} />
      </section>

      {debito !== "desligado" && (
        <DebitoNaFicha atletaId={id} estado={debito} cartaoDebito={atleta.cartaoDebito} dia={diaVencimento} />
      )}

      <AcordosDoAtleta
        key={abertas.map((m) => m.id).join()}
        atletaId={id}
        hoje={hoje}
        atrasadas={abertas.filter((m) => m.atrasada)}
        acordos={atleta.acordos.map((a) => ({
          id: a.id,
          status: a.status,
          totalCents: a.totalCents,
          parcelas: a.parcelas.map((p) => ({
            id: p.id,
            numero: p.numero,
            valorCents: p.valorCents,
            vencimento: paraDia(p.vencimento),
            status: p.status,
            pagoEm: p.pagoEm && paraDia(p.pagoEm),
            forma: p.formaPagamento,
          })),
        }))}
      />

      <AcessoDoAtleta atletaId={id} contatos={await acessosDaFicha(atleta, hoje)} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <section aria-labelledby="ficha-dados" className={`p-5 ${cartao}`}>
          <h2 id="ficha-dados" className={`mb-4 ${tituloSecao}`}>
            Dados
          </h2>
          <dl className="space-y-3.5">
            <Dado rotulo="Nascimento">
              {dados.dataNascimento ? (
                `${diaCompleto(dados.dataNascimento)}, ${idadeEm(dados.dataNascimento, hoje)} anos`
              ) : (
                <Falta />
              )}
            </Dado>
            {(atleta.responsavelNome || menor) && (
              <>
                <Dado rotulo="Responsável pelo pagamento">{atleta.responsavelNome ?? <Falta />}</Dado>
                <Dado rotulo="CPF do responsável">
                  {atleta.responsavelCpf ? formatarCpf(atleta.responsavelCpf) : <Falta />}
                </Dado>
                <Dado rotulo="WhatsApp do responsável">
                  {atleta.responsavelTelefone ? formatarTelefone(atleta.responsavelTelefone) : <Falta />}
                </Dado>
                <Dado rotulo="E-mail do responsável">{atleta.responsavelEmail ?? <Falta />}</Dado>
              </>
            )}
            {atleta.responsavelNome || menor ? (
              <>
                {atleta.cpf && <Dado rotulo="CPF do atleta">{formatarCpf(atleta.cpf)}</Dado>}
                {atleta.telefone && <Dado rotulo="WhatsApp do atleta">{formatarTelefone(atleta.telefone)}</Dado>}
                {atleta.email && <Dado rotulo="E-mail do atleta">{atleta.email}</Dado>}
              </>
            ) : (
              <>
                <Dado rotulo="CPF">{atleta.cpf ? formatarCpf(atleta.cpf) : <Falta />}</Dado>
                <Dado rotulo="WhatsApp">{atleta.telefone ? formatarTelefone(atleta.telefone) : <Falta />}</Dado>
                <Dado rotulo="E-mail">{atleta.email ?? <Falta />}</Dado>
              </>
            )}
            <Dado rotulo="Em campo">
              {[...atleta.modalidades.map(rotuloModalidade), ...atleta.unidades.map(rotuloUnidade), atleta.posicao]
                .filter(Boolean)
                .join(", ") || "Não informado"}
            </Dado>
            <Dado rotulo="Lembrete por WhatsApp">{atleta.aceitaWhatsapp ? "Autorizado" : "Não autorizado"}</Dado>
            <Dado rotulo="Cobrado desde">{mesEAno(atleta.cobrarDesde)}</Dado>
            {atleta.observacoes && (
              <Dado rotulo="Observações">
                <span className="whitespace-pre-wrap">{atleta.observacoes}</span>
              </Dado>
            )}
          </dl>
        </section>

        <section aria-labelledby="ficha-historico" className={`p-5 ${cartao}`}>
          <h2 id="ficha-historico" className={`mb-4 ${tituloSecao}`}>
            Histórico
          </h2>
          {historico.length === 0 ? (
            <p className="text-painel-suave">Nada registrado ainda.</p>
          ) : (
            <ul className="space-y-4">
              {(tudo ? historico : historico.slice(0, HISTORICO_CURTO)).map((h) => (
                <li key={h.id} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-painel-fundo text-painel-suave">
                    <Icone nome={ICONE_HISTORICO[h.tipo] ?? "relogio"} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words text-[15px] leading-snug">{h.descricao}</p>
                    <p className="mt-0.5 text-[13px] text-painel-suave">
                      {formatDataHora(h.criadoEm)}, {h.autor ?? "automático"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!tudo && historico.length > HISTORICO_CURTO && (
            <Link href={`/admin/atletas/${id}?ano=${ano}&historico=tudo`} scroll={false} className={`${linkAcao} -ml-2 mt-2`}>
              Ver histórico completo
            </Link>
          )}
        </section>
      </div>
    </div>
  );
}
