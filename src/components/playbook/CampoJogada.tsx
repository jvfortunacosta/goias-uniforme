import {
  alturaDoCampo,
  CAMPOS,
  CORES,
  RAIO_JOGADOR,
  type Desenho,
  type Jogador,
  type Modalidade,
  type Ponto,
  type Traco,
} from "@/lib/playbook";
import {
  barraDeBloqueio,
  caminhoCurvo,
  caminhoReto,
  direcaoFinal,
  pontaDeSeta,
  recuarFim,
  zigueZague,
} from "@/lib/playbookGeometria";

// Desenho da jogada em SVG, sem estado: serve à prancheta, às miniaturas da
// lista e à imagem para mandar no grupo. Medidas em jardas (viewBox).

const FONTE = "Arial, Helvetica, sans-serif";
const FUNDO = "#f4f8f3";
const LINHA_CAMPO = "#c3d3c7";
const NUMERO_CAMPO = "#8aa394";
const SCRIMMAGE = "#2f6fd6";
const ESPESSURA = 0.24;
const SETA = 1.15;

export type Selecao = { tipo: "jogador" | "traco"; id: string } | null;

function paraTela(frente: number, [x, y]: Ponto): Ponto {
  return [x, frente - y];
}

function MarcasDoCampo({ modalidade }: { modalidade: Modalidade }) {
  const campo = CAMPOS[modalidade];
  const altura = alturaDoCampo(campo);
  const linhas: React.ReactNode[] = [];
  for (let jardas = -Math.floor(campo.atras / 5) * 5; jardas <= campo.frente; jardas += 5) {
    if (jardas === 0) continue;
    const y = campo.frente - jardas;
    linhas.push(
      <line key={`l${jardas}`} x1={0} x2={campo.largura} y1={y} y2={y} stroke={LINHA_CAMPO} strokeWidth={0.1} />,
      <text
        key={`n${jardas}`}
        x={0.5}
        y={y - 0.35}
        fontSize={0.95}
        fill={NUMERO_CAMPO}
        fontFamily={FONTE}
        fontWeight={700}
      >
        {Math.abs(jardas)}
      </text>
    );
  }
  const marcas: React.ReactNode[] = [];
  for (let jardas = -campo.atras + 1; jardas < campo.frente; jardas++) {
    if (jardas % 5 === 0) continue;
    const y = campo.frente - jardas;
    marcas.push(
      <line key={`e${jardas}`} x1={0} x2={0.6} y1={y} y2={y} />,
      <line key={`d${jardas}`} x1={campo.largura - 0.6} x2={campo.largura} y1={y} y2={y} />,
      ...campo.hashes.map((h) => <line key={`h${h}${jardas}`} x1={h - 0.35} x2={h + 0.35} y1={y} y2={y} />)
    );
  }
  return (
    <g>
      <rect x={0} y={0} width={campo.largura} height={altura} fill={FUNDO} />
      {linhas}
      <g stroke={LINHA_CAMPO} strokeWidth={0.1}>
        {marcas}
      </g>
      <line
        x1={0}
        x2={campo.largura}
        y1={campo.frente}
        y2={campo.frente}
        stroke={SCRIMMAGE}
        strokeWidth={0.16}
        strokeOpacity={0.75}
      />
    </g>
  );
}

export function TracoSvg({ traco, frente, fantasma = false }: { traco: Traco; frente: number; fantasma?: boolean }) {
  const cor = CORES[traco.cor];
  const pontos = traco.pontos.map((p) => paraTela(frente, p));
  if (pontos.length < 2) return null;
  const fim = pontos[pontos.length - 1];
  const direcao = direcaoFinal(pontos);
  const linha = { fill: "none", stroke: cor, strokeWidth: ESPESSURA, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const opacidade = fantasma ? 0.55 : 1;

  if (traco.tipo === "bloqueio") {
    const [a, b] = barraDeBloqueio(fim, direcao, 1.3);
    return (
      <g opacity={opacidade}>
        <path d={traco.curva ? caminhoCurvo(pontos) : caminhoReto(pontos)} {...linha} />
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...linha} strokeWidth={ESPESSURA * 1.2} />
      </g>
    );
  }

  if (traco.tipo === "zona") {
    return (
      <g opacity={opacidade}>
        <path
          d={traco.curva ? caminhoCurvo(pontos) : caminhoReto(pontos)}
          {...linha}
          strokeDasharray="0.55 0.45"
        />
        <ellipse
          cx={fim[0]}
          cy={fim[1]}
          rx={2.6}
          ry={1.6}
          fill={cor}
          fillOpacity={0.14}
          stroke={cor}
          strokeWidth={ESPESSURA * 0.8}
          strokeDasharray="0.55 0.45"
        />
      </g>
    );
  }

  const seta = pontaDeSeta(fim, direcao, SETA);
  const corpo = recuarFim(pontos, SETA * 0.7);
  let d: string;
  if (traco.tipo === "motion") d = caminhoReto(zigueZague(corpo, 0.38, 0.95, 1.2));
  else d = traco.curva ? caminhoCurvo(corpo) : caminhoReto(corpo);
  return (
    <g opacity={opacidade}>
      <path d={d} {...linha} strokeDasharray={traco.tipo === "opcao" ? "0.7 0.5" : undefined} />
      <polygon points={seta.map((p) => p.join(",")).join(" ")} fill={cor} />
    </g>
  );
}

function tamanhoDoRotulo(rotulo: string) {
  if (rotulo.length <= 1) return 1.15;
  if (rotulo.length === 2) return 0.92;
  return 0.7;
}

function JogadorSvg({ jogador, frente }: { jogador: Jogador; frente: number }) {
  const [x, y] = paraTela(frente, [jogador.x, jogador.y]);
  const cor = CORES[jogador.cor];
  const ataque = jogador.lado === "ataque";
  const r = RAIO_JOGADOR;
  const texto = (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontFamily={FONTE}
      fontWeight={700}
      fontSize={tamanhoDoRotulo(jogador.rotulo)}
      fill={ataque ? "#ffffff" : cor}
    >
      {jogador.rotulo}
    </text>
  );
  // O center vai num quadrado, como nos playbooks.
  const quadrado = ataque && jogador.rotulo.toUpperCase() === "C";
  return (
    <g>
      {quadrado ? (
        <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={0.15} fill={cor} stroke="#ffffff" strokeWidth={0.12} />
      ) : (
        <circle
          cx={x}
          cy={y}
          r={r}
          fill={ataque ? cor : "#ffffff"}
          stroke={ataque ? "#ffffff" : cor}
          strokeWidth={ataque ? 0.12 : 0.22}
        />
      )}
      {texto}
    </g>
  );
}

function MiraSvg({ ponto, largura, altura, frente }: { ponto: Ponto; largura: number; altura: number; frente: number }) {
  const [x, y] = paraTela(frente, ponto);
  const jardas = Number(Math.abs(ponto[1]).toFixed(1)).toLocaleString("pt-BR");
  const naDireita = x > largura - 5;
  return (
    <g data-ui="" pointerEvents="none">
      <g stroke="#56625b" strokeWidth={0.08} strokeOpacity={0.8}>
        <line x1={x} x2={x} y1={0} y2={altura} />
        <line x1={0} x2={largura} y1={y} y2={y} />
      </g>
      <text
        x={naDireita ? x - 0.6 : x + 0.6}
        y={y < 2 ? y + 1.6 : y - 0.6}
        textAnchor={naDireita ? "end" : "start"}
        fontSize={1.1}
        fontWeight={700}
        fontFamily={FONTE}
        fill="#14201a"
        stroke={FUNDO}
        strokeWidth={0.3}
        paintOrder="stroke"
      >
        {jardas} jd{ponto[1] < 0 ? " atrás" : ""}
      </text>
    </g>
  );
}

export function CampoJogada({
  modalidade,
  desenho,
  selecao = null,
  rascunho = null,
  mira = null,
  atenuarTracos = false,
  titulo,
  className,
  ref,
  ...resto
}: {
  modalidade: Modalidade;
  desenho: Desenho;
  selecao?: Selecao;
  /** Traço sendo desenhado agora, ainda sem soltar o dedo. */
  rascunho?: Traco | null;
  /** Cruz da grade, no ponto onde o próximo toque vai cair. */
  mira?: Ponto | null;
  /** Traços mais claros, para os jogadores andando por cima aparecerem. */
  atenuarTracos?: boolean;
  /** Texto para leitor de tela. */
  titulo: string;
  className?: string;
  ref?: React.Ref<SVGSVGElement>;
} & Omit<React.SVGProps<SVGSVGElement>, "ref">) {
  const campo = CAMPOS[modalidade];
  const altura = alturaDoCampo(campo);
  const selecionado =
    selecao?.tipo === "jogador" ? desenho.jogadores.find((j) => j.id === selecao.id) : undefined;
  const tracoSelecionado =
    selecao?.tipo === "traco" ? desenho.tracos.find((t) => t.id === selecao.id) : undefined;

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${Number(campo.largura.toFixed(3))} ${altura}`}
      role="img"
      aria-label={titulo}
      className={className}
      {...resto}
    >
      <MarcasDoCampo modalidade={modalidade} />
      {tracoSelecionado && (
        <path
          data-ui=""
          d={caminhoReto(tracoSelecionado.pontos.map((p) => paraTela(campo.frente, p)))}
          fill="none"
          stroke="#f5b400"
          strokeOpacity={0.45}
          strokeWidth={1.1}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {desenho.tracos.map((t) => (
        <TracoSvg key={t.id} traco={t} frente={campo.frente} fantasma={atenuarTracos} />
      ))}
      {rascunho && <TracoSvg traco={rascunho} frente={campo.frente} fantasma />}
      {desenho.jogadores.map((j) => (
        <JogadorSvg key={j.id} jogador={j} frente={campo.frente} />
      ))}
      {mira && <MiraSvg ponto={mira} largura={campo.largura} altura={altura} frente={campo.frente} />}
      {selecionado && (
        <circle
          data-ui=""
          cx={selecionado.x}
          cy={campo.frente - selecionado.y}
          r={RAIO_JOGADOR + 0.45}
          fill="none"
          stroke="#f5b400"
          strokeWidth={0.3}
        />
      )}
    </svg>
  );
}
