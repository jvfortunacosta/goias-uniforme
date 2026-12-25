import { test } from "node:test";
import assert from "node:assert/strict";
import { blocosPorSituacao, corDoTextoSobre, CORES_BLOCO, montarCallSheet, numerarJogadas, OPCOES_PADRAO, unidadesComSituacao, type BlocoResolvido } from "@/lib/callSheet";
import { desenhoInicial } from "@/lib/playbookFormacoes";
import { tamanhoDaFolha, type JogadaDaFolha } from "@/lib/playbookFolhas";

const medir = (t: string, tamanho: number, negrito: boolean) => t.length * tamanho * (negrito ? 0.56 : 0.5);
const jogada = (i: number): JogadaDaFolha => ({
  id: `j${i}`, nome: i % 7 ? `Play ${i}` : `Jogada com nome bem comprido ${i}`, modalidade: "flag", unidade: "ataque", formacao: "Trips", situacoes: i % 2 ? ["Red zone"] : ["1ª descida", "Red zone"], descricao: "", desenho: desenhoInicial("flag", "ataque"),
});
/** Mesma divisão do exemplo do treinador: 12, 15, 12 e 8. */
const blocos = (tamanhos: number[]): BlocoResolvido[] => {
  let n = 0;
  return tamanhos.map((t, i) => ({ nome: `Bloco ${i}`, cor: CORES_BLOCO[i % CORES_BLOCO.length].cor, jogadas: Array.from({ length: t }, () => jogada(n++)) }));
};

test("call sheet: tudo dentro do papel, nada por cima e nenhuma jogada perdida", () => {
  for (const formato of ["hibrido", "texto", "desenho"] as const)
    for (const papel of ["a4", "a3"] as const)
      for (const orientacao of ["retrato", "paisagem"] as const)
        for (const folhas of ["1", "2", "auto"] as const)
          for (const t of [[1], [12, 15, 12, 8], [0, 3, 30]]) {
            const nome = [formato, papel, orientacao, folhas, t].join(" ");
            const r = montarCallSheet("Final", blocos(t), { formato, papel, orientacao, folhas, numerar: true }, medir);
            assert.ok(r.coube && r.folhas.length > 0, nome);
            if (folhas !== "auto") assert.ok(r.folhas.length <= Number(folhas), nome);
            const total = t.reduce((a, b) => a + b, 0);
            const { largura, altura } = tamanhoDaFolha(orientacao, papel);
            const linhas = r.folhas.map((f) => f.filter((e) => e.tipo === "caixa" && e.borda));
            assert.equal(linhas.flat().length, total, nome);
            if (formato !== "texto") assert.equal(r.folhas.flat().filter((e) => e.tipo === "campo").length, total, nome);
            for (const e of r.folhas.flat()) {
              const [w, h] = e.tipo === "texto" ? [medir(e.texto, e.tamanho, e.negrito), 0] : [e.largura, e.altura];
              assert.ok(e.x >= 0 && e.y >= 0 && e.x + w <= largura + 0.5 && e.y + h <= altura + 0.5, `${nome}: ${JSON.stringify({ ...e, jogada: 0 })}`);
            }
            for (const pagina of r.folhas) {
              const caixas = pagina.flatMap((e) => (e.tipo === "caixa" && (e.borda || e.largura > 20 && e.fundo !== "#edf0ed") ? [e] : []));
              caixas.forEach((a, i) => caixas.slice(i + 1).forEach((b) => assert.ok(a.x + a.largura <= b.x + 0.1 || b.x + b.largura <= a.x + 0.1 || a.y + a.altura <= b.y + 0.1 || b.y + b.altura <= a.y + 0.1, `${nome}: por cima`)));
            }
          }
});

test("as 47 jogadas do exemplo cabem em frente e verso A4, legíveis", () => {
  for (const formato of ["hibrido", "texto", "desenho"] as const) {
    const r = montarCallSheet("Final", blocos([12, 15, 12, 8]), { ...OPCOES_PADRAO, formato }, medir);
    assert.ok(r.folhas.length <= 2 && !r.apertada, formato);
    if (formato === "texto") assert.equal(r.folhas.length, 1, "texto cabe numa página só");
  }
});

test("a mesma jogada tem um número só, em qualquer bloco", () => {
  assert.deepEqual([...numerarJogadas([{ jogadas: ["a", "b"] }, { jogadas: ["b", "c", "a"] }])], [["a", 1], ["b", 2], ["c", 3]]);
});

test("montar pelas situações repete a jogada em cada uma", () => {
  let n = 0;
  const b = blocosPorSituacao([jogada(1), jogada(2)], () => String(n++));
  assert.deepEqual(b.map((x) => [x.nome, x.jogadas]), [["1ª descida", ["j2"]], ["Red zone", ["j1", "j2"]]]);
});

test("ataque e defesa montam folhas separadas", () => {
  const j = (unidade: string, pronta = true, situacoes = ["Red zone"]) => ({ unidade, pronta, situacoes });
  assert.deepEqual(unidadesComSituacao([j("defesa"), j("ataque"), j("especiais", false)]), ["ataque", "defesa"]);
  assert.deepEqual(unidadesComSituacao([j("ataque", true, [])]), []);
});

test("título do bloco sempre com contraste", () => {
  assert.equal(corDoTextoSobre("#e0a100"), "#14201a");
  for (const cor of ["#14201a", "#d92d20", "#7e22ce", "#1d4ed8", "#15803d"]) assert.equal(corDoTextoSobre(cor), "#ffffff");
});

test("jogadas demais: avisa que não coube e usa mais páginas", () => {
  const r = montarCallSheet("Final", blocos([100, 100, 100, 100, 100]), { ...OPCOES_PADRAO, folhas: "1" }, medir);
  assert.ok(!r.coube && r.folhas.length > 1);
});
