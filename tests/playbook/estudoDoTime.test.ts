import assert from "node:assert/strict";
import { test } from "node:test";
import { contarEstudos, haQuanto, semUnidade } from "@/lib/estudoDoTime";

const dia = (n: number) => new Date(`2026-12-${String(n).padStart(2, "0")}T12:00:00Z`);
const atleta = (id: string, unidades: string[], modalidades = ["fullpad"]) => ({ id, nome: `Atleta ${id}`, modalidades, unidades });
const jogada = (id: string, unidade: string, em = dia(1), modalidade = "fullpad") => ({ id, nome: `Jogada ${id}`, modalidade, unidade, atualizadoEm: em });

test("conta só quem recebe a jogada, e estudo antigo não vale", () => {
  const r = contarEstudos(
    [atleta("a", ["ataque"]), atleta("b", ["ataque", "defesa"]), atleta("c", []), atleta("d", ["ataque"], ["flag"])],
    [jogada("1", "ataque"), jogada("2", "defesa", dia(10)), jogada("3", "especiais")],
    [{ atletaId: "a", jogadaId: "1", em: dia(5) }, { atletaId: "b", jogadaId: "2", em: dia(5) }, { atletaId: "d", jogadaId: "1", em: dia(5) }]
  );
  assert.deepEqual([r.total, r.feitos, r.porcento], [3, 1, 33]);
  assert.deepEqual(r.porAtleta.map((p) => [p.atleta.id, p.total, p.faltam.length]), [["b", 2, 2]]);
  assert.equal(r.porJogada.find((p) => p.jogada.id === "3")!.total, 0);
});

test("sem ninguém não divide por zero, e o tempo aparece por extenso", () => {
  assert.deepEqual([contarEstudos([], [jogada("1", "ataque")], []).porcento, semUnidade(atleta("c", [])), semUnidade(atleta("a", ["ataque"]))], [0, true, false]);
  assert.deepEqual([haQuanto(dia(1), dia(1)), haQuanto(dia(1), dia(2)), haQuanto(dia(1), dia(4))], ["agora", "há 1 dia", "há 3 dias"]);
});
