import type { InscricaoSeletiva } from "@prisma/client";
import { edicaoDaInscricao } from "./seletivaEvento";

// O antifraude do Mercado Pago recusa como cc_rejected_high_risk pagamentos de
// cartão que chegam só com e-mail e CPF. Mandar nome, telefone e o item
// comprado aumenta muito a chance de aprovação.
export function dadosPagadorSeletiva(inscricao: InscricaoSeletiva) {
  const [primeiroNome, ...resto] = inscricao.nomeCompleto.trim().split(/\s+/);
  const sobrenome = resto.join(" ") || primeiroNome;

  const digitos = inscricao.telefone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const telefone =
    digitos.length >= 10
      ? { area_code: digitos.slice(0, 2), number: digitos.slice(2) }
      : undefined;

  return { primeiroNome, sobrenome, telefone };
}

export function itemSeletiva(inscricao: InscricaoSeletiva) {
  const edicao = edicaoDaInscricao(inscricao);
  return {
    id: `seletiva-${edicao.id}`,
    title: `Inscrição ${edicao.titulo}`,
    description: `Inscrição + camiseta da ${edicao.titulo}, ${edicao.data}`,
    category_id: "tickets",
    quantity: 1,
    unit_price: inscricao.valorCents / 100,
  };
}
