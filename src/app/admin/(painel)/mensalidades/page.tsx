import Link from "next/link";
import { botaoPrimario, botaoSecundario, CabecalhoPagina, cartao, EstadoVazio, FaixaResumo } from "@/components/AdminUi";
import { AvisoAsaas } from "@/components/AvisoAsaas";
import { BotaoLancarMes } from "@/components/BotaoLancarMes";
import { Icone } from "@/components/Icone";
import { MensalidadesLista } from "@/components/MensalidadesLista";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { modoAsaas } from "@/lib/asaas";
import { formatCents } from "@/lib/format";
import {
  competenciaDoDia,
  competenciaValida,
  hojeEmBrasilia,
  maiuscula,
  mesEAno,
  nomeDoMes,
  somarMeses,
} from "@/lib/mensalidades";
import { carregarMes, contarSemMensalidade, resumoDoMes } from "@/lib/mensalidadesPainel";
import { prisma } from "@/lib/prisma";
import { exigirPagina } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const setaMes =
  "inline-flex h-11 w-11 items-center justify-center rounded-lg text-painel-tinta hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500";

export default async function MensalidadesPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await exigirPagina("mensalidades");
  const { mes: mesPedido } = await searchParams;
  const hoje = hojeEmBrasilia();
  const atual = competenciaDoDia(hoje);
  const proximo = somarMeses(atual, 1);
  const mes = competenciaValida(mesPedido) && mesPedido <= proximo ? mesPedido : atual;

  const [linhas, resumo, semMensalidade, atletas] = await Promise.all([
    carregarMes(mes, hoje),
    resumoDoMes(mes),
    contarSemMensalidade(mes),
    prisma.atleta.count(),
  ]);
  const anteriores = linhas.reduce(
    (t, l) => t + l.devidoCents - (l.situacao === "atrasada" ? l.valorCents : 0),
    0
  );
  const exportar = `/api/admin/mensalidades/export?mes=${mes}`;
  const irPara = (c: string) => (c === atual ? "/admin/mensalidades" : `/admin/mensalidades?mes=${c}`);

  return (
    <div>
      <CabecalhoPagina
        titulo="Mensalidades"
        acoes={
          <>
            {linhas.length > 0 && (
              <a href={exportar} className={`${botaoSecundario} max-sm:hidden`}>
                Exportar
              </a>
            )}
            <Link href="/admin/mensalidades/config" className={`${botaoSecundario} max-sm:hidden`}>
              <Icone nome="ajustes" className="h-[18px] w-[18px]" />
              Configurar
            </Link>
            <Link href="/admin/atletas/novo" className={botaoPrimario}>
              <Icone nome="adicionar" className="h-[18px] w-[18px]" />
              Cadastrar atleta
            </Link>
            <div className="sm:hidden">
              <MenuSuspenso
                rotulo="Mais opções"
                itens={[
                  ...(linhas.length > 0 ? [{ rotulo: "Exportar planilha", href: exportar, baixar: true }] : []),
                  { rotulo: "Configurar", href: "/admin/mensalidades/config" },
                ]}
                classeGatilho={`${botaoSecundario} !px-3`}
              />
            </div>
          </>
        }
      >
        <nav aria-label="Mês" className="-ml-3 flex items-center">
          <Link href={irPara(somarMeses(mes, -1))} aria-label={`Ver ${mesEAno(somarMeses(mes, -1))}`} className={setaMes}>
            <Icone nome="esquerda" className="h-[18px] w-[18px]" />
          </Link>
          <span aria-current="date" className="min-w-40 text-center font-medium text-painel-tinta">
            {maiuscula(mesEAno(mes))}
          </span>
          {mes < proximo ? (
            <Link href={irPara(somarMeses(mes, 1))} aria-label={`Ver ${mesEAno(somarMeses(mes, 1))}`} className={setaMes}>
              <Icone nome="direita" className="h-[18px] w-[18px]" />
            </Link>
          ) : (
            <span className="h-11 w-11" />
          )}
        </nav>
      </CabecalhoPagina>

      <AvisoAsaas modo={modoAsaas()} />

      {atletas === 0 ? (
        <div className={cartao}>
          <EstadoVazio
            icone="atletas"
            titulo="Comece cadastrando os atletas"
            acoes={
              <Link href="/admin/atletas/novo" className={botaoPrimario}>
                Cadastrar o primeiro atleta
              </Link>
            }
          >
            Nome e categoria já bastam pra começar. CPF, e-mail e WhatsApp podem entrar depois.
          </EstadoVazio>
        </div>
      ) : (
        <>
          {resumo.total > 0 && (
            <FaixaResumo
              itens={[
                { rotulo: "Recebido", valor: formatCents(resumo.recebidoCents) },
                { rotulo: "Em aberto neste mês", valor: formatCents(resumo.abertoCents) },
                { rotulo: "Pagaram", valor: `${resumo.pagaram} de ${resumo.total}` },
                ...(anteriores > 0 ? [{ rotulo: "Atrasado de antes", valor: formatCents(anteriores) }] : []),
              ]}
            />
          )}
          {semMensalidade > 0 && (
            <div className={`mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${cartao}`}>
              <p className="text-[15px]">
                {semMensalidade === 1
                  ? `1 atleta ainda sem mensalidade em ${nomeDoMes(mes)}.`
                  : `${semMensalidade} atletas ainda sem mensalidade em ${nomeDoMes(mes)}.`}
              </p>
              <BotaoLancarMes competencia={mes} rotulo={`Lançar ${nomeDoMes(mes)}`} />
            </div>
          )}
          {linhas.length > 0 ? (
            <MensalidadesLista key={mes} linhas={linhas} hoje={hoje} />
          ) : (
            semMensalidade === 0 && (
              <div className={cartao}>
                <EstadoVazio icone="mensalidades" titulo={`Nenhuma mensalidade em ${mesEAno(mes)}.`} />
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
