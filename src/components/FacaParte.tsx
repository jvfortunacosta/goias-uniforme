import Link from "next/link";
import { IconeInstagram } from "./IconeInstagram";
import { INSTAGRAM } from "@/lib/redes";

const botao =
  "mt-auto block rounded-md border border-chalk/50 px-5 py-3 text-center font-heading text-sm font-bold uppercase tracking-wide text-chalk transition hover:border-pitch hover:text-pitch sm:self-start";

function Cartao({
  icone,
  rotulo,
  titulo,
  texto,
  children,
}: {
  icone: React.ReactNode;
  rotulo: string;
  titulo: string;
  texto: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-pitch/20 bg-forest-700 p-6 sm:p-7">
      <span className="text-pitch">{icone}</span>
      <p className="font-heading text-xs font-bold uppercase tracking-[0.25em] text-pitch">{rotulo}</p>
      <h3 className="font-display text-3xl uppercase leading-tight text-chalk">{titulo}</h3>
      <p className="pb-2 text-[15px] leading-relaxed text-chalk/70">{texto}</p>
      {children}
    </div>
  );
}

/** Três caminhos pra quem chega no site: jogar, vestir e acompanhar. */
export function FacaParte({
  seletivaAberta,
  diaSeletiva,
  publicoSeletiva,
}: {
  seletivaAberta: boolean;
  /** "14/02" */
  diaSeletiva: string;
  publicoSeletiva: string;
}) {
  return (
    <section className="bg-forest-800">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-[72px]">
        <h2 className="font-display text-4xl uppercase leading-none text-chalk sm:text-5xl">
          Faça parte do Goiás F.A.
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 md:grid-cols-3 md:gap-5">
          <Cartao
            icone={
              <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" className="h-8 w-8">
                <ellipse cx="16" cy="16" rx="13" ry="8" transform="rotate(-35 16 16)" />
                <path d="M11.5 20.5l9-9M14 15.5l2.5 2.5M16.5 13l2.5 2.5M11.5 18l2.5 2.5" />
              </svg>
            }
            rotulo="Jogue"
            titulo={seletivaAberta ? `Seletiva ${diaSeletiva}` : "Próxima seletiva"}
            texto={
              seletivaAberta
                ? publicoSeletiva
                : "As datas da próxima seletiva saem aqui no site e no nosso Instagram."
            }
          >
            <Link href="/seletiva" className={botao}>
              {seletivaAberta ? "Quero jogar" : "Ver a seletiva"}
            </Link>
          </Cartao>
          <Cartao
            icone={
              <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true" className="h-8 w-8">
                <path d="M11 4l-7 4 3 6 3-1.5V28h12V12.5l3 1.5 3-6-7-4c-1 2.5-3 3.5-5 3.5S12 6.5 11 4z" />
              </svg>
            }
            rotulo="Vista"
            titulo="Uniformes oficiais"
            texto="Jerseys e regatas oficiais, com seu nome e número."
          >
            <Link href="/loja" className={botao}>
              Ver a loja
            </Link>
          </Cartao>
          <Cartao
            icone={<IconeInstagram className="h-8 w-8" />}
            rotulo="Acompanhe"
            titulo="Instagram"
            texto="Treinos, bastidores e jogos do time."
          >
            <a href={INSTAGRAM.url} target="_blank" rel="noopener noreferrer" className={botao}>
              Seguir {INSTAGRAM.usuario}
            </a>
          </Cartao>
        </div>
      </div>
    </section>
  );
}
