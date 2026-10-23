// Célula de CSV (separador ;) segura pra abrir no Excel e no Google Planilhas.
// Valores que começam com = + - @ (ou tab/retorno) seriam lidos como fórmula;
// um apóstrofo na frente faz a planilha tratar como texto (CSV injection).
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

export function celulaCsv(valor: unknown): string {
  let texto = valor === null || valor === undefined ? "" : String(valor);
  if (INICIO_DE_FORMULA.test(texto)) texto = `'${texto}`;
  if (/[";,\n\r]/.test(texto) || /^\s|\s$/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}
