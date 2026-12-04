export const metadata = { title: "Seja Sócio - Goiás F.A." };

export default function SocioPage() {
  return (
    <div>
      <section className="relative overflow-hidden bg-forest-800">
        <div className="absolute inset-0 bg-hash-lines opacity-60" />
        <div className="relative mx-auto max-w-5xl px-4 py-20 sm:py-28">
          <p className="font-heading text-xs font-bold uppercase tracking-[0.3em] text-pitch">
            Em breve
          </p>
          <h1 className="mt-3 font-display text-5xl uppercase leading-[0.95] text-chalk sm:text-7xl">
            Seja Sócio
          </h1>
          <p className="mt-4 max-w-xl text-chalk/70">
            Estamos montando o programa de sócio-torcedor do Goiás F.A. Em breve você vai
            poder apoiar o time todo mês e ter benefícios exclusivos.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-4 py-14 text-center">
        <p className="text-slate-600">
          Quer ser avisado assim que o programa de sócio for lançado? Fique de olho nas
          nossas redes e no site. Em breve traremos todos os detalhes por aqui.
        </p>
      </section>
    </div>
  );
}
