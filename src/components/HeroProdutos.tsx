"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { SLIDES_HERO, hrefSlide, type SlideHero } from "@/lib/heroProdutos";

// Hero da home com troca animada de produto: o fundo muda de cor, uma palavra
// gigante aparece atrás e a camisa entra com um pulo. Os slides ficam em
// src/lib/heroProdutos.ts.
//
// O React cuida do texto, do contador e dos botões. A animação (produto,
// palavra, fundo e partículas) é feita pelo GSAP direto nos elementos, por
// isso os estilos iniciais em linha nunca mudam entre renderizações.

const useLayoutEffectSeguro = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const AUTOPLAY_SEGUNDOS = 5;
const QTD_PARTICULAS = 14;
const INCLINACAO = -8;

const doisDigitos = (n: number) => String(n).padStart(2, "0");

export function HeroProdutos({ slides = SLIDES_HERO }: { slides?: SlideHero[] }) {
  const total = slides.length;
  const [ativo, setAtivo] = useState(0);
  const [anuncio, setAnuncio] = useState("");

  const secaoRef = useRef<HTMLElement>(null);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const flutuaRef = useRef<HTMLDivElement>(null);
  const sombraRef = useRef<HTMLDivElement>(null);
  const textoRef = useRef<HTMLDivElement>(null);
  const particulasRef = useRef<HTMLDivElement>(null);
  const produtosRef = useRef<(HTMLImageElement | null)[]>([]);
  const palavrasRef = useRef<(HTMLParagraphElement | null)[]>([]);
  const barrasRef = useRef<(HTMLSpanElement | null)[]>([]);
  const toqueRef = useRef<{ x: number; y: number } | null>(null);

  // Os botões chamam a função criada dentro do efeito, que enxerga o GSAP.
  const irParaRef = useRef<(novo: number, manual: boolean) => void>(() => {});
  const irPara = (novo: number) => irParaRef.current(novo, true);
  const anterior = () => irPara((ativo - 1 + total) % total);
  const proximo = () => irPara((ativo + 1) % total);

  useLayoutEffectSeguro(() => {
    if (!secaoRef.current || !flutuaRef.current || !textoRef.current) return;
    const secao: HTMLElement = secaoRef.current;
    const flutua: HTMLDivElement = flutuaRef.current;
    const texto: HTMLDivElement = textoRef.current;

    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const produtos = slides.map((_, i) => produtosRef.current[i]).filter(Boolean) as HTMLImageElement[];
    const particulas = Array.from(particulasRef.current?.children ?? []) as HTMLElement[];
    const letras = (i: number) =>
      Array.from(palavrasRef.current[i]?.querySelectorAll<HTMLElement>("[data-letra]") ?? []);

    let atual = 0;
    let animando = true; // bloqueado até a entrada terminar
    let pronto = false;
    let entrou = false;
    let cancelado = false;
    let autoplay: gsap.core.Tween | null = null;
    let flutuacao: gsap.core.Tween[] = [];
    const pausas = { hover: false, foco: false, aba: document.hidden, fora: true };

    const ctx = gsap.context(() => {
      gsap.set(produtos, { rotation: INCLINACAO, opacity: 0 });
    }, secao);

    function aplicarPausas() {
      const parado = pausas.hover || pausas.foco || pausas.aba || pausas.fora;
      if (autoplay) {
        if (parado) autoplay.pause();
        else autoplay.resume();
      }
      flutuacao.forEach((t) => (pausas.aba || pausas.fora ? t.pause() : t.resume()));
    }

    function iniciarAutoplay() {
      autoplay?.kill();
      if (total < 2) return;
      const barra = barrasRef.current[atual];
      ctx.add(() => {
        gsap.set(barrasRef.current.filter(Boolean), { scaleX: 0 });
        if (reduzido && barra) gsap.set(barra, { scaleX: 1 });
        const progresso = { p: 0 };
        autoplay = gsap.to(progresso, {
          p: 1,
          duration: AUTOPLAY_SEGUNDOS,
          ease: "none",
          onUpdate: () => {
            if (!reduzido && barra) gsap.set(barra, { scaleX: progresso.p });
          },
          onComplete: () => trocar((atual + 1) % total, false),
        });
      });
      aplicarPausas();
    }

    function iniciarFlutuacao() {
      if (reduzido) return;
      ctx.add(() => {
        const comum = { duration: 2.4, ease: "sine.inOut", repeat: -1, yoyo: true };
        flutuacao = [
          gsap.fromTo(flutua, { y: 8 }, { y: -8, ...comum }),
          gsap.fromTo(sombraRef.current, { scaleX: 1, opacity: 0.55 }, { scaleX: 0.84, opacity: 0.38, ...comum }),
        ];
      });
      aplicarPausas();
    }

    // Respingos que saem do centro do produto e somem.
    function explodir() {
      const tl = gsap.timeline();
      const caixa = flutua.getBoundingClientRect();
      particulas.forEach((p) => {
        const angulo = gsap.utils.random(0, Math.PI * 2);
        const fator = gsap.utils.random(0.75, 1.2);
        const dx = Math.cos(angulo) * caixa.width * 0.62 * fator;
        const dy = Math.sin(angulo) * caixa.height * 0.5 * fator;
        tl.fromTo(
          p,
          { x: 0, y: 0, opacity: 1, scale: gsap.utils.random(0.6, 1.2), rotation: (angulo * 180) / Math.PI },
          // Sem immediateRender os respingos só aparecem quando a explosão começa.
        { x: dx, y: dy, scale: 0.35, duration: gsap.utils.random(0.6, 0.9), ease: "expo.out", immediateRender: false },
          0,
        ).to(p, { opacity: 0, duration: 0.4, ease: "power1.in" }, gsap.utils.random(0.2, 0.4));
      });
      return tl;
    }

    function entrada() {
      entrou = true;
      ctx.add(() => {
        const tl = gsap.timeline({
          onComplete: () => {
            animando = false;
            iniciarAutoplay();
          },
        });
        if (reduzido) {
          tl.to([produtos[atual], ...letras(atual), texto], { opacity: 1, duration: 0.5 });
          return;
        }
        tl.fromTo(
          letras(atual),
          { yPercent: 60, scale: 1.3, opacity: 0 },
          { yPercent: 0, scale: 1, opacity: 1, stagger: 0.05, duration: 0.6, ease: "power3.out" },
          0,
        )
          .fromTo(
            produtos[atual],
            { y: -80, rotation: -25, scale: 0.6, opacity: 0 },
            { y: 0, rotation: INCLINACAO, scale: 1, opacity: 1, duration: 0.7, ease: "back.out(1.7)" },
            0.15,
          )
          .add(explodir(), 0.3)
          .fromTo(texto, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "power2.out" }, 0.35);
      });
      iniciarFlutuacao();
    }

    function trocar(novo: number, manual: boolean) {
      const de = atual;
      if (animando || !pronto || novo === de) return;
      animando = true;
      autoplay?.kill();
      autoplay = null;
      atual = novo;
      const slide = slides[novo];
      if (manual) {
        setAnuncio(`${slide.titulo}, ${slide.cor.nome.toLowerCase()}. ${novo + 1} de ${total}.`);
      }

      ctx.add(() => {
        gsap.set(barrasRef.current.filter(Boolean), { scaleX: 0 });
        const tl = gsap.timeline({
          onComplete: () => {
            animando = false;
            iniciarAutoplay();
          },
        });

        if (reduzido) {
          tl.to(produtos[de], { opacity: 0, duration: 0.35 }, 0)
            .to(letras(de), { opacity: 0, duration: 0.35 }, 0)
            .to(texto, { opacity: 0, duration: 0.2 }, 0)
            .to(secao, { backgroundColor: slide.fundo, duration: 0.45 }, 0)
            .add(() => setAtivo(novo), 0.2)
            .to(produtos[novo], { opacity: 1, duration: 0.35 }, 0.2)
            .to(letras(novo), { opacity: 1, duration: 0.35 }, 0.2)
            .to(texto, { opacity: 1, duration: 0.3 }, 0.35);
          return;
        }

        tl.to(produtos[de], { y: 60, rotation: "+=15", scale: 0.8, opacity: 0, duration: 0.35, ease: "power2.in" }, 0)
          .to(letras(de), { yPercent: -60, opacity: 0, stagger: 0.03, duration: 0.28, ease: "power2.in" }, 0)
          .to(texto, { y: -12, opacity: 0, duration: 0.25, ease: "power2.in" }, 0)
          .to(secao, { backgroundColor: slide.fundo, duration: 0.5, ease: "power1.inOut" }, 0.15)
          .add(() => setAtivo(novo), 0.25)
          .fromTo(
            letras(novo),
            { yPercent: 60, scale: 1.3, opacity: 0 },
            { yPercent: 0, scale: 1, opacity: 1, stagger: 0.045, duration: 0.45, ease: "power3.out" },
            0.3,
          )
          .fromTo(
            produtos[novo],
            { y: -80, rotation: -25, scale: 0.6, opacity: 0 },
            { y: 0, rotation: INCLINACAO, scale: 1, opacity: 1, duration: 0.55, ease: "back.out(1.7)" },
            0.35,
          )
          .add(explodir(), 0.4)
          .fromTo(texto, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: "power2.out" }, 0.45);
      });
    }
    irParaRef.current = trocar;

    // Só começa com todas as imagens carregadas e decodificadas.
    const carregar = (img: HTMLImageElement) =>
      (img.complete
        ? Promise.resolve()
        : new Promise<void>((ok) => {
            img.addEventListener("load", () => ok(), { once: true });
            img.addEventListener("error", () => ok(), { once: true });
          })
      ).then(() => img.decode().catch(() => {}));

    Promise.all(produtos.map(carregar)).then(() => {
      if (cancelado) return;
      pronto = true;
      if (!pausas.fora && !entrou) entrada();
    });

    const observador = new IntersectionObserver(
      ([registro]) => {
        pausas.fora = !registro.isIntersecting;
        if (registro.isIntersecting && pronto && !entrou) entrada();
        aplicarPausas();
      },
      { threshold: 0.25 },
    );
    observador.observe(secao);

    const aoMudarAba = () => {
      pausas.aba = document.hidden;
      aplicarPausas();
    };

    // Pausa com o mouse em cima (só mouse: no celular o toque não "sai").
    const aoEntrar = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pausas.hover = true;
      aplicarPausas();
    };

    // Parallax leve seguindo o mouse.
    let moverX: ((v: number) => void) | null = null;
    let moverY: ((v: number) => void) | null = null;
    let girar: ((v: number) => void) | null = null;
    if (!reduzido && window.matchMedia("(pointer: fine)").matches && parallaxRef.current) {
      const opcoes = { duration: 0.6, ease: "power3.out" };
      ctx.add(() => {
        moverX = gsap.quickTo(parallaxRef.current, "x", opcoes);
        moverY = gsap.quickTo(parallaxRef.current, "y", opcoes);
        girar = gsap.quickTo(parallaxRef.current, "rotation", opcoes);
      });
    }
    const aoMover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !moverX || !moverY || !girar) return;
      const r = secao.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const py = ((e.clientY - r.top) / r.height - 0.5) * 2;
      moverX(px * 10);
      moverY(py * 10);
      girar(px * 3);
    };
    const aoSair = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pausas.hover = false;
      aplicarPausas();
      moverX?.(0);
      moverY?.(0);
      girar?.(0);
    };

    // Foco de teclado dentro do hero também pausa (o clique do mouse não).
    const aoFocar = (e: FocusEvent) => {
      pausas.foco = e.target instanceof Element && e.target.matches(":focus-visible");
      aplicarPausas();
    };
    const aoDesfocar = (e: FocusEvent) => {
      if (e.relatedTarget instanceof Node && secao.contains(e.relatedTarget)) return;
      pausas.foco = false;
      aplicarPausas();
    };

    // Setas do teclado, quando o hero está na tela e não há campo em foco.
    const aoTeclar = (e: KeyboardEvent) => {
      if (pausas.fora || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName))) return;
      if (e.key === "ArrowRight") trocar((atual + 1) % total, true);
      else if (e.key === "ArrowLeft") trocar((atual - 1 + total) % total, true);
    };

    // Swipe no celular.
    const aoTocar = (e: TouchEvent) => {
      const t = e.touches[0];
      toqueRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const aoSoltar = (e: TouchEvent) => {
      const inicio = toqueRef.current;
      const t = e.changedTouches[0];
      toqueRef.current = null;
      if (!inicio || !t) return;
      const dx = t.clientX - inicio.x;
      const dy = t.clientY - inicio.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      trocar(dx < 0 ? (atual + 1) % total : (atual - 1 + total) % total, true);
    };

    document.addEventListener("visibilitychange", aoMudarAba);
    window.addEventListener("keydown", aoTeclar);
    secao.addEventListener("pointerenter", aoEntrar);
    secao.addEventListener("pointermove", aoMover);
    secao.addEventListener("pointerleave", aoSair);
    secao.addEventListener("focusin", aoFocar);
    secao.addEventListener("focusout", aoDesfocar);
    secao.addEventListener("touchstart", aoTocar, { passive: true });
    secao.addEventListener("touchend", aoSoltar, { passive: true });

    return () => {
      cancelado = true;
      irParaRef.current = () => {};
      observador.disconnect();
      document.removeEventListener("visibilitychange", aoMudarAba);
      window.removeEventListener("keydown", aoTeclar);
      secao.removeEventListener("pointerenter", aoEntrar);
      secao.removeEventListener("pointermove", aoMover);
      secao.removeEventListener("pointerleave", aoSair);
      secao.removeEventListener("focusin", aoFocar);
      secao.removeEventListener("focusout", aoDesfocar);
      secao.removeEventListener("touchstart", aoTocar);
      secao.removeEventListener("touchend", aoSoltar);
      ctx.revert();
    };
  }, [slides, total]);

  const slide = slides[ativo];
  const variacoes = slides
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.produto === slide.produto);

  return (
    <section
      ref={secaoRef}
      aria-roledescription="carrossel"
      aria-label="Uniformes oficiais do Goiás F.A."
      className="relative isolate overflow-hidden text-white lg:h-[calc(100svh-4rem)] lg:max-h-[1000px] lg:min-h-[640px]"
      style={{ backgroundColor: slides[0].fundo }}
    >
      {/* Luz suave no centro */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 55% 50% at 50% 46%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.05) 45%, rgba(255,255,255,0) 75%)",
        }}
      />

      <div className="relative flex min-h-[calc(100svh-4rem)] flex-col lg:block lg:h-full lg:min-h-0">
        {/* Palco: palavra gigante + produto. Altura fixa, sem layout shift. */}
        <div className="relative h-[min(106vw,50svh)] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid select-none items-start justify-items-center pt-4 lg:items-center lg:pt-0"
          >
            {slides.map((s, i) => (
              <p
                key={s.id}
                ref={(el) => {
                  palavrasRef.current[i] = el;
                }}
                className="col-start-1 row-start-1 whitespace-nowrap font-display text-[28vw] uppercase leading-[0.8] tracking-[-0.02em] text-white lg:text-[21vw] xl:text-[min(22vw,420px)]"
              >
                {Array.from(s.palavra).map((letra, j) => (
                  <span key={j} data-letra className="inline-block will-change-transform" style={{ opacity: 0 }}>
                    {letra}
                  </span>
                ))}
              </p>
            ))}
          </div>

          <div className="absolute inset-x-0 bottom-0 top-[16vw] flex items-center justify-center lg:top-0">
            <div
              ref={parallaxRef}
              className="relative h-full w-[75vw] max-w-[440px] lg:aspect-[2/3] lg:h-[70%] lg:w-auto lg:max-w-none"
            >
              <div
                ref={sombraRef}
                aria-hidden="true"
                className="absolute -bottom-[3%] left-[15%] h-[7%] w-[70%] rounded-[50%] bg-black/60 blur-2xl"
              />
              <div ref={particulasRef} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
                {Array.from({ length: QTD_PARTICULAS }, (_, i) => {
                  const risco = i % 3 === 0;
                  const tamanho = 4 + ((i * 5) % 6);
                  const largura = risco ? tamanho * 3 : tamanho;
                  const altura = risco ? Math.max(2, Math.round(tamanho / 2)) : tamanho;
                  return (
                    <span
                      key={i}
                      className="absolute rounded-full bg-white"
                      style={{
                        width: largura,
                        height: altura,
                        marginLeft: -largura / 2,
                        marginTop: -altura / 2,
                        opacity: 0,
                      }}
                    />
                  );
                })}
              </div>
              <div ref={flutuaRef} className="relative h-full w-full">
                {slides.map((s, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={s.id}
                    ref={(el) => {
                      produtosRef.current[i] = el;
                    }}
                    src={s.imagem}
                    alt={i === ativo ? s.alt : ""}
                    aria-hidden={i === ativo ? undefined : true}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    className="absolute inset-0 h-full w-full select-none object-contain drop-shadow-[0_36px_30px_rgba(0,0,0,0.5)]"
                    style={{ opacity: 0 }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Textos (esquerda) e cores + contador (direita) */}
        <div className="relative z-10 flex flex-1 flex-col items-center gap-5 px-6 pt-2 lg:pointer-events-none lg:absolute lg:inset-0 lg:mx-auto lg:max-w-[1600px] lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:pt-0 xl:px-12">
          <div className="w-full max-w-md text-center lg:pointer-events-auto lg:w-[220px] lg:text-left xl:w-[280px]">
            <div ref={textoRef} style={{ opacity: 0 }}>
              <h2 className="font-display text-4xl uppercase leading-[0.9] sm:text-5xl xl:text-6xl">
                Vista sua paixão
              </h2>
              <p className="mt-4 font-heading text-base font-bold uppercase tracking-wide">{slide.titulo}</p>
              <p className="mt-1 font-heading text-xs font-semibold uppercase tracking-[0.2em] text-white/85">
                Cor {slide.cor.nome.toLowerCase()}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/85">{slide.texto}</p>
              <Link
                href={hrefSlide(slide)}
                className="mt-6 inline-block rounded-md bg-pitch px-6 py-3 font-heading text-sm font-bold uppercase tracking-wide text-forest-900 transition hover:bg-pitch-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Comprar agora
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-6 lg:pointer-events-auto lg:flex-col lg:items-end">
            <div role="group" aria-label="Cores" className="flex items-center gap-2">
              {variacoes.map(({ s, i }) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => irPara(i)}
                  aria-label={`Ver na cor ${s.cor.nome}`}
                  aria-pressed={i === ativo}
                  className={`rounded-full border-2 p-1 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    i === ativo ? "border-white" : "border-transparent hover:border-white/50"
                  }`}
                >
                  <span
                    className="block h-6 w-6 rounded-full ring-1 ring-inset ring-black/20"
                    style={{ backgroundColor: s.cor.amostra }}
                  />
                </button>
              ))}
            </div>
            <p aria-hidden="true" className="font-display text-2xl tracking-wider lg:text-3xl">
              {doisDigitos(ativo + 1)}
              <span className="text-white/60"> / {doisDigitos(total)}</span>
            </p>
          </div>
        </div>

        {/* Setas e indicadores */}
        <div className="relative z-10 mt-auto flex items-center justify-center gap-4 pb-5 pt-5 lg:absolute lg:inset-x-0 lg:bottom-8 lg:mt-0 lg:p-0">
          <button
            type="button"
            onClick={anterior}
            aria-label="Produto anterior"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 transition hover:border-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <div role="group" aria-label="Escolher produto" className="flex items-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => irPara(i)}
                aria-label={`${s.titulo}, ${s.cor.nome.toLowerCase()}`}
                aria-current={i === ativo ? "true" : undefined}
                className="group flex h-6 w-9 items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-11"
              >
                <span
                  className={`relative block h-1 w-full overflow-hidden rounded-full transition-colors ${
                    i === ativo ? "bg-white/45" : "bg-white/25 group-hover:bg-white/45"
                  }`}
                >
                  <span
                    ref={(el) => {
                      barrasRef.current[i] = el;
                    }}
                    className="absolute inset-0 origin-left bg-white"
                    style={{ transform: "scaleX(0)" }}
                  />
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={proximo}
            aria-label="Próximo produto"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 transition hover:border-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </section>
  );
}
