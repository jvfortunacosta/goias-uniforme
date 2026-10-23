"use client";

export function BotaoImprimir({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      Imprimir
    </button>
  );
}
