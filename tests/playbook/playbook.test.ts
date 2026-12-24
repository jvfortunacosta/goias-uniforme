import { test } from "node:test";
import assert from "node:assert/strict";
import {
  caminhosDaBola,
  CAMPOS,
  desenhoSchema,
  espelharDesenho,
  jogadaSchema,
  LIMITES,
  separarSituacoes,
  type Desenho,
  type Modalidade,
  type Traco,
} from "@/lib/playbook";
import { aplicarFormacao, desenhoInicial, FORMACOES, jogadoresDoModelo } from "@/lib/playbookFormacoes";
import { caixaDaNota, larguraDoTexto, linhasDaNota, pontaDaNota } from "@/lib/playbookNotas";
import { comprimento, prenderNaGrade, simplificar, simplificarAte, zigueZague } from "@/lib/playbookGeometria";
import {
  bolaNoTempo,
  desenhoNoTempo,
  faseEm,
  montarPercursos,
  montarRoteiro,
  pontosDoTraco,
  posicaoEm,
  VELOCIDADE,
  VELOCIDADE_BOLA,
  VELOCIDADE_BOLA_MAXIMA,
} from "@/lib/playbookAnimacao";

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

test("grade: a rota sai reta do jogador e trava de jarda em jarda", () => {
  const flag = CAMPOS.flag;
  // Quase reto para a frente vira reto, mesmo com o jogador fora da jarda cheia.
  assert.deepEqual(prenderNaGrade([4.7, 6.3], [4.5, -1.2], flag), [4.5, 6]);
  assert.deepEqual(prenderNaGrade([10.2, 6.4], [4.5, -1.2], flag), [10.5, 6]);
  // Na altura do jogador, fica na altura do jogador.
  assert.deepEqual(prenderNaGrade([9.4, -0.9], [4.5, -1.2], flag), [9.5, -1.2]);
  // Nunca sai do campo, nas quatro bordas e nas duas modalidades.
  for (const campo of Object.values(CAMPOS)) {
    for (const x of [0, campo.largura]) {
      for (const y of [-campo.atras, campo.frente]) {
        const [gx, gy] = prenderNaGrade([x, y], [campo.largura / 2 + 0.3, -1], campo);
        assert.ok(gx >= 0 && gx <= campo.largura && gy >= -campo.atras && gy <= campo.frente);
      }
    }
  }
});

test("zigue-zague do motion começa e termina no traço", () => {
  const reta: [number, number][] = [[0, 0], [10, 0]];
  const z = zigueZague(reta, 0.4, 1, 1.2);
  assert.deepEqual(z[0], [0, 0]);
  assert.deepEqual(z[z.length - 1], [10, 0]);
  assert.ok(z.length > 6);
  assert.ok(comprimento(z) > 10);
});

// --- Animação ------------------------------------------------------------------

function desenhoComMotion(): Desenho {
  return {
    v: 1,
    jogadores: [
      { id: "h", lado: "ataque", rotulo: "H", x: 13, y: -2, cor: "laranja", funcao: "" },
      { id: "x", lado: "ataque", rotulo: "X", x: 5, y: -1, cor: "vermelho", funcao: "" },
      { id: "c", lado: "ataque", rotulo: "C", x: 26.7, y: -1, cor: "preto", funcao: "" },
    ],
    tracos: [
      // A rota do H continua do fim do motion; a opção sai do mesmo ponto e fica de fora.
      { id: "m", jogadorId: "h", tipo: "motion", cor: "laranja", curva: false, pontos: [[13, -2], [21, -2]] },
      { id: "o", jogadorId: "h", tipo: "opcao", cor: "laranja", curva: false, pontos: [[21, -2], [21, 10]] },
      { id: "r", jogadorId: "h", tipo: "rota", cor: "laranja", curva: false, pontos: [[21, -2], [21, 4], [30, 4]] },
      { id: "x1", jogadorId: "x", tipo: "rota", cor: "vermelho", curva: false, pontos: [[5, -1], [5, 9]] },
      { id: "solto", jogadorId: null, tipo: "zona", cor: "preto", curva: false, pontos: [[40, 2], [42, 8]] },
    ],
  };
}

test("cada jogador segue os próprios traços: motion antes do snap e a rota depois", () => {
  const percursos = montarPercursos(desenhoComMotion());
  assert.equal(percursos.length, 2, "o C não tem traço e o traço solto não move ninguém");
  const h = percursos.find((p) => p.jogadorId === "h")!;
  assert.deepEqual(h.antes, [[13, -2], [21, -2]]);
  assert.deepEqual(h.depois, [[21, -2], [21, 4], [30, 4]], "segue a rota, não a opção");
  const x = percursos.find((p) => p.jogadorId === "x")!;
  assert.deepEqual(x.antes, []);
  assert.deepEqual(x.depois, [[5, -1], [5, 9]]);
});

test("no Play o jogador faz só a rota padrão: as opções pontilhadas ficam paradas", () => {
  // Rota cheia até 5 jardas e, do fim dela, duas opções (para dentro e fundo).
  const d = desenhoComMotion();
  d.tracos = [
    { id: "x1", jogadorId: "x", tipo: "rota", cor: "vermelho", curva: false, pontos: [[5, -1], [5, 5]] },
    { id: "o1", jogadorId: "x", tipo: "opcao", cor: "vermelho", curva: false, pontos: [[5, 5], [12, 8]] },
    { id: "o2", jogadorId: "x", tipo: "opcao", cor: "vermelho", curva: false, pontos: [[5, 5], [5, 18]] },
    // Opção desenhada sozinha, sem rota: o jogador fica parado.
    { id: "o3", jogadorId: "h", tipo: "opcao", cor: "laranja", curva: false, pontos: [[13, -2], [13, 10]] },
  ];
  const percursos = montarPercursos(d);
  assert.deepEqual(percursos.map((p) => p.jogadorId), ["x"]);
  assert.deepEqual(percursos[0].depois, [[5, -1], [5, 5]], "para no fim da rota cheia");
  const fim = desenhoNoTempo(d, montarRoteiro(d), montarRoteiro(d).total);
  assert.deepEqual([fim.jogadores[1].x, fim.jogadores[1].y], [5, 5]);
});

test("ninguém sai antes do snap, a não ser quem está em motion", () => {
  const d = desenhoComMotion();
  const r = montarRoteiro(d);
  assert.ok(r.inicioMotion < r.snap && r.snap < r.inicioJogada && r.inicioJogada < r.fimJogada && r.fimJogada < r.total);
  const meioDoMotion = (r.inicioMotion + r.snap) / 2;
  const noMeio = desenhoNoTempo(d, r, meioDoMotion);
  const h = noMeio.jogadores.find((j) => j.id === "h")!;
  const x = noMeio.jogadores.find((j) => j.id === "x")!;
  assert.ok(h.x > 13 && h.x < 21, `H andando no motion (${h.x})`);
  assert.deepEqual([x.x, x.y], [5, -1], "X parado esperando o snap");
  assert.equal(faseEm(r, meioDoMotion), "motion");
  assert.equal(faseEm(r, (r.snap + r.inicioJogada) / 2), "snap");
  assert.equal(faseEm(r, r.total), "fim");
});

test("no começo todos estão na posição inicial e no fim estão no fim da rota", () => {
  const d = desenhoComMotion();
  const r = montarRoteiro(d);
  for (const p of r.percursos) {
    const j = d.jogadores.find((x) => x.id === p.jogadorId)!;
    assert.deepEqual(posicaoEm(p, r, 0), [j.x, j.y]);
  }
  const fim = desenhoNoTempo(d, r, r.total);
  assert.deepEqual([fim.jogadores[0].x, fim.jogadores[0].y], [30, 4]);
  assert.deepEqual([fim.jogadores[1].x, fim.jogadores[1].y], [5, 9]);
  assert.deepEqual([fim.jogadores[2].x, fim.jogadores[2].y], [26.7, -1], "quem não tem traço fica parado");
});

test("sem motion a jogada começa logo e todos andam na mesma velocidade", () => {
  const d = desenhoComMotion();
  d.tracos = d.tracos.filter((t) => t.tipo !== "motion" && t.jogadorId !== "h");
  const r = montarRoteiro(d);
  assert.equal(r.snap, r.inicioJogada);
  assert.equal(faseEm(r, r.inicioJogada + 0.1), "jogada");
  // 10 jardas na velocidade da jogada.
  assert.ok(Math.abs(r.fimJogada - r.inicioJogada - 10 / VELOCIDADE) < 1e-9);
});

test("traço em curva vira um caminho que passa pelos pontos desenhados", () => {
  const t: Traco = { id: "c", jogadorId: null, tipo: "rota", cor: "verde", curva: true, pontos: [[0, 0], [4, 2], [6, 8]] };
  const caminho = pontosDoTraco(t);
  assert.ok(caminho.length > 10);
  assert.deepEqual(caminho[0], [0, 0]);
  assert.deepEqual(caminho[caminho.length - 1], [6, 8]);
  assert.ok(caminho.some(([x, y]) => Math.abs(x - 4) < 1e-9 && Math.abs(y - 2) < 1e-9), "passa pelo ponto do meio");
});

test("jogada sem rotas não tem o que animar", () => {
  const r = montarRoteiro(desenhoInicial("fullpad", "ataque"));
  assert.equal(r.percursos.length, 0);
});

// Snap do center para o QB e passe para o X, que corre 20 jardas em linha reta.
function desenhoComPasse(): Desenho {
  return {
    v: 1,
    jogadores: [
      { id: "c", lado: "ataque", rotulo: "C", x: 20, y: -0.5, cor: "preto", funcao: "" },
      { id: "q", lado: "ataque", rotulo: "QB", x: 20, y: -5, cor: "preto", funcao: "" },
      { id: "x", lado: "ataque", rotulo: "X", x: 5, y: -1, cor: "verde", funcao: "" },
    ],
    tracos: [
      { id: "rx", jogadorId: "x", tipo: "rota", cor: "verde", curva: false, pontos: [[5, -1], [5, 19]] },
      { id: "b1", jogadorId: "c", tipo: "bola", cor: "preto", curva: false, pontos: [[20, -0.5], [20, -5]] },
      { id: "b2", jogadorId: null, tipo: "bola", cor: "preto", curva: false, pontos: [[20, -5], [5, 14]] },
    ],
  };
}

test("flip: a jogada vai para o outro lado e volta igual", () => {
  const d = desenhoComPasse();
  const largura = CAMPOS.fullpad.largura;
  const virada = espelharDesenho(d, largura);
  assert.ok(valida(virada));
  const x = virada.jogadores.find((j) => j.id === "x")!;
  assert.deepEqual([x.x, x.y], [48.3, -1], "o X da esquerda vai para a direita, na mesma profundidade");
  assert.deepEqual(virada.tracos[0].pontos, [[48.3, -1], [48.3, 19]]);
  const deVolta = espelharDesenho(virada, largura);
  deVolta.jogadores.forEach((j, i) => assert.ok(Math.abs(j.x - d.jogadores[i].x) <= 0.05, `${j.id} volta ao lugar`));
  deVolta.tracos.forEach((t, i) =>
    t.pontos.forEach(([px], k) => assert.ok(Math.abs(px - d.tracos[i].pontos[k][0]) <= 0.05))
  );
});

test("o caminho da bola é aceito e não faz o jogador andar", () => {
  const d = desenhoComPasse();
  assert.ok(valida(d));
  assert.deepEqual(
    montarPercursos(d).map((p) => p.jogadorId),
    ["x"],
    "o center só tem o caminho da bola, então fica parado"
  );
});

test("bola: o snap sai no snap e o passe chega junto com o recebedor", () => {
  // X alinhado perto do QB, correndo reto até 19 jardas; o passe é para 16.
  const d = desenhoComPasse();
  d.jogadores[2] = { ...d.jogadores[2], x: 14 };
  d.tracos[0] = { ...d.tracos[0], pontos: [[14, -1], [14, 19]] };
  d.tracos[2] = { ...d.tracos[2], pontos: [[20, -5], [14, 16]] };
  const r = montarRoteiro(d);
  assert.equal(r.voos.length, 2);
  const [snap, passe] = r.voos;
  assert.equal(snap.inicio, r.snap);
  assert.equal(snap.recebedor, "q");
  assert.equal(passe.recebedor, "x");
  // O X chega ao ponto do passe (17 jardas) em 17 / VELOCIDADE depois do snap.
  assert.ok(Math.abs(passe.fim - (r.inicioJogada + 17 / VELOCIDADE)) < 0.05, `chegada ${passe.fim}`);
  assert.ok(passe.inicio >= snap.fim, "só lança depois de pegar o snap");

  const antes = bolaNoTempo(d, r, 0)!;
  assert.ok(antes[0] > 20 && Math.abs(antes[1] - -0.5) < 1, "antes do snap a bola está ao lado do center");
  const fim = bolaNoTempo(d, r, r.total)!;
  assert.ok(Math.abs(fim[0] - 14.75) < 0.01 && Math.abs(fim[1] - 19.45) < 0.01, `no fim está com o X (${fim})`);
  assert.equal(bolaNoTempo(desenhoComMotion(), montarRoteiro(desenhoComMotion()), 1), null, "jogada sem bola");
});

test("a bola anda num ritmo calmo: nunca abaixo do normal nem acima do limite", () => {
  // Passe longo cruzando o campo: nem acelerando dá para chegar junto, então
  // ele vai no limite e pega o X mais à frente.
  for (const d of [desenhoComPasse(), espelharDesenho(desenhoComPasse(), CAMPOS.fullpad.largura)]) {
    const r = montarRoteiro(d);
    for (const v of r.voos) {
      const velocidade = comprimento(v.pontos) / (v.fim - v.inicio);
      assert.ok(velocidade >= VELOCIDADE_BOLA - 1e-6 && velocidade <= VELOCIDADE_BOLA_MAXIMA + 1e-6, `velocidade ${velocidade}`);
    }
    assert.equal(r.voos[1].recebedor, "x");
  }
});

test("bola parada: fica no desenho, não anda no Play e passa pelo flip e pelo salvar", () => {
  const d = desenhoComPasse();
  d.tracos = d.tracos.map((t) => (t.tipo === "bola" ? { ...t, parada: true } : t));
  const salvo = desenhoSchema.parse(JSON.parse(JSON.stringify(d)));
  assert.ok(salvo.tracos.filter((t) => t.tipo === "bola").every((t) => t.parada === true), "o salvar guarda a escolha");
  const r = montarRoteiro(salvo);
  assert.equal(r.voos.length, 0);
  assert.equal(bolaNoTempo(salvo, r, r.total / 2), null);
  assert.deepEqual(r.percursos.map((p) => p.jogadorId), ["x"], "os jogadores andam normalmente");
  const virada = espelharDesenho(salvo, CAMPOS.fullpad.largura);
  assert.ok(virada.tracos.filter((t) => t.tipo === "bola").every((t) => t.parada === true), "o flip guarda a escolha");
  // Jogada antiga, sem o campo: bola animada, como antes.
  assert.equal(montarRoteiro(desenhoComPasse()).voos.length, 2);
});

test("o snap vai para o QB mesmo quando ele recua logo depois do snap", () => {
  const d = desenhoComPasse();
  d.tracos.push({ id: "drop", jogadorId: "q", tipo: "rota", cor: "preto", curva: false, pontos: [[20, -5], [20, -9]] });
  const r = montarRoteiro(d);
  const [snap, passe] = r.voos;
  assert.equal(snap.recebedor, "q");
  // Quando o passe sai, a bola está na mão do QB, onde ele estiver no recuo.
  const qb = desenhoNoTempo(d, r, passe.inicio).jogadores.find((j) => j.id === "q")!;
  const naMao = bolaNoTempo(d, r, passe.inicio)!;
  assert.ok(Math.abs(naMao[0] - (qb.x + 0.75)) < 0.01 && Math.abs(naMao[1] - (qb.y + 0.45)) < 0.01, `bola ${naMao}, QB ${qb.x},${qb.y}`);
  assert.ok(qb.y < -5.5, "o QB já recuou");
});

test("passe desenhado ao lado da rota ainda vai para o recebedor", () => {
  const d = desenhoComPasse();
  d.tracos[2] = { ...d.tracos[2], pontos: [[20, -5], [8.5, 14]] };
  const r = montarRoteiro(d);
  assert.equal(r.voos[1].recebedor, "x", "3,5 jardas ao lado da rota do X");
  const fim = bolaNoTempo(d, r, r.total)!;
  assert.ok(Math.abs(fim[0] - 5.75) < 0.01 && Math.abs(fim[1] - 19.45) < 0.01, `a bola termina com o X (${fim})`);
});

test("balão: entra no desenho, some sem texto e vai junto no flip e na formação", () => {
  const d: Desenho = {
    v: 1,
    jogadores: [{ id: "q", lado: "ataque", rotulo: "QB", x: 20, y: -5, cor: "preto", funcao: "" }],
    tracos: [],
    notas: [
      { id: "n1", texto: "  Ler o safety  ", x: 30, y: 6, ponta: [21, -4] },
      { id: "n2", texto: "   ", x: 10, y: 6, ponta: null },
    ],
  };
  const salvo = desenhoSchema.parse(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(salvo.notas, [{ id: "n1", texto: "Ler o safety", x: 30, y: 6, ponta: [21, -4] }], "o vazio fica de fora");
  assert.ok(valida({ v: 1, jogadores: [], tracos: [] }), "jogada antiga, sem balões, continua valendo");
  const n1 = d.notas![0];
  assert.ok(!valida({ ...d, notas: [{ ...n1, texto: "x".repeat(LIMITES.nota + 1) }] }), "texto grande demais");
  assert.ok(!valida({ ...d, notas: Array.from({ length: LIMITES.notas + 1 }, (_, i) => ({ ...n1, id: `n${i}` })) }));
  assert.ok(!valida({ ...d, notas: [{ ...n1, id: "q" }] }), "id repetido com o de um jogador");

  const virado = espelharDesenho(salvo, CAMPOS.fullpad.largura);
  assert.deepEqual(virado.notas, [{ id: "n1", texto: "Ler o safety", x: 23.3, y: 6, ponta: [32.3, -4] }]);
  const defesa = FORMACOES.fullpad.find((f) => f.lado === "defesa")!;
  assert.deepEqual(aplicarFormacao(salvo, defesa).notas, salvo.notas, "trocar a formação não apaga os balões");
  assert.deepEqual(montarRoteiro(salvo).percursos, [], "o balão não anda no Play");
});

test("balão: quebra as linhas compridas e respeita as quebras escritas", () => {
  const frase = "Ler o safety. Se ele subir, vai de go no fundo do campo";
  const linhas = linhasDaNota(frase);
  assert.ok(linhas.length >= 2);
  assert.ok(linhas.every((l) => larguraDoTexto(l) <= 9.5 + 1e-9), JSON.stringify(linhas));
  assert.equal(linhas.join(" "), frase);
  assert.deepEqual(linhasDaNota("Snap no 2\nLer o MLB"), ["Snap no 2", "Ler o MLB"]);
  const comprida = linhasDaNota("A".repeat(40));
  assert.ok(comprida.length > 1 && comprida.join("") === "A".repeat(40), "palavra maior que a linha é cortada");
  assert.ok(linhasDaNota("a\n".repeat(20)).length <= 7, "o balão não cresce sem fim");
  // A caixa cabe o texto: cada linha mais a folga dos lados.
  const c = caixaDaNota({ texto: frase, x: 10, y: 5 });
  assert.ok(c.largura >= Math.max(...linhas.map(larguraDoTexto)));
  assert.ok(Math.abs(c.cima - c.baixo - c.altura) < 1e-9 && Math.abs((c.esquerda + c.direita) / 2 - 10) < 1e-9);
});

test("balão: a ponta sai da borda virada para o alvo", () => {
  const n = { id: "n", texto: "Ler o safety", x: 10, y: 10, ponta: [10, 2] as [number, number] };
  const c = caixaDaNota(n);
  const embaixo = pontaDaNota(n, c)!;
  assert.ok(embaixo.base.every(([x, y]) => Math.abs(y - c.baixo) < 1e-9 && x > c.esquerda && x < c.direita));
  assert.ok(embaixo.dentro.every(([, y]) => y > c.baixo), "o preenchimento entra um pouco na caixa");
  const direita = pontaDaNota({ ...n, ponta: [22, 10.2] }, c)!;
  assert.ok(direita.base.every(([x, y]) => Math.abs(x - c.direita) < 1e-9 && y > c.baixo && y < c.cima));
  const quina = pontaDaNota({ ...n, ponta: [30, 30] }, c)!;
  assert.ok(quina.base.every(([x, y]) => x >= c.esquerda && x <= c.direita && y >= c.baixo && y <= c.cima), "perto da quina a base fica na caixa");
  assert.equal(pontaDaNota({ ...n, ponta: null }), null);
  assert.equal(pontaDaNota({ ...n, ponta: [10.5, 10] }), null, "ponta dentro da caixa não desenha triângulo");
});

// --- Tempo de cada peça ----------------------------------------------------------

const onde = (d: Desenho, t: number, id: string) => {
  const j = desenhoNoTempo(d, montarRoteiro(d), t).jogadores.find((x) => x.id === id)!;
  return [j.x, j.y];
};

test("tempo: o jogador com atraso espera parado e depois corre normal", () => {
  const d = desenhoComPasse();
  d.tracos = [{ ...d.tracos[0], atraso: 1 }];
  const r = montarRoteiro(d);
  const inicio = onde(d, 0, "x");
  assert.deepEqual(onde(d, r.inicioJogada + 0.9, "x"), inicio, "ainda esperando");
  const [, y] = onde(d, r.inicioJogada + 2, "x");
  assert.ok(Math.abs(y - (inicio[1] + VELOCIDADE)) < 1e-6, "1 segundo de corrida depois da espera");
  const semAtraso = { ...d, tracos: [{ ...d.tracos[0], atraso: undefined }] };
  assert.ok(Math.abs(r.fimJogada - montarRoteiro(semAtraso).fimJogada - 1) < 1e-9);
});

test("tempo: a espera pode ser no meio da rota, e o ritmo vale só para aquele traço", () => {
  const d = desenhoComMotion();
  d.tracos = [
    { id: "a", jogadorId: "x", tipo: "rota", cor: "preto", curva: false, pontos: [[5, -1], [5, 5]] },
    { id: "b", jogadorId: "x", tipo: "rota", cor: "preto", curva: false, pontos: [[5, 5], [5, 17]], atraso: 0.5, ritmo: 2 },
  ];
  const r = montarRoteiro(d);
  assert.deepEqual(onde(d, r.inicioJogada + 1.4, "x"), [5, 5], "parou no fim do primeiro traço");
  assert.ok(Math.abs(onde(d, r.inicioJogada + 2, "x")[1] - 11) < 1e-6, "meio segundo no dobro da velocidade");
  assert.ok(Math.abs(r.fimJogada - r.inicioJogada - 2.5) < 1e-9);
});

test("tempo: a cadência segura o snap e ninguém sai antes dele", () => {
  const d = desenhoComPasse();
  const antes = montarRoteiro(d);
  d.tracos = d.tracos.map((t) => (t.id === caminhosDaBola(d)[0].id ? { ...t, atraso: 2 } : t));
  const r = montarRoteiro(d);
  assert.ok(Math.abs(r.snap - antes.snap - 2) < 1e-9);
  assert.equal(r.voos[0].inicio, r.snap);
  assert.equal(faseEm(r, r.snap - 0.5), "cadencia");
  assert.deepEqual(onde(d, r.snap - 0.01, "x"), onde(d, 0, "x"));
  // Com a bola parada, a cadência continua valendo para os jogadores.
  const parada = { ...d, tracos: d.tracos.map((t) => (t.tipo === "bola" ? { ...t, parada: true } : t)) };
  assert.equal(montarRoteiro(parada).snap, r.snap);
});

test("tempo: o passe sai na hora escolhida e ainda vai para o recebedor", () => {
  const d = desenhoComPasse();
  const passe = caminhosDaBola(d)[1].id;
  for (const atraso of [0, 1.5]) {
    const r = montarRoteiro({ ...d, tracos: d.tracos.map((t) => (t.id === passe ? { ...t, atraso } : t)) });
    assert.ok(Math.abs(r.voos[1].inicio - r.voos[0].fim - atraso) < 1e-9);
    assert.equal(r.voos[1].recebedor, "x");
  }
});

test("tempo: passa pelo salvar e pelo flip, e valor absurdo é recusado", () => {
  const d = desenhoComPasse();
  d.tracos[0] = { ...d.tracos[0], atraso: 1.25, ritmo: 1.5 };
  const salvo = desenhoSchema.parse(JSON.parse(JSON.stringify(espelharDesenho(d, CAMPOS.fullpad.largura))));
  assert.equal(salvo.tracos[0].atraso, 1.25);
  assert.equal(salvo.tracos[0].ritmo, 1.5);
  for (const ruim of [{ atraso: -1 }, { atraso: 99 }, { ritmo: 0 }]) {
    assert.equal(desenhoSchema.safeParse({ ...d, tracos: [{ ...d.tracos[0], ...ruim }] }).success, false);
  }
});
