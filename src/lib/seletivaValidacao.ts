// Regras da inscrição da seletiva, usadas no formulário e na API. Valem só
// para inscrições novas: os registros antigos não são revalidados.

export const LIMITES_SELETIVA = {
  alturaMinCm: 100,
  alturaMaxCm: 230,
  pesoMinKg: 25,
  pesoMaxKg: 250,
  idadeMinima: 10,
};

function numeroBr(valor: string | number) {
  if (typeof valor === "number") return valor;
  const limpo = valor.trim().replace(/\s*(cm|kg|m)$/i, "").replace(",", ".");
  return limpo === "" ? NaN : Number(limpo);
}

// Aceita "185", "185 cm", "1,85" e "1.85". Nenhuma altura humana em
// centímetros é menor que 10, então valores abaixo disso são metros.
export function converterAlturaCm(valor: string | number): number | null {
  const n = numeroBr(valor);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n < 10 ? n * 100 : n);
}

export function converterPesoKg(valor: string | number): number | null {
  const n = numeroBr(valor);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 10) / 10;
}

export function digitosTelefone(valor: string) {
  const d = valor.replace(/\D/g, "");
  return d.length > 11 && d.startsWith("55") ? d.slice(2) : d;
}

export function mascararTelefone(valor: string) {
  const d = digitosTelefone(valor).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Data de nascimento no formato AAAA-MM-DD. */
export function erroNascimento(data: string, hoje: Date = new Date()): string | null {
  if (!data) return "Informe sua data de nascimento.";
  const nascimento = new Date(`${data}T00:00:00Z`);
  if (Number.isNaN(nascimento.getTime())) return "Data de nascimento inválida.";
  const hojeUtc = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()));
  if (nascimento > hojeUtc) return "A data de nascimento não pode ser no futuro.";
  let idade = hojeUtc.getUTCFullYear() - nascimento.getUTCFullYear();
  const mes = hojeUtc.getUTCMonth() - nascimento.getUTCMonth();
  if (mes < 0 || (mes === 0 && hojeUtc.getUTCDate() < nascimento.getUTCDate())) idade--;
  if (idade < LIMITES_SELETIVA.idadeMinima) {
    return `Confira o ano: com essa data você teria ${idade} ${idade === 1 ? "ano" : "anos"}.`;
  }
  if (nascimento.getUTCFullYear() < 1930) return "Confira o ano de nascimento.";
  return null;
}

export function erroAltura(valor: string | number): string | null {
  if (valor === "" || valor === undefined) return "Informe sua altura.";
  const cm = converterAlturaCm(valor);
  if (cm === null) return "Use centímetros (ex.: 175) ou metros (ex.: 1,75).";
  if (cm < LIMITES_SELETIVA.alturaMinCm || cm > LIMITES_SELETIVA.alturaMaxCm) {
    return `Confira a altura: ${cm} cm está fora do esperado (entre ${LIMITES_SELETIVA.alturaMinCm} e ${LIMITES_SELETIVA.alturaMaxCm} cm).`;
  }
  return null;
}

export function erroPeso(valor: string | number): string | null {
  if (valor === "" || valor === undefined) return "Informe seu peso.";
  const kg = converterPesoKg(valor);
  if (kg === null) return "Use só números (ex.: 72 ou 72,5).";
  if (kg < LIMITES_SELETIVA.pesoMinKg || kg > LIMITES_SELETIVA.pesoMaxKg) {
    return `Confira o peso: o valor deve ficar entre ${LIMITES_SELETIVA.pesoMinKg} e ${LIMITES_SELETIVA.pesoMaxKg} kg.`;
  }
  return null;
}

export function erroTelefone(valor: string): string | null {
  const d = digitosTelefone(valor);
  if (d.length === 0) return "Informe seu telefone com DDD.";
  if (d.length < 10 || d.length > 11) return "Informe o telefone com DDD, como (62) 99999-9999.";
  return null;
}

export function erroNome(valor: string): string | null {
  const palavras = valor.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return "Informe seu nome completo.";
  if (palavras.length < 2) return "Informe nome e sobrenome.";
  return null;
}

export function erroEmail(valor: string): string | null {
  if (!valor.trim()) return "Informe seu e-mail.";
  if (!/^\S+@\S+\.\S+$/.test(valor.trim())) return "Informe um e-mail válido, como nome@exemplo.com.";
  return null;
}
