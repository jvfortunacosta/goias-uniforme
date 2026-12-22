// Transforma o desenho da prancheta numa imagem PNG para mandar no grupo.
// Só roda no navegador.

const LADO_MAIOR = 1600;
const CABECALHO = 132;

function encurtar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string {
  if (ctx.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(`${t}...`).width > largura) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/** PNG com o nome da jogada em cima e o campo embaixo. */
export async function gerarImagem(svg: SVGSVGElement, titulo: string, subtitulo: string): Promise<Blob> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.querySelectorAll("[data-ui]").forEach((el) => el.remove());
  const [, , vbLargura, vbAltura] = (copia.getAttribute("viewBox") ?? "0 0 1 1").split(/\s+/).map(Number);
  const escala = LADO_MAIOR / Math.max(vbLargura, vbAltura);
  const largura = Math.round(vbLargura * escala);
  const altura = Math.round(vbAltura * escala);
  copia.setAttribute("width", String(largura));
  copia.setAttribute("height", String(altura));
  copia.removeAttribute("class");
  copia.removeAttribute("style");

  const texto = new XMLSerializer().serializeToString(copia);
  const imagem = new Image();
  imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(texto)}`;
  await imagem.decode();

  const canvas = document.createElement("canvas");
  const larguraFinal = Math.max(largura, 900);
  canvas.width = larguraFinal;
  canvas.height = altura + CABECALHO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sem canvas");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#004c1b";
  ctx.fillRect(0, 0, canvas.width, 10);

  const margem = 40;
  ctx.textBaseline = "alphabetic";
  ctx.font = "bold 30px Arial, Helvetica, sans-serif";
  const marca = "GOIÁS F.A.";
  const larguraMarca = ctx.measureText(marca).width;
  ctx.fillText(marca, canvas.width - margem - larguraMarca, 64);

  const espaco = canvas.width - margem * 3 - larguraMarca;
  ctx.fillStyle = "#14201a";
  ctx.font = "bold 46px Arial, Helvetica, sans-serif";
  ctx.fillText(encurtar(ctx, titulo, espaco), margem, 68);
  ctx.fillStyle = "#56625b";
  ctx.font = "28px Arial, Helvetica, sans-serif";
  ctx.fillText(encurtar(ctx, subtitulo, espaco), margem, 108);

  ctx.drawImage(imagem, Math.round((larguraFinal - largura) / 2), CABECALHO, largura, altura);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar a imagem"))), "image/png")
  );
}

export function nomeDoArquivo(nome: string): string {
  const base = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "jogada"}.png`;
}

export function baixarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Se este aparelho abre a janela de compartilhar com arquivo (celular, tablet). */
export function podeCompartilharArquivo(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  const teste = new File([new Blob([""], { type: "image/png" })], "teste.png", { type: "image/png" });
  return navigator.canShare({ files: [teste] });
}
