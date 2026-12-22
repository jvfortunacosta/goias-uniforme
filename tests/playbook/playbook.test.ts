import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAMPOS,
  desenhoSchema,
  jogadaSchema,
  LIMITES,
  separarSituacoes,
  type Desenho,
  type Modalidade,
} from "@/lib/playbook";
import { aplicarFormacao, desenhoInicial, FORMACOES, jogadoresDoModelo } from "@/lib/playbookFormacoes";
import { comprimento, simplificar, simplificarAte, zigueZague } from "@/lib/playbookGeometria";

const valida = (desenho: unknown) => desenhoSchema.safeParse(desenho).success;

function jogada(desenho: Desenho) {
  return {
    nome: "Trips Right Mesh",
    modalidade: "fullpad",
    unidade: "ataque",
    formacao: "Shotgun trips",
    situacoes: ["3ª descida"],
    descricao: "",
    pronta: false,
    desenho,
  };
}

test("formações prontas têm o número certo de jogadores e cabem no campo", () => {
  for (const modalidade of ["fullpad", "flag"] as Modalidade[]) {
    const campo = CAMPOS[modalidade];
    for (const f of FORMACOES[modalidade]) {
      assert.equal(f.jogadores.length, campo.jogadoresPorLado, `${modalidade} ${f.nome}`);
      for (const [rotulo, x, y] of f.jogadores) {
        assert.ok(rotulo.length <= LIMITES.rotulo, `${f.nome}: rótulo ${rotulo}`);
        assert.ok(x > 0 && x < campo.largura, `${f.nome}: ${rotulo} fora da largura`);
        assert.ok(y > -campo.atras && y < campo.frente, `${f.nome}: ${rotulo} fora da altura`);
        assert.ok(f.lado === "ataque" ? y < 0 : y > 0, `${f.nome}: ${rotulo} do lado errado da linha`);
      }
      assert.ok(valida({ v: 1, jogadores: jogadoresDoModelo(f), tracos: [] }), f.nome);
    }
  }
});

test("jogada nova de defesa já vem com o ataque adversário", () => {
  const d = desenhoInicial("fullpad", "defesa");
  assert.equal(d.jogadores.filter((j) => j.lado === "ataque").length, 11);
  assert.equal(d.jogadores.filter((j) => j.lado === "defesa").length, 11);
  assert.equal(desenhoInicial("flag", "ataque").jogadores.length, 5);
  assert.ok(new Set(d.jogadores.map((j) => j.id)).size === d.jogadores.length);
});

test("trocar a formação leva junto os traços dos jogadores que saíram", () => {
  const d = desenhoInicial("fullpad", "ataque");
  const qb = d.jogadores.find((j) => j.rotulo === "QB")!;
  const comTraco: Desenho = {
    ...d,
    tracos: [
      { id: "t1", jogadorId: qb.id, tipo: "rota", cor: "verde", curva: false, pontos: [[qb.x, qb.y], [qb.x, 5]] },
      { id: "t2", jogadorId: null, tipo: "zona", cor: "preto", curva: false, pontos: [[5, 5], [8, 9]] },
    ],
  };
  const nova = aplicarFormacao(comTraco, FORMACOES.fullpad.find((f) => f.chave === "i-form")!);
  assert.equal(nova.jogadores.length, 11);
  assert.deepEqual(nova.tracos.map((t) => t.id), ["t2"]);
});

test("desenho fora dos limites é recusado", () => {
  const d = desenhoInicial("fullpad", "defesa");
  assert.ok(valida(d));
  const muitos = Array.from({ length: LIMITES.jogadores + 1 }, (_, i) => ({ ...d.jogadores[0], id: `j${i}` }));
  assert.equal(valida({ ...d, jogadores: muitos }), false, "jogadores demais");
  assert.equal(valida({ ...d, jogadores: [{ ...d.jogadores[0], x: 1e9 }] }), false, "coordenada absurda");
  assert.equal(valida({ ...d, jogadores: [{ ...d.jogadores[0], x: Number.NaN }] }), false, "NaN");
  assert.equal(valida({ ...d, jogadores: [{ ...d.jogadores[0], rotulo: "QBXX" }] }), false, "rótulo longo");
  assert.equal(valida({ ...d, jogadores: [{ ...d.jogadores[0], cor: "url(#x)" }] }), false, "cor fora da lista");
  assert.equal(valida({ ...d, jogadores: [{ ...d.jogadores[0], id: "<script>" }] }), false, "id estranho");
  assert.equal(
    valida({ ...d, jogadores: [d.jogadores[0], { ...d.jogadores[1], id: d.jogadores[0].id }] }),
    false,
    "id repetido"
  );
  const traco = { id: "t1", jogadorId: "naoexiste", tipo: "rota", cor: "azul", curva: false, pontos: [[1, 1], [2, 2]] };
  assert.equal(valida({ ...d, tracos: [traco] }), false, "traço preso a jogador inexistente");
  const pontos = Array.from({ length: LIMITES.pontos + 1 }, (_, i) => [i % 50, 1]);
  assert.equal(valida({ ...d, tracos: [{ ...traco, jogadorId: null, pontos }] }), false, "pontos demais");
  assert.equal(valida({ ...d, tracos: [{ ...traco, jogadorId: null, tipo: "laser" }] }), false, "tipo inventado");
  assert.equal(valida({ ...d, v: 2 }), false, "versão desconhecida");
});

test("a jogada exige nome e modalidade conhecida", () => {
  const d = desenhoInicial("fullpad", "ataque");
  assert.ok(jogadaSchema.safeParse(jogada(d)).success);
  assert.equal(jogadaSchema.safeParse({ ...jogada(d), nome: "   " }).success, false);
  assert.equal(jogadaSchema.safeParse({ ...jogada(d), modalidade: "rugby" }).success, false);
  assert.equal(jogadaSchema.safeParse({ ...jogada(d), unidade: "torcida" }).success, false);
  assert.equal(jogadaSchema.safeParse({ ...jogada(d), situacoes: Array(9).fill("x") }).success, false);
});

test("coordenadas são arredondadas para 0,1 jarda", () => {
  const d = desenhoInicial("flag", "ataque");
  const r = desenhoSchema.parse({ ...d, jogadores: [{ ...d.jogadores[0], x: 3.14159, y: -1.06 }] });
  assert.equal(r.jogadores[0].x, 3.1);
  assert.equal(r.jogadores[0].y, -1.1);
});

test("situações separadas por vírgula, sem repetir", () => {
  assert.deepEqual(separarSituacoes("3ª descida,  red zone; Red Zone,,2 minutos"), ["3ª descida", "red zone", "2 minutos"]);
  assert.equal(separarSituacoes(Array(20).fill(0).map((_, i) => `s${i}`).join(",")).length, LIMITES.situacoes);
});

test("traço à mão vira poucas linhas retas", () => {
  // Uma rota "out": sobe 10 jardas tremendo e quebra para fora.
  const bruto: [number, number][] = [];
  for (let i = 0; i <= 50; i++) bruto.push([10 + Math.sin(i) * 0.1, -i * 0.2]);
  for (let i = 1; i <= 25; i++) bruto.push([10 - i * 0.2, -10 + Math.cos(i) * 0.1]);
  const limpo = simplificar(bruto, 0.45);
  assert.equal(limpo.length, 3);
  assert.deepEqual(limpo[0], bruto[0]);
  assert.deepEqual(limpo[limpo.length - 1], bruto[bruto.length - 1]);
  assert.ok(simplificarAte(bruto, 0.01, 10).length <= 10);
});

test("zigue-zague do motion começa e termina no traço", () => {
  const reta: [number, number][] = [[0, 0], [10, 0]];
  const z = zigueZague(reta, 0.4, 1, 1.2);
  assert.deepEqual(z[0], [0, 0]);
  assert.deepEqual(z[z.length - 1], [10, 0]);
  assert.ok(z.length > 6);
  assert.ok(comprimento(z) > 10);
});
