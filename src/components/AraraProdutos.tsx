"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import type { Promocao } from "@/lib/promocao";
import { PrecoProduto, SeloPromocao } from "@/components/PrecoProduto";

// Arara da loja: as camisas ficam penduradas em cabides numa barra e balançam
// como pêndulos. Elas entram deslizando pela barra, reagem ao mouse passando
// por cima e, no celular, balançam quando a arara é arrastada para o lado.

export type ItemArara = {
  id: string;
  imagem: string;
  nome: string;
  cor: string;
  href: string;
  precoCents: number;
  promocao: Promocao | null;
};

// Física do pêndulo (ângulo em radianos, tempo em segundos).
const RIGIDEZ = 13; // puxa de volta para o centro (período de ~1,7 s)
const AMORTECIMENTO = 1.1; // quanto o balanço perde por segundo
const COMPRIMENTO = 1400; // px: quanto maior, menos a aceleração da barra inclina a camisa
const ANGULO_MAX = 0.4;
const VELOCIDADE_MAX = 2.5;
const EMPURRAO_MOUSE = 0.003; // rad/s por pixel de mouse
const EMPURRAO_MAX = 0.9;

export function AraraProdutos({ itens }: { itens: ItemArara[] }) {
  const gradienteId = useId().replace(/:/g, "");
  const secaoRef = useRef<HTMLElement>(null);
  const trilhoRef = useRef<HTMLDivElement>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const itensRef = useRef<(HTMLLIElement | null)[]>([]);
  const pendulosRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const secao = secaoRef.current;
    const trilho = trilhoRef.current;
    if (!secao || !trilho) return;

    const lis = itens.map((_, i) => itensRef.current[i]).filter(Boolean) as HTMLLIElement[];
    const pendulos = itens.map((_, i) => pendulosRef.current[i]);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduzido) {
      gsap.set(lis, { opacity: 1 });
      return;
    }

    const estados = itens.map((_, i) => ({
      angulo: 0,
      velocidade: 0,
      xAnterior: null as number | null,
      vAnterior: 0,
      aceleracao: 0,
      fase: i * 1.7,
    }));

    // A cada quadro: mede quanto o cabide andou na tela (entrada ou rolagem
    // da arara) e aplica isso no pêndulo, mais uma brisa bem leve.
    const passo = (tempo: number, deltaMs: number) => {
      const dt = Math.min(deltaMs / 1000, 1 / 30);
      if (dt <= 0) return;
      const posicoes = lis.map(
        (li) => li.offsetLeft - trilho.scrollLeft + (Number(gsap.getProperty(li, "x")) || 0),
      );
      posicoes.forEach((x, i) => {
        const e = estados[i];
        const pendulo = pendulos[i];
        if (!pendulo) return;
        if (e.xAnterior !== null) {
          const v = (x - e.xAnterior) / dt;
          const a = gsap.utils.clamp(-8000, 8000, (v - e.vAnterior) / dt);
          e.aceleracao = e.aceleracao * 0.6 + a * 0.4;
          e.vAnterior = v;
        }
        e.xAnterior = x;
        const brisa = 0.12 * Math.sin(tempo * 0.9 + e.fase);
        const torque = -RIGIDEZ * e.angulo - AMORTECIMENTO * e.velocidade + e.aceleracao / COMPRIMENTO + brisa;
        e.velocidade = gsap.utils.clamp(-VELOCIDADE_MAX, VELOCIDADE_MAX, e.velocidade + torque * dt);
        e.angulo = gsap.utils.clamp(-ANGULO_MAX, ANGULO_MAX, e.angulo + e.velocidade * dt);
        pendulo.style.transform = `rotate(${(e.angulo * 180) / Math.PI}deg)`;
      });
    };

    let rodando = false;
    const ligar = (sim: boolean) => {
      if (sim === rodando) return;
      rodando = sim;
      if (sim) {
        estados.forEach((e) => (e.xAnterior = null));
        gsap.ticker.add(passo);
      } else {
        gsap.ticker.remove(passo);
      }
    };

    // Passar o mouse empurra a camisa na direção do movimento.
    const aoMoverMouse = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || !ev.movementX) return;
      const alvo = (ev.target as Element | null)?.closest<HTMLElement>("[data-arara-item]");
      const i = alvo ? Number(alvo.dataset.araraItem) : -1;
      const e = estados[i];
      if (!e) return;
      e.velocidade = gsap.utils.clamp(-EMPURRAO_MAX, EMPURRAO_MAX, e.velocidade - ev.movementX * EMPURRAO_MOUSE);
    };
    trilho.addEventListener("pointermove", aoMoverMouse);

    let entrou = false;
    const ctx = gsap.context(() => {}, secao);
    const entrada = () => {
      entrou = true;
      ctx.add(() => {
        gsap.fromTo(
          barraRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.8, ease: "power3.out", transformOrigin: "left center" },
        );
        gsap.fromTo(
          lis,
          { x: () => gsap.utils.clamp(360, 700, window.innerWidth * 0.6), opacity: 0 },
          { x: 0, opacity: 1, duration: 1.3, ease: "power2.out", stagger: 0.12, delay: 0.25 },
        );
      });
    };

    const observador = new IntersectionObserver(
      ([registro]) => {
        if (registro.isIntersecting && !entrou) entrada();
        ligar(registro.isIntersecting && !document.hidden);
      },
      { threshold: 0.35 },
    );
    // Observa a própria arara (não o título), para a entrada acontecer na tela.
    observador.observe(trilho);

    const aoMudarAba = () => {
      if (document.hidden) ligar(false);
      else if (entrou) ligar(true);
    };
    document.addEventListener("visibilitychange", aoMudarAba);

    return () => {
      observador.disconnect();
      document.removeEventListener("visibilitychange", aoMudarAba);
      trilho.removeEventListener("pointermove", aoMoverMouse);
      ligar(false);
      ctx.revert();
    };
  }, [itens]);

  return (
    <section
      ref={secaoRef}
      aria-labelledby="arara-titulo"
      className="relative overflow-hidden bg-gradient-to-b from-forest-800 to-[#0B1A12] text-white"
    >
      {/* Luz de vitrine vindo de cima */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 18%, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 50%, rgba(255,255,255,0) 75%)",
        }}
      />

      <div className="relative mx-auto max-w-5xl px-4 pt-12 sm:pt-16">
        <p className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-pitch">Catálogo</p>
        <h2 id="arara-titulo" className="mt-2 font-display text-4xl uppercase leading-none sm:text-5xl">
          Escolha a sua
        </h2>
        <p className="mt-3 text-sm text-white/70 lg:hidden">Arraste a arara para ver todas as camisas.</p>
      </div>

      <div
        ref={trilhoRef}
        className="relative mt-8 snap-x snap-mandatory overflow-x-auto overscroll-x-contain pb-14 [scrollbar-width:none] sm:mt-10 lg:overflow-x-visible [&::-webkit-scrollbar]:hidden"
      >
        <div className="relative mx-auto w-max min-w-full px-[18vw] sm:px-10 lg:px-4">
          {/* Barra da arara, com os suportes nas pontas */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-2 h-3 sm:inset-x-4">
            <div
              ref={barraRef}
              className="h-full w-full rounded-full shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
              style={{
                background:
                  "linear-gradient(180deg, #f4f6f5 0%, #c4cbc8 30%, #6f7875 60%, #9aa39f 80%, #d6dcd9 100%)",
              }}
            />
            <span className="absolute -top-3 left-0 h-9 w-2 rounded-sm bg-[#4b5250]" />
            <span className="absolute -top-3 right-0 h-9 w-2 rounded-sm bg-[#4b5250]" />
          </div>

          <ul className="relative flex justify-center gap-6 sm:gap-10 lg:gap-8 xl:gap-10">
            {itens.map((item, i) => (
              <li
                key={item.id}
                ref={(el) => {
                  itensRef.current[i] = el;
                }}
                data-arara-item={i}
                className="w-[64vw] max-w-[260px] shrink-0 snap-center sm:w-[230px] lg:w-[220px] xl:w-[250px]"
                style={{ opacity: 0 }}
              >
                <Link
                  href={item.href}
                  className="group block rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch"
                >
                  {/* O pêndulo gira em volta do ponto onde o gancho encosta na barra */}
                  <div
                    ref={(el) => {
                      pendulosRef.current[i] = el;
                    }}
                    className="relative h-[340px] will-change-transform sm:h-[360px] lg:h-[350px] xl:h-[380px]"
                    style={{ transformOrigin: "50% 14px" }}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 44 70"
                      className="absolute left-1/2 top-0 h-[70px] w-[44px] -translate-x-1/2"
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
                      src={item.imagem}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="absolute inset-x-0 bottom-0 top-[52px] h-[calc(100%-52px)] w-full select-none object-contain object-top drop-shadow-[0_26px_22px_rgba(0,0,0,0.5)] transition-transform duration-300 group-hover:scale-[1.03]"
                      style={{ transformOrigin: "50% 0" }}
                    />
                  </div>

                  <div className="mt-5 text-center">
                    {item.promocao && <SeloPromocao promocao={item.promocao} className="mb-2" />}
                    <h3 className="font-heading text-sm font-bold uppercase tracking-wide">{item.nome}</h3>
                    <p className="mt-0.5 font-heading text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
                      {item.cor}
                    </p>
                    <PrecoProduto
                      precoCents={item.precoCents}
                      promocao={item.promocao}
                      escuro
                      className="mt-2"
                    />
                    <p
                      aria-hidden="true"
                      className="mt-2 text-sm font-medium text-pitch opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      Ver produto →
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
