import { CAMPOS, novoId, type Cor, type Desenho, type Jogador, type Lado, type Modalidade, type Unidade } from "./playbook";

// Formações prontas para começar o desenho. São só um ponto de partida: o
// coach arrasta, troca rótulos e apaga o que não usar.

type Posicao = [rotulo: string, x: number, y: number, cor: Cor];
export type ModeloFormacao = { chave: string; nome: string; lado: Lado; jogadores: Posicao[] };

const MEIO = CAMPOS.fullpad.largura / 2;
const LINHA = -1.1;

const linhaOfensiva: Posicao[] = [
  ["LT", MEIO - 3.8, LINHA, "preto"],
  ["LG", MEIO - 1.9, LINHA, "preto"],
  ["C", MEIO, LINHA, "preto"],
  ["RG", MEIO + 1.9, LINHA, "preto"],
  ["RT", MEIO + 3.8, LINHA, "preto"],
];

const linhaDefensiva43: Posicao[] = [
  ["DE", MEIO - 5.8, 1.2, "preto"],
  ["DT", MEIO - 1.7, 1.2, "preto"],
  ["DT", MEIO + 1.9, 1.2, "preto"],
  ["DE", MEIO + 5.8, 1.2, "preto"],
];

const secundaria: Posicao[] = [
  ["CB", 5, 7, "azul"],
  ["CB", 48.3, 7, "azul"],
  ["FS", MEIO - 6, 12, "azul"],
  ["SS", MEIO + 6, 12, "azul"],
];

export const FORMACOES: Record<Modalidade, ModeloFormacao[]> = {
  fullpad: [
    {
      chave: "shotgun-2x2",
      nome: "Shotgun 2x2",
      lado: "ataque",
      jogadores: [
        ...linhaOfensiva,
        ["QB", MEIO, -5, "verde"],
        ["RB", MEIO + 2.1, -5, "verde"],
        ["X", 5, LINHA, "vermelho"],
        ["H", 13, -2.2, "laranja"],
        ["Y", 40.5, LINHA, "roxo"],
        ["Z", 48.3, -2.2, "azul"],
      ],
    },
    {
      chave: "shotgun-trips",
      nome: "Shotgun trips",
      lado: "ataque",
      jogadores: [
        ...linhaOfensiva,
        ["QB", MEIO, -5, "verde"],
        ["RB", MEIO - 2.1, -5, "verde"],
        ["X", 5, LINHA, "vermelho"],
        ["Y", 37, -2.2, "roxo"],
        ["H", 42, -2.2, "laranja"],
        ["Z", 48.3, LINHA, "azul"],
      ],
    },
    {
      chave: "i-form",
      nome: "I-formation",
      lado: "ataque",
      jogadores: [
        ...linhaOfensiva,
        ["QB", MEIO, -2.7, "verde"],
        ["FB", MEIO, -5.2, "roxo"],
        ["RB", MEIO, -7.6, "verde"],
        ["Y", MEIO + 5.7, LINHA, "laranja"],
        ["X", 5, LINHA, "vermelho"],
        ["Z", 46.5, -2.2, "azul"],
      ],
    },
    {
      chave: "pistol",
      nome: "Pistol",
      lado: "ataque",
      jogadores: [
        ...linhaOfensiva,
        ["QB", MEIO, -4, "verde"],
        ["RB", MEIO, -6.8, "verde"],
        ["X", 5, LINHA, "vermelho"],
        ["H", 14, -2.2, "laranja"],
        ["Y", 39.5, LINHA, "roxo"],
        ["Z", 48.3, -2.2, "azul"],
      ],
    },
    {
      chave: "4-3",
      nome: "4-3",
      lado: "defesa",
      jogadores: [
        ...linhaDefensiva43,
        ["W", MEIO - 5, 5, "vermelho"],
        ["M", MEIO, 5, "vermelho"],
        ["S", MEIO + 5.2, 5, "vermelho"],
        ...secundaria,
      ],
    },
    {
      chave: "3-4",
      nome: "3-4",
      lado: "defesa",
      jogadores: [
        ["DE", MEIO - 3.8, 1.2, "preto"],
        ["NT", MEIO, 1.2, "preto"],
        ["DE", MEIO + 3.8, 1.2, "preto"],
        ["OLB", MEIO - 7, 1.6, "vermelho"],
        ["M", MEIO - 2, 5, "vermelho"],
        ["W", MEIO + 2, 5, "vermelho"],
        ["OLB", MEIO + 7, 1.6, "vermelho"],
        ...secundaria,
      ],
    },
    {
      chave: "nickel",
      nome: "Nickel 4-2-5",
      lado: "defesa",
      jogadores: [
        ...linhaDefensiva43,
        ["M", MEIO - 2, 5, "vermelho"],
        ["W", MEIO + 2, 5, "vermelho"],
        ["N", 40.5, 5, "laranja"],
        ...secundaria,
      ],
    },
  ],
  flag: [
    {
      chave: "flag-spread",
      nome: "Spread 2x1",
      lado: "ataque",
      jogadores: [
        ["C", 12.5, LINHA, "preto"],
        ["QB", 12.5, -5, "verde"],
        ["X", 2.5, LINHA, "vermelho"],
        ["H", 7.5, -1.8, "laranja"],
        ["Z", 22.5, LINHA, "azul"],
      ],
    },
    {
      chave: "flag-trips",
      nome: "Trips",
      lado: "ataque",
      jogadores: [
        ["C", 12.5, LINHA, "preto"],
        ["QB", 12.5, -5, "verde"],
        ["H", 15.8, -1.8, "laranja"],
        ["Y", 19.2, -1.8, "roxo"],
        ["Z", 22.5, LINHA, "azul"],
      ],
    },
    {
      chave: "flag-bunch",
      nome: "Bunch",
      lado: "ataque",
      jogadores: [
        ["C", 12.5, LINHA, "preto"],
        ["QB", 12.5, -5, "verde"],
        ["X", 19, LINHA, "vermelho"],
        ["H", 17.4, -2.8, "laranja"],
        ["Z", 20.6, -2.8, "azul"],
      ],
    },
    {
      chave: "flag-cover2",
      nome: "Cover 2 com rusher",
      lado: "defesa",
      jogadores: [
        ["R", 12.5, 7, "preto"],
        ["CB", 3.5, 5, "azul"],
        ["CB", 21.5, 5, "azul"],
        ["S", 8, 12, "vermelho"],
        ["S", 17, 12, "vermelho"],
      ],
    },
    {
      chave: "flag-cover3",
      nome: "Cover 3 com rusher",
      lado: "defesa",
      jogadores: [
        ["R", 14, 7, "preto"],
        ["LB", 9.5, 4.5, "vermelho"],
        ["CB", 3, 9, "azul"],
        ["FS", 12.5, 13, "azul"],
        ["CB", 22, 9, "azul"],
      ],
    },
  ],
};

export function modeloPorChave(modalidade: Modalidade, chave: string): ModeloFormacao | undefined {
  return FORMACOES[modalidade].find((f) => f.chave === chave);
}

export function jogadoresDoModelo(modelo: ModeloFormacao): Jogador[] {
  return modelo.jogadores.map(([rotulo, x, y, cor]) => ({
    id: novoId(),
    lado: modelo.lado,
    rotulo,
    x: Math.round(x * 10) / 10,
    y,
    cor,
    funcao: "",
  }));
}

/** Troca os jogadores de um lado pela formação escolhida. Os traços deles vão junto. */
export function aplicarFormacao(desenho: Desenho, modelo: ModeloFormacao): Desenho {
  const sai = new Set(desenho.jogadores.filter((j) => j.lado === modelo.lado).map((j) => j.id));
  return {
    ...desenho,
    jogadores: [...desenho.jogadores.filter((j) => !sai.has(j.id)), ...jogadoresDoModelo(modelo)],
    tracos: desenho.tracos.filter((t) => t.jogadorId === null || !sai.has(t.jogadorId)),
  };
}

/** Desenho de uma jogada nova: o ataque, e a defesa também quando a jogada é de defesa. */
export function desenhoInicial(modalidade: Modalidade, unidade: Unidade): Desenho {
  const lista = FORMACOES[modalidade];
  const ataque = lista.find((f) => f.lado === "ataque")!;
  const defesa = lista.find((f) => f.lado === "defesa")!;
  const jogadores = jogadoresDoModelo(ataque);
  if (unidade === "defesa") jogadores.push(...jogadoresDoModelo(defesa));
  return { v: 1, jogadores, tracos: [] };
}
