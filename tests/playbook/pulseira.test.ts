import { test } from "node:test";
import assert from "node:assert/strict";
import { CORES_BLOCO, montarCallSheet, OPCOES_PADRAO, type BlocoResolvido } from "@/lib/callSheet";
import { desenhoInicial } from "@/lib/playbookFormacoes";
import { tamanhoDaFolha, type JogadaDaFolha } from "@/lib/playbookFolhas";
import { CM, lerPulseira, montarPulseira, PULSEIRA_PADRAO } from "@/lib/pulseira";

const medir = (t: string, tamanho: number, negrito: boolean) => t.length * tamanho * (negrito ? 0.56 : 0.5);
const jogada = (i: number): JogadaDaFolha => ({ id: `j${i}`, nome: `Play ${i}`, modalidade: "flag", unidade: "ataque", formacao: "", situacoes: [], descricao: "", desenho: desenhoInicial("flag", "ataque") });
const blocos = (tamanhos: number[]): BlocoResolvido[] => {
  let n = 0;
  return tamanhos.map((t, i) => ({ nome: `Bloco ${i}`, cor: CORES_BLOCO[i].cor, jogadas: Array.from({ length: t }, () => jogada(n++)) }));
};

test("pulseira: nada sai do papel e cada cópia leva todas as jogadas", () => {
  for (const formato of ["texto", "hibrido", "desenho"] as const)
    for (const telas of [1, 3] as const)
      for (const copias of [1, 7])
        for (const [largura, altura] of [[10, 7.5], [12.5, 6.5], [7, 5.5]])
          for (const t of [[1], [5, 4]]) {
            const nome = [formato, telas, copias, largura, altura, t].join(" ");
            const r = montarPulseira(blocos(t), { largura, altura, telas, formato, copias }, medir);
            assert.ok(r.coube && r.folhas.length > 0, nome);
            const papel = tamanhoDaFolha(r.orientacao);
            const total = t.reduce((a, b) => a + b, 0) * copias;
            const tudo = r.folhas.flat();
            assert.equal(tudo.filter((e) => e.tipo === "caixa" && e.borda === "#c3ccc5").length, total, nome);
            for (const e of tudo) {
              const [w, h] = e.tipo === "texto" ? [medir(e.texto, e.tamanho, e.negrito), 0] : [e.largura, e.altura];
              assert.ok(e.x >= 0 && e.y >= 0 && e.x + w <= papel.largura + 0.5 && e.y + h <= papel.altura + 0.5, nome);
            }
            for (const f of r.folhas) {
              const pecas = f.flatMap((e) => (e.tipo === "caixa" && e.borda === "#7b867f" ? [e] : []));
              pecas.forEach((a) => assert.ok(Math.abs(a.largura - largura * CM) < 0.01 && [1, 2].some((k) => Math.abs(a.altura - k * altura * CM) < 0.01), `${nome}: medida exata`));
              pecas.forEach((a, i) => pecas.slice(i + 1).forEach((b) => assert.ok(a.x + a.largura <= b.x + 0.1 || b.x + b.largura <= a.x + 0.1 || a.y + a.altura <= b.y + 0.1 || b.y + b.altura <= a.y + 0.1, `${nome}: por cima`)));
            }
          }
});

test("três telas: a tira tem a tela 1 embaixo da dobra e os números seguem a call sheet", () => {
  const b = blocos([12, 15, 12, 8]);
  const r = montarPulseira(b, PULSEIRA_PADRAO, medir);
  assert.ok(r.coube && !r.apertada && r.folhas.length === 1);
  const numeros = (els: (typeof r.folhas)[number]) => els.flatMap((e) => (e.tipo === "texto" && /^\d+$/.test(e.texto) ? [{ n: Number(e.texto), y: e.y }] : []));
  const todos = numeros(r.folhas[0]);
  assert.equal(new Set(todos.map((x) => x.n)).size, 47);
  const tira = r.folhas[0].find((e) => e.tipo === "caixa" && e.borda === "#7b867f" && e.altura > PULSEIRA_PADRAO.altura * CM * 1.5)!;
  const dobra = tira.y + PULSEIRA_PADRAO.altura * CM;
  const um = todos.find((x) => x.n === 1)!;
  assert.ok(um.y > dobra && um.y < dobra + PULSEIRA_PADRAO.altura * CM, "a jogada 1 está na tela de fora");
  const folha = montarCallSheet("x", b, { ...OPCOES_PADRAO, formato: "texto" }, medir).folhas.flat();
  assert.equal(new Set(numeros(folha).map((x) => x.n)).size, 47);
});

test("jogada demais não some: avisa que não cabe", () => {
  assert.equal(montarPulseira(blocos([100, 100]), { ...PULSEIRA_PADRAO, telas: 1, formato: "desenho" }, medir).coube, false);
});

test("medida guardada estragada volta para o padrão ou para o limite", () => {
  assert.deepEqual(lerPulseira(null), PULSEIRA_PADRAO);
  assert.deepEqual(lerPulseira({ largura: 900, altura: "x", telas: 9, formato: "z", copias: 2.4 }), { ...PULSEIRA_PADRAO, largura: 20, copias: 2 });
});

test("um nome comprido não encolhe a letra das outras", () => {
  const b = blocos([12, 6]);
  const letra = (x: BlocoResolvido[]) => Math.max(...montarPulseira(x, PULSEIRA_PADRAO, medir).folhas.flat().flatMap((e) => (e.tipo === "texto" && e.texto.startsWith("Play") ? [e.tamanho] : [])));
  const antes = letra(b);
  b[0].jogadas[3] = { ...b[0].jogadas[3], nome: "Uma jogada com nome bem comprido mesmo" };
  assert.ok(Math.abs(letra(b) - antes) < 0.01);
});
