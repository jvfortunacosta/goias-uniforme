import { test } from "node:test";
import assert from "node:assert/strict";
import { ARVORES, corrigir, duracaoDaRota, maisErradas, modalidadeDaAula, PERGUNTAS, quizSchema, rotaNoTempo, sortearQuiz } from "@/lib/rotas";

for (const m of ["fullpad", "flag"] as const) {
  test(`árvore ${m}: dez rotas, de 0 a 9, sem entregar o nome no caminho`, () => {
    assert.deepEqual(ARVORES[m].map((r) => r.numero), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(new Set(ARVORES[m].map((r) => r.nome)).size, 10);
    for (const r of ARVORES[m]) {
      assert.notEqual(r.parecida, r.numero);
      for (const nome of r.nome.toLowerCase().split(/[^a-z]+/).filter((n) => n.length > 2)) assert.ok(!r.caminho.toLowerCase().includes(nome), `${r.nome}: ${r.caminho}`);
    }
  });
  test(`quiz ${m}: cada rota uma vez, quatro opções diferentes com a certa e a parecida`, () => {
    for (let i = 0; i < 200; i++) {
      const q = sortearQuiz(m);
      assert.equal(new Set(q.map((p) => p.rota)).size, PERGUNTAS);
      for (const p of q) {
        assert.equal(new Set(p.opcoes).size, 4);
        assert.ok(p.opcoes.includes(p.rota) && p.opcoes.includes(ARVORES[m][p.rota].parecida));
      }
    }
  });
  test(`corrida ${m}: sai do recebedor e termina na ponta da rota`, () => {
    for (const r of ARVORES[m]) {
      assert.deepEqual(rotaNoTempo(r, 0).recebedor, [0, 0]);
      const fim = rotaNoTempo(r, duracaoDaRota(r) + 0.001);
      const alvo = r.pontos[r.pontos.length - 1];
      assert.ok(fim.chegou && Math.hypot(fim.recebedor[0] - alvo[0], fim.recebedor[1] - alvo[1]) < 0.01, r.nome);
    }
  });
}

test("o servidor corrige e recusa rodada incompleta ou repetida", () => {
  const todas = Array.from({ length: 10 }, (_, rota) => ({ rota, resposta: rota === 3 ? 4 : rota }));
  assert.deepEqual(corrigir(todas), { acertos: 9, erradas: [3] });
  assert.ok(quizSchema.safeParse({ modalidade: "flag", respostas: todas }).success);
  assert.ok(!quizSchema.safeParse({ modalidade: "flag", respostas: todas.slice(1) }).success);
  assert.ok(!quizSchema.safeParse({ modalidade: "flag", respostas: todas.map((r) => ({ ...r, rota: 1 })) }).success);
  assert.deepEqual(maisErradas([{ erradas: [3, 4] }, { erradas: [3] }]), [{ numero: 3, pessoas: 2 }, { numero: 4, pessoas: 1 }]);
  assert.equal(modalidadeDaAula(undefined, ["flag"]), "flag");
  assert.equal(modalidadeDaAula("fullpad", ["flag"]), "fullpad");
});
