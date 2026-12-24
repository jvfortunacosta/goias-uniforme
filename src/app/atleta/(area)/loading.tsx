/** Mostra a moldura na hora. Sem isso, uma página cheia de desenhos podia ser montada antes de chegar inteira. */
export default function Carregando() {
  return (
    <div role="status" className="animate-pulse space-y-4 motion-reduce:animate-none">
      <span className="sr-only">Carregando...</span>
      <div className="h-8 w-56 rounded-lg bg-painel-linha" />
      <div className="h-32 rounded-xl bg-painel-linha" />
      <div className="h-32 rounded-xl bg-painel-linha" />
    </div>
  );
}
