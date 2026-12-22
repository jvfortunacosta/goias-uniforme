import { cartao, EstadoVazio, Selo, tituloSecao } from "@/components/AdminUi";
import { BotaoPagar } from "@/components/atleta/BotaoPagar";
import { DebitoAutomatico } from "@/components/atleta/DebitoAutomatico";
import { modoAsaas } from "@/lib/asaas";
import { dadosPagador, getConfiguracaoMensalidade } from "@/lib/cobranca";
import { estadoDoDebito, primeiroMesDoDebito, sincronizarDebito } from "@/lib/debitoAutomatico";
import { formatCents } from "@/lib/format";
import {
  diaCompleto,
  fraseVencimento,
  hojeEmBrasilia,
  maiuscula,
  mesEAno,
  pagadorConhecido,
  paraDia,
  rotuloForma,
  situacaoDa,
} from "@/lib/mensalidades";
import { prisma } from "@/lib/prisma";
import { exigirAtleta } from "@/lib/sessaoAtleta";

export const dynamic = "force-dynamic";

export default async function MensalidadesAtletaPage({
  searchParams,
}: {
  searchParams: Promise<{ atleta?: string; debito?: string }>;
}) {
  const { acesso, pode } = await exigirAtleta("financeiro", (await searchParams).atleta);
  const busca = await searchParams;
  let { atleta } = acesso;
  const hoje = hojeEmBrasilia();
  const titulo = <h1 className="mb-5 break-words font-heading text-2xl font-bold">{atleta.nome}</h1>;

  if (!pode) {
    return (
      <>
        {titulo}
        <div className={cartao}>
          <EstadoVazio icone="mensalidades" titulo="Mensalidades não aparecem neste acesso">
            {pagadorConhecido(dadosPagador(atleta), hoje)
              ? "Quem vê e paga é o responsável, entrando com o e-mail dele."
              : "Falta completar o seu cadastro, como a data de nascimento. Fale com a equipe."}
          </EstadoVazio>
        </div>
      </>
    );
  }

  // Volta do Asaas depois de cadastrar o cartão: confere na hora se a assinatura já existe.
  const voltouDoAsaas = busca.debito === "ok";
  if (voltouDoAsaas && estadoDoDebito(atleta) === "esperando") {
    try {
      if (await sincronizarDebito(atleta.id)) atleta = await prisma.atleta.findUniqueOrThrow({ where: { id: atleta.id } });
    } catch (e) {
      console.error("Erro ao conferir o débito automático na volta do Asaas:", e instanceof Error ? e.message : e);
    }
  }

  const [mensalidades, acordo, config] = await Promise.all([
    prisma.mensalidade.findMany({ where: { atletaId: atleta.id }, orderBy: { competencia: "desc" }, take: 36 }),
    prisma.acordo.findFirst({
      where: { atletaId: atleta.id, status: "ativo" },
      include: { parcelas: { orderBy: { numero: "asc" } } },
      orderBy: { criadoEm: "desc" },
    }),
    getConfiguracaoMensalidade(),
  ]);
  const online = modoAsaas() !== "desligado";
  const debito = estadoDoDebito(atleta);
  const mostrarDebito = (online && config.debitoAutomatico) || debito !== "desligado";
  const primeiroMes = mostrarDebito ? mesEAno(await primeiroMesDoDebito(atleta, hoje, config.diaVencimento)) : "";
  const abertas = [
    ...mensalidades
      .filter((m) => m.status === "aberta")
      .reverse()
      .map((m) => ({ tipo: "mensalidade" as const, id: m.id, nome: maiuscula(mesEAno(m.competencia)), valorCents: m.valorCents, vencimento: paraDia(m.vencimento) })),
    ...(acordo?.parcelas ?? [])
      .filter((p) => p.status === "aberta")
      .map((p) => ({ tipo: "parcela" as const, id: p.id, nome: `Acordo, parcela ${p.numero} de ${acordo!.parcelas.length}`, valorCents: p.valorCents, vencimento: paraDia(p.vencimento) })),
  ].sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const atrasadoCents = abertas.filter((a) => a.vencimento < hoje).reduce((t, a) => t + a.valorCents, 0);
  const historico = mensalidades.filter((m) => m.status !== "aberta");

  return (
    <>
      {titulo}
      <p
        className={`mb-6 rounded-2xl border px-5 py-4 text-[15px] ${
          atrasadoCents ? "border-[#f0bdb7] bg-[#fdf0ee] text-[#7d160f]" : "border-[#bfe0cc] bg-[#eef8f1] text-[#00592a]"
        }`}
      >
        <strong className="block text-lg">{atrasadoCents ? `${formatCents(atrasadoCents)} em atraso` : "Tudo em dia"}</strong>
        {atrasadoCents ? "Pague abaixo ou fale com a equipe para combinar." : "Nenhuma mensalidade atrasada."}
      </p>

      {abertas.length > 0 && (
        <section aria-labelledby="abertas" className={`mb-6 ${cartao}`}>
          <h2 id="abertas" className={`px-5 pt-5 ${tituloSecao}`}>
            Para pagar
          </h2>
          {!online && <p className="px-5 pt-1 text-sm text-painel-suave">O pagamento pelo site chega em breve. Por enquanto, combine com a equipe.</p>}
          <ul className="mt-3 divide-y divide-painel-linha">
            {abertas.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-semibold">{a.nome}</p>
                  <p className={`text-sm ${a.vencimento < hoje ? "font-medium text-[#9b1c14]" : "text-painel-suave"}`}>
                    {formatCents(a.valorCents)}, {fraseVencimento(a.vencimento, hoje)}
                  </p>
                </div>
                {debito === "ligado" && a.tipo === "mensalidade" && a.vencimento >= hoje ? (
                  <p className="text-sm font-medium text-forest-700">No cartão</p>
                ) : (
                  online && <BotaoPagar tipo={a.tipo} id={a.id} nome={a.nome} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {voltouDoAsaas && debito === "ligado" && (
        <p role="status" className="mb-6 rounded-2xl border border-[#bfe0cc] bg-[#eef8f1] px-5 py-4 text-[15px] font-medium text-[#00592a]">
          Pronto! O débito automático está ligado.
        </p>
      )}
      {mostrarDebito && (
        <DebitoAutomatico
          atletaId={atleta.id}
          estado={debito}
          cartaoDebito={atleta.cartaoDebito}
          dia={config.diaVencimento}
          primeiroMes={primeiroMes}
          temAtraso={atrasadoCents > 0}
        />
      )}

      <section aria-labelledby="historico" className={cartao}>
        <h2 id="historico" className={`px-5 pt-5 ${tituloSecao}`}>
          Histórico
        </h2>
        {historico.length === 0 ? (
          <p className="px-5 pb-5 pt-2 text-[15px] text-painel-suave">Os pagamentos aparecem aqui.</p>
        ) : (
          <ul className="mt-3 divide-y divide-painel-linha">
            {historico.map((m) => {
              const situacao = situacaoDa({ status: m.status, vencimento: paraDia(m.vencimento) }, hoje);
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="font-medium">{maiuscula(mesEAno(m.competencia))}</p>
                    <p className="text-sm text-painel-suave">
                      {formatCents(m.valorCents)}
                      {m.pagoEm && `, ${rotuloForma(m.formaPagamento) ?? "pago"} em ${diaCompleto(paraDia(m.pagoEm))}`}
                    </p>
                  </div>
                  <Selo tom={situacao === "paga" ? "sucesso" : situacao === "acordo" ? "info" : "neutro"}>
                    {situacao === "paga" ? "Pago" : situacao === "acordo" ? "Em acordo" : "Isento"}
                  </Selo>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
