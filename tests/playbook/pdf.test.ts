import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMPOS, alturaDoCampo, type Modalidade } from "@/lib/playbook";
import { FORMACOES, desenhoInicial } from "@/lib/playbookFormacoes";
import { montarFolhas, POR_FOLHA, recorteDaJogada, reforcoDaJogada, tamanhoDaFolha, type JogadaDaFolha, type OpcoesFolha } from "@/lib/playbookFolhas";
import { montarPdf } from "@/lib/playbookPdf";

const medir = (t: string, tamanho: number, negrito: boolean) => t.length * tamanho * (negrito ? 0.56 : 0.5);
const opcoes: OpcoesFolha = {
  titulo: "Playbook", porFolha: 15, orientacao: "retrato", numerar: true,
  mostrarFormacao: true, mostrarSituacoes: true, mostrarDetalhes: true, aproximar: true,
};
const jogadas = (n: number, modalidade: Modalidade): JogadaDaFolha[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `j${i}`, nome: `Jogada com um nome bem comprido número ${i}`, modalidade, unidade: "ataque", formacao: "Trips",
    situacoes: ["3ª descida longa", "red zone"], descricao: "Explicação. ".repeat(200), desenho: desenhoInicial(modalidade, "ataque"),
  }));

test("folhas: nada sai do papel nem fica por cima, em todos os formatos", () => {
  for (const modalidade of ["fullpad", "flag"] as const)
    for (const orientacao of ["retrato", "paisagem"] as const)
      for (const porFolha of POR_FOLHA) {
        const nome = `${modalidade} ${orientacao} ${porFolha}`;
        const folhas = montarFolhas(jogadas(porFolha + 1, modalidade), { ...opcoes, porFolha, orientacao, rodape: "Cópia de Atleta" }, medir);
        const papel = tamanhoDaFolha(orientacao);
        assert.equal(folhas.length, 2, nome);
        const campos = folhas[0].filter((e) => e.tipo === "campo");
        assert.equal(campos.length, porFolha, nome);
        assert.ok(folhas.every((f) => f.some((e) => e.tipo === "texto" && e.texto === "Cópia de Atleta" && campos.every((c) => c.y + c.altura < e.y - e.tamanho))), `${nome}: rodapé`);
        for (const e of folhas.flat()) {
          const [w, h] = e.tipo === "texto" ? [medir(e.texto, e.tamanho, e.negrito), 0] : [e.largura, e.altura];
          assert.ok(e.x >= 0 && e.y >= 0 && e.x + w <= papel.largura + 0.5 && e.y + h <= papel.altura + 0.5, `${nome}: ${JSON.stringify([e.x, e.y, w, h])}`);
        }
        campos.forEach((a, i) => campos.slice(i + 1).forEach((b) => {
          const separados = a.x + a.largura <= b.x || b.x + b.largura <= a.x || a.y + a.altura <= b.y || b.y + b.altura <= a.y;
          assert.ok(separados, `${nome}: desenhos por cima`);
        }));
      }
});

test("aproximar nunca corta jogador nem sai do campo, e as peças não se encostam", () => {
  for (const modalidade of ["fullpad", "flag"] as const)
    for (const f of FORMACOES[modalidade]) {
      const d = desenhoInicial(modalidade, f.lado);
      const campo = CAMPOS[modalidade];
      const r = recorteDaJogada(modalidade, d, 1.78, true);
      assert.ok(r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.largura <= campo.largura + 1e-9 && r.y + r.altura <= alturaDoCampo(campo) + 1e-9);
      for (const j of d.jogadores) {
        const y = campo.frente - j.y;
        assert.ok(j.x >= r.x && j.x <= r.x + r.largura && y >= r.y && y <= r.y + r.altura, `${f.nome}: ${j.rotulo}`);
      }
      const k = reforcoDaJogada(d, 3);
      assert.ok(k >= 1 && k <= 1.7);
    }
});

test("pdf: os endereços internos batem e os acentos ficam certos", () => {
  const bytes = montarPdf(
    [[
      { tipo: "texto", x: 10, y: 20, tamanho: 12, negrito: true, cor: "#000000", texto: "3ª descida: ação" },
      { tipo: "imagem", x: 0, y: 0, largura: 10, altura: 10, imagem: { bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), largura: 1, altura: 1 } },
    ], []],
    { largura: 595, altura: 842 },
    "Título"
  );
  const texto = Buffer.from(bytes).toString("latin1");
  assert.ok(texto.startsWith("%PDF-1.4") && texto.endsWith("%%EOF\n"));
  assert.ok(texto.includes(Buffer.from("3ª descida: ação", "latin1").toString("hex")));
  const inicio = Number(/startxref\n(\d+)/.exec(texto)![1]);
  assert.ok(texto.slice(inicio).startsWith("xref"));
  [...texto.slice(inicio).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(texto.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
});
