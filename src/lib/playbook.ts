import { z } from "zod";

// Playbook: jogadas desenhadas na prancheta. Tudo é medido em jardas. x vai
// da lateral esquerda para a direita; y é a distância da linha de scrimmage,
// positiva para o lado da defesa (para cima na tela). Serve ao servidor e ao
// navegador, então não importa nada de banco nem de rede.

export const MODALIDADES = [
  { valor: "fullpad", label: "Fullpad" },
  { valor: "flag", label: "Flag" },
] as const;
export type Modalidade = (typeof MODALIDADES)[number]["valor"];

export const UNIDADES = [
  { valor: "ataque", label: "Ataque" },
  { valor: "defesa", label: "Defesa" },
  { valor: "especiais", label: "Special teams" },
] as const;
export type Unidade = (typeof UNIDADES)[number]["valor"];

export const rotuloModalidade = (m: string) => MODALIDADES.find((x) => x.valor === m)?.label ?? m;
export const rotuloUnidade = (u: string) => UNIDADES.find((x) => x.valor === u)?.label ?? u;

export type Campo = {
  largura: number;
  /** Jardas visíveis atrás da linha de scrimmage. */
  atras: number;
  /** Jardas visíveis à frente da linha de scrimmage. */
  frente: number;
  /** Distância das marcas de hash até a lateral esquerda. */
  hashes: number[];
  jogadoresPorLado: number;
};

export const CAMPOS: Record<Modalidade, Campo> = {
  // 160 pés de largura, com hashes a 60 pés de cada lateral, como no college.
  fullpad: { largura: 160 / 3, atras: 12, frente: 18, hashes: [20, 160 / 3 - 20], jogadoresPorLado: 11 },
  // Flag 5x5: 25 jardas de largura e sem hashes.
  flag: { largura: 25, atras: 10, frente: 20, hashes: [], jogadoresPorLado: 5 },
};

export const alturaDoCampo = (c: Campo) => c.atras + c.frente;

/** Raio do círculo do jogador, em jardas. */
export const RAIO_JOGADOR = 0.95;

export const CORES = {
  verde: "#0b6b35",
  preto: "#1f2a24",
  azul: "#1d5fd1",
  vermelho: "#c62a22",
  laranja: "#b85400",
  roxo: "#7036d6",
} as const;
export type Cor = keyof typeof CORES;
export const NOMES_CORES: Record<Cor, string> = {
  verde: "Verde",
  preto: "Preto",
  azul: "Azul",
  vermelho: "Vermelho",
  laranja: "Laranja",
  roxo: "Roxo",
};
const CHAVES_CORES = Object.keys(CORES) as [Cor, ...Cor[]];

export const TIPOS_TRACO = [
  { valor: "rota", label: "Rota" },
  { valor: "opcao", label: "Opção" },
  { valor: "bloqueio", label: "Bloqueio" },
  { valor: "motion", label: "Motion" },
  { valor: "zona", label: "Zona" },
  { valor: "bola", label: "Bola" },
] as const;
export type TipoTraco = (typeof TIPOS_TRACO)[number]["valor"];
const CHAVES_TIPOS = TIPOS_TRACO.map((t) => t.valor) as [TipoTraco, ...TipoTraco[]];

export type Ponto = [number, number];
export type Lado = "ataque" | "defesa";

export type Jogador = {
  id: string;
  lado: Lado;
  rotulo: string;
  x: number;
  y: number;
  cor: Cor;
  funcao: string;
};

export type Traco = {
  id: string;
  /** Jogador de onde o traço sai: anda junto quando ele é arrastado. */
  jogadorId: string | null;
  tipo: TipoTraco;
  cor: Cor;
  curva: boolean;
  pontos: Ponto[];
  /**
   * Só no caminho da bola: true quando a bola não anda no Play e fica no
   * desenho só para mostrar o snap e os passes. Vale para a jogada inteira,
   * então todos os caminhos da bola guardam o mesmo valor.
   */
  parada?: boolean;
  /**
   * Tempo no Play, em segundos. No traço de um jogador é quanto ele espera
   * antes de começar esse traço. No snap é a cadência: quanto o center segura
   * a bola. No passe é quanto o QB fica com ela antes de lançar. Sem o campo,
   * o jogador sai na hora e o passe sai sozinho, para chegar com o recebedor.
   */
  atraso?: number;
  /** Quantas vezes a velocidade normal: 0,5 é a metade, 2 é o dobro. */
  ritmo?: number;
};

/** Escolhas de velocidade de cada peça no Play. */
export const RITMOS = [
  { valor: 0.5, label: "Bem lento" },
  { valor: 0.75, label: "Lento" },
  { valor: 1, label: "Normal" },
  { valor: 1.25, label: "Rápido" },
  { valor: 1.5, label: "Bem rápido" },
] as const;

/**
 * Balão de anotação: um texto solto no campo, como "Ler o safety". Não é de
 * nenhum jogador e não anda no Play.
 */
export type Nota = {
  id: string;
  texto: string;
  /** Centro do balão, em jardas. */
  x: number;
  y: number;
  /** Para onde a ponta do balão aponta, ou null para um balão sem ponta. */
  ponta: Ponto | null;
};

export type Desenho = { v: 1; jogadores: Jogador[]; tracos: Traco[]; notas?: Nota[] };

export const DESENHO_VAZIO: Desenho = { v: 1, jogadores: [], tracos: [] };

export const LIMITES = {
  jogadores: 24,
  tracos: 60,
  pontos: 40,
  rotulo: 3,
  funcao: 280,
  notas: 12,
  nota: 120,
  /** Segundos de espera de uma peça no Play. */
  atraso: 10,
  nome: 80,
  formacao: 60,
  situacoes: 8,
  situacao: 30,
  descricao: 4000,
  /** Tamanho máximo do pedido de salvar, em caracteres. */
  corpo: 300_000,
} as const;

/** Arredonda para 0,1 jarda: o bastante para o desenho e deixa o JSON curto. */
export const arredondar = (n: number) => Math.round(n * 10) / 10;

const coordX = z.number().finite().min(-5).max(60).transform(arredondar);
const coordY = z.number().finite().min(-20).max(30).transform(arredondar);
const idCurto = z.string().regex(/^[a-z0-9]{1,12}$/);

const jogadorSchema = z.object({
  id: idCurto,
  lado: z.enum(["ataque", "defesa"]),
  rotulo: z.string().trim().max(LIMITES.rotulo),
  x: coordX,
  y: coordY,
  cor: z.enum(CHAVES_CORES),
  funcao: z.string().trim().max(LIMITES.funcao),
});

const tracoSchema = z.object({
  id: idCurto,
  jogadorId: idCurto.nullable(),
  tipo: z.enum(CHAVES_TIPOS),
  cor: z.enum(CHAVES_CORES),
  curva: z.boolean(),
  pontos: z.array(z.tuple([coordX, coordY])).min(2).max(LIMITES.pontos),
  parada: z.boolean().optional(),
  atraso: z
    .number()
    .min(0)
    .max(LIMITES.atraso)
    .transform((n) => Math.round(n * 100) / 100)
    .optional(),
  ritmo: z.number().min(0.25).max(3).optional(),
});

const notaSchema = z.object({
  id: idCurto,
  texto: z.string().trim().max(LIMITES.nota),
  x: coordX,
  y: coordY,
  ponta: z.tuple([coordX, coordY]).nullable(),
});

export const desenhoSchema = z
  .object({
    v: z.literal(1),
    jogadores: z.array(jogadorSchema).max(LIMITES.jogadores),
    tracos: z.array(tracoSchema).max(LIMITES.tracos),
    // Balão sem texto é um que ficou pela metade: não vai para a jogada.
    notas: z
      .array(notaSchema)
      .max(LIMITES.notas)
      .optional()
      .transform((ns) => ns?.filter((n) => n.texto.length > 0)),
  })
  .superRefine((d, ctx) => {
    const ids = new Set<string>();
    for (const item of [...d.jogadores, ...d.tracos, ...(d.notas ?? [])]) {
      if (ids.has(item.id)) ctx.addIssue({ code: "custom", message: "Identificador repetido no desenho." });
      ids.add(item.id);
    }
    const jogadores = new Set(d.jogadores.map((j) => j.id));
    for (const t of d.tracos) {
      if (t.jogadorId !== null && !jogadores.has(t.jogadorId)) {
        ctx.addIssue({ code: "custom", message: "Traço preso a um jogador que não existe." });
      }
    }
  });

/** Corpo do pedido de salvar uma jogada. */
export const jogadaSchema = z.object({
  nome: z.string().trim().min(1).max(LIMITES.nome),
  modalidade: z.enum(["fullpad", "flag"]),
  unidade: z.enum(["ataque", "defesa", "especiais"]),
  formacao: z.string().trim().max(LIMITES.formacao),
  situacoes: z.array(z.string().trim().min(1).max(LIMITES.situacao)).max(LIMITES.situacoes),
  descricao: z.string().trim().max(LIMITES.descricao),
  pronta: z.boolean(),
  desenho: desenhoSchema,
});
export type DadosJogada = z.infer<typeof jogadaSchema>;

/** Desenho guardado no banco, ou null se estiver fora do formato. */
export function lerDesenho(valor: unknown): Desenho | null {
  const r = desenhoSchema.safeParse(valor);
  return r.success ? r.data : null;
}

/** "3ª descida, red zone" vira a lista, sem repetidos e dentro dos limites. */
export function separarSituacoes(texto: string): string[] {
  const vistas = new Set<string>();
  const lista: string[] = [];
  for (const parte of texto.split(/[,;\n]/)) {
    const s = parte.trim().replace(/\s+/g, " ").slice(0, LIMITES.situacao);
    const chave = s.toLowerCase();
    if (!s || vistas.has(chave)) continue;
    vistas.add(chave);
    lista.push(s);
  }
  return lista.slice(0, LIMITES.situacoes);
}

/**
 * Caminhos da bola, na ordem em que ela anda: o primeiro é o snap, os outros
 * são os passes. A ordem é a da lista de traços.
 */
export const caminhosDaBola = (d: Desenho) => d.tracos.filter((t) => t.tipo === "bola");

/** Bola parada: fica no desenho e não anda no Play. Quem manda é o caminho do snap. */
export const bolaParada = (d: Desenho) => caminhosDaBola(d)[0]?.parada === true;

/**
 * Onde desenhar a bola ou o número dela: ao lado do jogador, se o ponto cair
 * em cima de alguém, para não cobrir a letra da posição.
 */
export function aoLadoDoJogador(p: Ponto, jogadores: Jogador[]): Ponto {
  const emCima = jogadores.some((j) => Math.hypot(j.x - p[0], j.y - p[1]) < RAIO_JOGADOR + 0.35);
  return emCima ? [p[0] + RAIO_JOGADOR + 0.25, p[1] + 0.55] : p;
}

/** Flip: a jogada vai para o outro lado do campo, como num espelho. */
export function espelharDesenho(d: Desenho, largura: number): Desenho {
  const x = (v: number) => arredondar(Math.min(Math.max(largura - v, -5), 60));
  return {
    ...d,
    jogadores: d.jogadores.map((j) => ({ ...j, x: x(j.x) })),
    tracos: d.tracos.map((t) => ({ ...t, pontos: t.pontos.map(([px, py]): Ponto => [x(px), py]) })),
    ...(d.notas ? { notas: d.notas.map((n) => ({ ...n, x: x(n.x), ponta: n.ponta && [x(n.ponta[0]), n.ponta[1]] })) } : {}),
  };
}

/** Identificador curto para jogadores e traços. */
export function novoId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
}
