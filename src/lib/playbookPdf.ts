// Escreve um PDF simples: textos em Helvetica (dá para buscar e copiar),
// caixas e imagens JPEG. Feito aqui para não carregar uma biblioteca inteira.

export type ImagemPdf = { bytes: Uint8Array; largura: number; altura: number };

export type ItemPdf =
  | { tipo: "texto"; x: number; y: number; tamanho: number; negrito: boolean; cor: string; texto: string }
  | { tipo: "caixa"; x: number; y: number; largura: number; altura: number; borda?: string; fundo?: string }
  | { tipo: "imagem"; x: number; y: number; largura: number; altura: number; imagem: ImagemPdf };

// Letras fora do Latin-1 que o WinAnsi guarda em outro lugar.
const WIN_ANSI: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99,
};

function textoPdf(texto: string): string {
  let hex = "";
  for (const letra of texto.normalize("NFC")) {
    const c = letra.codePointAt(0)!;
    const n = WIN_ANSI[letra] ?? ((c >= 32 && c < 127) || (c >= 160 && c <= 255) ? c : 63);
    hex += n.toString(16).padStart(2, "0");
  }
  return `<${hex}>`;
}

function corPdf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => (v / 255).toFixed(3)).join(" ");
}

const f = (n: number) => n.toFixed(2);

export function montarPdf(paginas: ItemPdf[][], tamanho: { largura: number; altura: number }, titulo: string): Uint8Array<ArrayBuffer> {
  const codificador = new TextEncoder();
  const partes: Uint8Array[] = [];
  const inicios: number[] = [];
  let posicao = 0;
  const escrever = (dado: string | Uint8Array) => {
    const bytes = typeof dado === "string" ? codificador.encode(dado) : dado;
    partes.push(bytes);
    posicao += bytes.length;
  };
  const objeto = (numero: number, corpo: () => void) => {
    inicios[numero] = posicao;
    escrever(`${numero} 0 obj\n`);
    corpo();
    escrever("\nendobj\n");
  };

  // 1 catálogo, 2 páginas, 3 e 4 letras, 5 informações; depois imagens e páginas.
  let proximo = 6;
  const imagens = new Map<ImagemPdf, number>();
  for (const item of paginas.flat()) if (item.tipo === "imagem" && !imagens.has(item.imagem)) imagens.set(item.imagem, proximo++);
  const numeros = paginas.map(() => ({ pagina: proximo++, conteudo: proximo++ }));

  escrever("%PDF-1.4\n");
  escrever(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  objeto(1, () => escrever("<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) >>"));
  objeto(2, () =>
    escrever(`<< /Type /Pages /Count ${paginas.length} /Kids [${numeros.map((n) => `${n.pagina} 0 R`).join(" ")}] >>`)
  );
  objeto(3, () => escrever("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"));
  objeto(4, () => escrever("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"));
  objeto(5, () => escrever(`<< /Title ${textoPdf(titulo)} >>`));
  for (const [imagem, numero] of imagens) {
    objeto(numero, () => {
      escrever(
        `<< /Type /XObject /Subtype /Image /Width ${imagem.largura} /Height ${imagem.altura} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imagem.bytes.length} >>\nstream\n`
      );
      escrever(imagem.bytes);
      escrever("\nendstream");
    });
  }
  paginas.forEach((itens, i) => {
    const usadas = new Set<number>();
    let c = "";
    for (const item of itens) {
      if (item.tipo === "texto") {
        c += `BT /${item.negrito ? "F2" : "F1"} ${f(item.tamanho)} Tf ${corPdf(item.cor)} rg ${f(item.x)} ${f(tamanho.altura - item.y)} Td ${textoPdf(item.texto)} Tj ET\n`;
      } else if (item.tipo === "caixa") {
        const area = `${f(item.x)} ${f(tamanho.altura - item.y - item.altura)} ${f(item.largura)} ${f(item.altura)} re`;
        if (item.fundo) c += `${corPdf(item.fundo)} rg ${area} f\n`;
        if (item.borda) c += `${corPdf(item.borda)} RG 0.6 w ${area} S\n`;
      } else {
        const n = imagens.get(item.imagem)!;
        usadas.add(n);
        c += `q ${f(item.largura)} 0 0 ${f(item.altura)} ${f(item.x)} ${f(tamanho.altura - item.y - item.altura)} cm /I${n} Do Q\n`;
      }
    }
    objeto(numeros[i].pagina, () =>
      escrever(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(tamanho.largura)} ${f(tamanho.altura)}] /Contents ${numeros[i].conteudo} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${[...usadas].map((n) => `/I${n} ${n} 0 R`).join(" ")} >> >> >>`
      )
    );
    objeto(numeros[i].conteudo, () => escrever(`<< /Length ${codificador.encode(c).length} >>\nstream\n${c}endstream`));
  });
  const xref = posicao;
  escrever(`xref\n0 ${proximo}\n0000000000 65535 f \n`);
  for (let n = 1; n < proximo; n++) escrever(`${String(inicios[n]).padStart(10, "0")} 00000 n \n`);
  escrever(`trailer\n<< /Size ${proximo} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const saida = new Uint8Array(posicao);
  let p = 0;
  for (const parte of partes) {
    saida.set(parte, p);
    p += parte.length;
  }
  return saida;
}
