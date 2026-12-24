"use client";

import { CampoJogada } from "@/components/playbook/CampoJogada";
import { baixarArquivo, nomeDoArquivo } from "@/lib/playbookImagem";
import type { Folha, Medir } from "@/lib/playbookFolhas";
import { montarPdf, type ImagemPdf, type ItemPdf } from "@/lib/playbookPdf";

// A folha na tela e a mesma folha em PDF, para o playbook e para a call sheet.

type Tamanho = { largura: number; altura: number };

const FONTE = "Helvetica, Arial, sans-serif";
/** Pontos por polegada das imagens: nítido no papel e ainda leve no WhatsApp. */
const NITIDEZ = 300;

export function criarMedidor(): Medir {
  const ctx = document.createElement("canvas").getContext("2d")!;
  return (texto, tamanho, negrito) => {
    // Mede grande e reduz: em letra miúda o navegador arredonda.
    ctx.font = `${negrito ? "bold " : ""}100px ${FONTE}`;
    return (ctx.measureText(texto).width * tamanho) / 100;
  };
}

async function campoEmJpeg(svg: SVGSVGElement, larguraPt: number, alturaPt: number): Promise<ImagemPdf> {
  const copia = svg.cloneNode(true) as SVGSVGElement;
  const largura = Math.max(1, Math.round((larguraPt / 72) * NITIDEZ));
  const altura = Math.max(1, Math.round((alturaPt / 72) * NITIDEZ));
  copia.removeAttribute("x");
  copia.removeAttribute("y");
  copia.setAttribute("width", String(largura));
  copia.setAttribute("height", String(altura));
  const imagem = new Image();
  imagem.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`;
  await imagem.decode();
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sem canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  ctx.drawImage(imagem, 0, 0, largura, altura);
  const blob = await new Promise<Blob>((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Falha na imagem"))), "image/jpeg", 0.92)
  );
  return { bytes: new Uint8Array(await blob.arrayBuffer()), largura, altura };
}

export type Campos = Map<string, SVGSVGElement>;

export function FolhaSvg({ folha, tamanho: { largura, altura }, numero, campos }: { folha: Folha; tamanho: Tamanho; numero: number; campos: Campos }) {
  return (
    <svg
      viewBox={`0 0 ${largura} ${altura}`}
      role="img"
      aria-label={`Folha ${numero}`}
      className="block w-full rounded border border-painel-controle bg-white shadow-sm"
    >
      {folha.map((e, i) =>
        e.tipo === "texto" ? (
          <text key={i} x={e.x} y={e.y} fontSize={e.tamanho} fontWeight={e.negrito ? 700 : 400} fill={e.cor} fontFamily={FONTE}>
            {e.texto}
          </text>
        ) : e.tipo === "caixa" ? (
          <rect key={i} x={e.x} y={e.y} width={e.largura} height={e.altura} fill={e.fundo ?? "none"} stroke={e.borda} strokeWidth={0.6} />
        ) : (
          <CampoJogada
            key={i}
            ref={(el) => {
              if (el) campos.set(`${numero}-${i}`, el);
              else campos.delete(`${numero}-${i}`);
            }}
            modalidade={e.jogada.modalidade}
            desenho={e.jogada.desenho}
            recorte={e.recorte}
            reforco={e.reforco}
            titulo={e.jogada.nome}
            x={e.x}
            y={e.y}
            width={e.largura}
            height={e.altura}
          />
        )
      )}
    </svg>
  );
}

/** Só dá para saber no navegador. */
export const podeCompartilharPdf = () =>
  Boolean(navigator.canShare?.({ files: [new File([new Blob([""])], "teste.pdf", { type: "application/pdf" })] }));

/** Gera o arquivo a partir das folhas que estão na tela. Diz se baixou ou se foi compartilhado. */
export async function entregarPdf(folhas: Folha[], campos: Campos, tamanho: Tamanho, titulo: string, modo: "baixar" | "compartilhar"): Promise<"baixou" | "compartilhou"> {
  const paginas: ItemPdf[][] = [];
  for (const [n, folha] of folhas.entries()) {
    const itens: ItemPdf[] = [];
    for (const [i, e] of folha.entries()) {
      if (e.tipo !== "campo") {
        itens.push(e);
        continue;
      }
      const svg = campos.get(`${n + 1}-${i}`);
      if (!svg) throw new Error("Desenho fora da tela");
      itens.push({ tipo: "imagem", x: e.x, y: e.y, largura: e.largura, altura: e.altura, imagem: await campoEmJpeg(svg, e.largura, e.altura) });
    }
    paginas.push(itens);
  }
  const blob = new Blob([montarPdf(paginas, tamanho, titulo)], { type: "application/pdf" });
  const nome = nomeDoArquivo(titulo).replace(/\.png$/, ".pdf");
  if (modo === "compartilhar") {
    try {
      await navigator.share({ files: [new File([blob], nome, { type: "application/pdf" })], title: titulo });
      return "compartilhou";
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === "AbortError") return "compartilhou";
    }
  }
  baixarArquivo(blob, nome);
  return "baixou";
}
