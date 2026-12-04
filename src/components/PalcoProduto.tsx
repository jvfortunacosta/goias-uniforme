"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import gsap from "gsap";

// Palco da página do produto: a camisa fica pendurada num cabide, numa barra
// no alto, e balança como pêndulo. Ao trocar a cor, a camisa atual desliza
// pela barra para fora, o fundo muda de cor, a palavra gigante troca e a nova
// camisa chega deslizando do outro lado e balança até parar.
//
// A cor escolhida vem de fora (ProdutoVitrine), para o palco e o formulário
// andarem juntos. O GSAP mexe direto nos elementos, por isso os estilos
// iniciais em linha nunca mudam entre renderizações.

export type VariantePalco = {
  id: string;
  /** Nome exato da cor no banco (o mesmo do formulário). */
  cor: string;
  nomeCor: string;
  amostra: string;
  imagem: string;
  alt: string;
  fundo: string;
  palavra: string;
};

const useLayoutEffectSeguro = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Física do pêndulo (ângulo em radianos, tempo em segundos). Camisa maior que
// a da arara, então balança um pouco mais devagar.
const RIGIDEZ = 9;
const AMORTECIMENTO = 1;
const COMPRIMENTO = 1700;
const ANGULO_MAX = 0.26;
const VELOCIDADE_MAX = 2.2;
const EMPURRAO_MOUSE = 0.0025;
const EMPURRAO_MAX = 0.8;
const QTD_PARTICULAS = 14;

// Gancho do cabide (mesmo desenho da arara, 40% maior). O pêndulo gira em
// volta do ponto onde o gancho encosta na barra.
const ESCALA_GANCHO = 1.4;
const PIVO_Y = 14 * ESCALA_GANCHO;

export function PalcoProduto({
  variantes,
  ativo,
  onEscolher,
}: {
  variantes: VariantePalco[];
  ativo: number;
  onEscolher: (indice: number) => void;
}) {
  const gradienteId = useId().replace(/:/g, "");
  const palcoRef = useRef<HTMLDivElement>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const particulasRef = useRef<HTMLDivElement>(null);
  const carrinhosRef = useRef<(HTMLDivElement | null)[]>([]);
  const pendulosRef = useRef<(HTMLDivElement | null)[]>([]);
  const imagensRef = useRef<(HTMLImageElement | null)[]>([]);
  const palavrasRef = useRef<(HTMLParagraphElement | null)[]>([]);
  const toqueRef = useRef<{ x: number; y: number } | null>(null);

  // Índice inicial (só o primeiro valor importa: depois quem manda é o GSAP).
  const inicialRef = useRef(ativo);
  const irParaRef = useRef<(indice: number) => void>(() => {});
  const escolherRef = useRef(onEscolher);
  escolherRef.current = onEscolher;
  const total = variantes.length;

  useLayoutEffectSeguro(() => {
    if (!palcoRef.current) return;
    const palco: HTMLDivElement = palcoRef.current;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const carrinhos = variantes.map((_, i) => carrinhosRef.current[i]) as HTMLDivElement[];
    const pendulos = variantes.map((_, i) => pendulosRef.current[i]) as HTMLDivElement[];
    const imagens = variantes.map((_, i) => imagensRef.current[i]).filter(Boolean) as HTMLImageElement[];
    const particulas = Array.from(particulasRef.current?.children ?? []) as HTMLElement[];
    const letras = (i: number) =>
      Array.from(palavrasRef.current[i]?.querySelectorAll<HTMLElement>("[data-letra]") ?? []);

    let atual = Math.min(Math.max(inicialRef.current, 0), total - 1);
    let pendente: number | null = null;
    let animando = false;
    let pronto = false;
    let entrou = false;
    let cancelado = false;
    let naTela = false;

    const estados = variantes.map((_, i) => ({
      angulo: 0,
      velocidade: 0,
      xAnterior: null as number | null,
      vAnterior: 0,
      aceleracao: 0,
      fase: i * 1.7,
      ativo: false,
    }));
    const zerar = (i: number) => {
      const e = estados[i];
      e.angulo = 0;
      e.velocidade = 0;
      e.xAnterior = null;
      e.vAnterior = 0;
      e.aceleracao = 0;
      if (pendulos[i]) pendulos[i].style.transform = "";
    };

    const ctx = gsap.context(() => {}, palco);

    // A cada quadro: mede quanto o cabide andou na barra e aplica isso no
    // pêndulo, mais uma brisa leve. Só as camisas visíveis são calculadas.
    const passo = (tempo: number, deltaMs: number) => {
      const dt = Math.min(deltaMs / 1000, 1 / 30);
      if (dt <= 0) return;
      estados.forEach((e, i) => {
        const pendulo = pendulos[i];
        if (!e.ativo || !pendulo) return;
        const x = Number(gsap.getProperty(carrinhos[i], "x")) || 0;
        if (e.xAnterior !== null) {
          const v = (x - e.xAnterior) / dt;
          const a = gsap.utils.clamp(-9000, 9000, (v - e.vAnterior) / dt);
          e.aceleracao = e.aceleracao * 0.6 + a * 0.4;
          e.vAnterior = v;
        }
        e.xAnterior = x;
        const brisa = 0.1 * Math.sin(tempo * 0.8 + e.fase);
        const torque = -RIGIDEZ * e.angulo - AMORTECIMENTO * e.velocidade + e.aceleracao / COMPRIMENTO + brisa;
        e.velocidade = gsap.utils.clamp(-VELOCIDADE_MAX, VELOCIDADE_MAX, e.velocidade + torque * dt);
        e.angulo = gsap.utils.clamp(-ANGULO_MAX, ANGULO_MAX, e.angulo + e.velocidade * dt);
        pendulo.style.transform = `rotate(${(e.angulo * 180) / Math.PI}deg)`;
      });
    };

    let rodando = false;
    const ligar = (sim: boolean) => {
      if (reduzido || sim === rodando) return;
      rodando = sim;
      if (sim) {
        estados.forEach((e) => (e.xAnterior = null));
        gsap.ticker.add(passo);
      } else {
        gsap.ticker.remove(passo);
      }
    };
    const atualizarLoop = () => ligar(entrou && naTela && !document.hidden);

    // Respingos que saem do meio da camisa e somem.
    function explodir() {
      const tl = gsap.timeline();
      const largura = palco.offsetWidth;
      const altura = palco.offsetHeight;
      particulas.forEach((p) => {
        const angulo = gsap.utils.random(0, Math.PI * 2);
        const fator = gsap.utils.random(0.75, 1.2);
        tl.fromTo(
          p,
          { x: 0, y: 0, opacity: 1, scale: gsap.utils.random(0.6, 1.2), rotation: (angulo * 180) / Math.PI },
          {
            x: Math.cos(angulo) * largura * 0.42 * fator,
            y: Math.sin(angulo) * altura * 0.32 * fator,
            scale: 0.35,
            duration: gsap.utils.random(0.6, 0.9),
            ease: "expo.out",
            // Sem isso os respingos aparecem no meio assim que a troca começa.
            immediateRender: false,
          },
          0,
        ).to(p, { opacity: 0, duration: 0.4, ease: "power1.in" }, gsap.utils.random(0.2, 0.4));
      });
      return tl;
    }

    function terminou() {
      animando = false;
      if (pendente !== null && pendente !== atual) {
        const proximo = pendente;
        pendente = null;
        trocar(proximo);
      } else {
        pendente = null;
      }
    }

    function entrada() {
      entrou = true;
      animando = true;
      const largura = palco.offsetWidth;
      estados[atual].ativo = true;
      ctx.add(() => {
        gsap.set(palco, { backgroundColor: variantes[atual].fundo });
        const tl = gsap.timeline({ onComplete: terminou });
        if (reduzido) {
          gsap.set(carrinhos[atual], { x: 0 });
          tl.to([carrinhos[atual], ...letras(atual)], { opacity: 1, duration: 0.5 });
          return;
        }
        tl.fromTo(
          barraRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.7, ease: "power3.out", transformOrigin: "right center" },
          0,
        )
          .fromTo(
            letras(atual),
            { yPercent: 60, scale: 1.3, opacity: 0 },
            { yPercent: 0, scale: 1, opacity: 1, stagger: 0.05, duration: 0.6, ease: "power3.out" },
            0.1,
          )
          .fromTo(
            carrinhos[atual],
            { x: largura, opacity: 1 },
            { x: 0, duration: 1.2, ease: "power3.out" },
            0.25,
          )
          .add(explodir(), 0.95);
      });
      zerar(atual);
      atualizarLoop();
    }

    function trocar(para: number) {
      if (para < 0 || para >= total) return;
      // Antes da entrada nada aparece: só guarda a cor para entrar com ela.
      if (!entrou) {
        atual = para;
        gsap.set(palco, { backgroundColor: variantes[para].fundo });
        return;
      }
      if (animando) {
        pendente = para;
        return;
      }
      if (para === atual) return;

      const de = atual;
      atual = para;
      animando = true;
      const largura = palco.offsetWidth;
      const sentido = para > de ? 1 : -1;
      const variante = variantes[para];

      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: terminou });

        if (reduzido) {
          gsap.set(carrinhos[para], { x: 0 });
          tl.to(carrinhos[de], { opacity: 0, duration: 0.35 }, 0)
            .to(letras(de), { opacity: 0, duration: 0.35 }, 0)
            .to(palco, { backgroundColor: variante.fundo, duration: 0.45 }, 0)
            .to(carrinhos[para], { opacity: 1, duration: 0.35 }, 0.2)
            .to(letras(para), { opacity: 1, duration: 0.35 }, 0.2);
          return;
        }

        estados[para].ativo = true;
        tl.to(carrinhos[de], { x: -sentido * largura, duration: 0.55, ease: "power2.in" }, 0)
          .add(() => {
            gsap.set(carrinhos[de], { opacity: 0 });
            estados[de].ativo = false;
            zerar(de);
          }, 0.55)
          .to(letras(de), { yPercent: -60, opacity: 0, stagger: 0.03, duration: 0.28, ease: "power2.in" }, 0)
          .to(palco, { backgroundColor: variante.fundo, duration: 0.6, ease: "power1.inOut" }, 0.15)
          .fromTo(
            letras(para),
            { yPercent: 60, scale: 1.3, opacity: 0 },
            { yPercent: 0, scale: 1, opacity: 1, stagger: 0.045, duration: 0.45, ease: "power3.out" },
            0.35,
          )
          .fromTo(
            carrinhos[para],
            { x: sentido * largura, opacity: 1 },
            { x: 0, duration: 1.05, ease: "power3.out" },
            0.3,
          )
          .add(explodir(), 0.85);
      });
      // O fromTo já pôs a camisa nova fora do palco: não conta esse pulo
      // como movimento do cabide.
      zerar(para);
    }
    irParaRef.current = trocar;

    // Passar o mouse empurra a camisa na direção do movimento.
    const aoMoverMouse = (ev: PointerEvent) => {
      if (reduzido || ev.pointerType !== "mouse" || !ev.movementX) return;
      const alvo = (ev.target as Element | null)?.closest<HTMLElement>("[data-cabide]");
      const e = alvo ? estados[Number(alvo.dataset.cabide)] : undefined;
      if (!e?.ativo) return;
      e.velocidade = gsap.utils.clamp(-EMPURRAO_MAX, EMPURRAO_MAX, e.velocidade - ev.movementX * EMPURRAO_MOUSE);
    };

    // Arrastar para o lado no celular troca a cor.
    const aoTocar = (ev: TouchEvent) => {
      const t = ev.touches[0];
      toqueRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const aoSoltar = (ev: TouchEvent) => {
      const inicio = toqueRef.current;
      const t = ev.changedTouches[0];
      toqueRef.current = null;
      if (!inicio || !t || total < 2) return;
      const dx = t.clientX - inicio.x;
      const dy = t.clientY - inicio.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      const base = pendente ?? atual;
      escolherRef.current(dx < 0 ? (base + 1) % total : (base - 1 + total) % total);
    };

    // Só começa com todas as imagens carregadas e decodificadas.
    const carregar = (img: HTMLImageElement) =>
      (img.complete
        ? Promise.resolve()
        : new Promise<void>((ok) => {
            img.addEventListener("load", () => ok(), { once: true });
            img.addEventListener("error", () => ok(), { once: true });
          })
      ).then(() => img.decode().catch(() => {}));

    Promise.all(imagens.map(carregar)).then(() => {
      if (cancelado) return;
      pronto = true;
      if (naTela && !entrou) entrada();
    });

    const observador = new IntersectionObserver(
      ([registro]) => {
        naTela = registro.isIntersecting;
        if (naTela && pronto && !entrou) entrada();
        atualizarLoop();
      },
      { threshold: 0.2 },
    );
    observador.observe(palco);

    document.addEventListener("visibilitychange", atualizarLoop);
    palco.addEventListener("pointermove", aoMoverMouse);
    palco.addEventListener("touchstart", aoTocar, { passive: true });
    palco.addEventListener("touchend", aoSoltar, { passive: true });

    return () => {
      cancelado = true;
      irParaRef.current = () => {};
      observador.disconnect();
      document.removeEventListener("visibilitychange", atualizarLoop);
      palco.removeEventListener("pointermove", aoMoverMouse);
      palco.removeEventListener("touchstart", aoTocar);
      palco.removeEventListener("touchend", aoSoltar);
      ligar(false);
      ctx.revert();
    };
  }, [variantes, total]);

  // A cor mudou lá fora (formulário ou bolinhas): anima a troca.
  useEffect(() => {
    irParaRef.current(ativo);
  }, [ativo]);

  const variante = variantes[ativo] ?? variantes[0];

  return (
    <div
      ref={palcoRef}
      className="relative isolate h-[min(128vw,72svh)] min-h-[440px] overflow-hidden text-white [container-type:inline-size] lg:h-[calc(100svh-7rem)] lg:max-h-[860px] lg:min-h-[580px] lg:rounded-3xl"
      style={{ backgroundColor: variantes[inicialRef.current]?.fundo ?? variantes[0].fundo }}
    >
      {/* Luz de vitrine vindo de cima */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% 30%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.05) 50%, rgba(255,255,255,0) 78%)",
        }}
      />

      {/* Palavra gigante atrás da camisa */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid select-none place-items-center pt-[6%]"
      >
        {variantes.map((v, i) => (
          <p
            key={v.id}
            ref={(el) => {
              palavrasRef.current[i] = el;
            }}
            className="col-start-1 row-start-1 whitespace-nowrap font-display uppercase leading-[0.8] tracking-[-0.02em] text-white"
            // A palavra ocupa a largura do palco, seja HOME ou VERDE.
            style={{ fontSize: `min(48cqw, ${(104 / (Array.from(v.palavra).length * 0.55)).toFixed(1)}cqw)` }}
          >
            {Array.from(v.palavra).map((letra, j) => (
              <span key={j} data-letra className="inline-block will-change-transform" style={{ opacity: 0 }}>
                {letra}
              </span>
            ))}
          </p>
        ))}
      </div>

      {/* Barra cromada presa no teto por dois suportes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-[29px] h-[14px] sm:inset-x-8">
        <span className="absolute -top-[29px] left-6 h-[36px] w-2 rounded-sm bg-[#4b5250]" />
        <span className="absolute -top-[29px] right-6 h-[36px] w-2 rounded-sm bg-[#4b5250]" />
        <div
          ref={barraRef}
          className="relative h-full w-full rounded-full shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
          style={{
            background: "linear-gradient(180deg, #f4f6f5 0%, #c4cbc8 30%, #6f7875 60%, #9aa39f 80%, #d6dcd9 100%)",
          }}
        />
      </div>

      {/* Respingos (saem do meio da camisa) */}
      <div ref={particulasRef} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[48%] h-0 w-0">
        {Array.from({ length: QTD_PARTICULAS }, (_, i) => {
          const risco = i % 3 === 0;
          const tamanho = 4 + ((i * 5) % 6);
          const largura = risco ? tamanho * 3 : tamanho;
          const altura = risco ? Math.max(2, Math.round(tamanho / 2)) : tamanho;
          return (
            <span
              key={i}
              className="absolute rounded-full bg-white"
              style={{ width: largura, height: altura, marginLeft: -largura / 2, marginTop: -altura / 2, opacity: 0 }}
            />
          );
        })}
      </div>

      {/* Uma camisa por cor. Só a escolhida fica visível. */}
      {variantes.map((v, i) => (
        <div
          key={v.id}
          ref={(el) => {
            carrinhosRef.current[i] = el;
          }}
          className="absolute inset-x-0 bottom-24 flex justify-center will-change-transform"
          style={{ top: 36 - PIVO_Y, opacity: 0 }}
        >
          <div
            ref={(el) => {
              pendulosRef.current[i] = el;
            }}
            data-cabide={i}
            className="relative h-full w-[84%] max-w-[560px]"
            style={{ transformOrigin: `50% ${PIVO_Y}px` }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 44 70"
              className="absolute left-1/2 top-0 -translate-x-1/2"
              style={{ width: 44 * ESCALA_GANCHO, height: 70 * ESCALA_GANCHO }}
            >
              <defs>
                <linearGradient id={`${gradienteId}-${i}`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#8d9692" />
                  <stop offset="45%" stopColor="#f2f5f4" />
                  <stop offset="100%" stopColor="#7c8582" />
                </linearGradient>
              </defs>
              <path
                d="M22 70 V34 C22 28 31 27 31 16 A9 9 0 1 0 13 14"
                fill="none"
                stroke={`url(#${gradienteId}-${i})`}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={(el) => {
                imagensRef.current[i] = el;
              }}
              src={v.imagem}
              alt={i === ativo ? v.alt : ""}
              aria-hidden={i === ativo ? undefined : true}
              loading="eager"
              decoding="async"
              draggable={false}
              className="absolute inset-x-0 bottom-0 w-full select-none object-contain object-top drop-shadow-[0_30px_26px_rgba(0,0,0,0.5)]"
              style={{ top: 52 * ESCALA_GANCHO, height: `calc(100% - ${52 * ESCALA_GANCHO}px)` }}
            />
          </div>
        </div>
      ))}

      {/* Cor atual e bolinhas para trocar */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex h-20 items-center justify-between gap-4 px-5 sm:px-8">
        <p className="font-heading text-xs font-semibold uppercase tracking-[0.25em] text-white/85">
          Cor <span className="font-bold text-white">{variante.nomeCor}</span>
        </p>
        {total > 1 && (
          <div role="group" aria-label="Ver em outra cor" className="flex items-center gap-2">
            {variantes.map((v, i) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onEscolher(i)}
                aria-label={`Ver na cor ${v.nomeCor}`}
                aria-pressed={i === ativo}
                className={`rounded-full border-2 p-1 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  i === ativo ? "border-white" : "border-transparent hover:border-white/50"
                }`}
              >
                <span
                  className="block h-6 w-6 rounded-full ring-1 ring-inset ring-black/20"
                  style={{ backgroundColor: v.amostra }}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
