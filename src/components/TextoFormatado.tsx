import { Fragment } from "react";

// Formatação simples das notícias: parágrafos separados por linha em branco,
// **negrito** e [texto](https://link). Tudo vira elemento React (nada de HTML
// injetado) e só links http(s) são aceitos.
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function comLinks(texto: string, chave: string) {
  const partes: React.ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(LINK)) {
    if (m.index! > ultimo) partes.push(texto.slice(ultimo, m.index));
    partes.push(
      <a
        key={`${chave}-${m.index}`}
        href={m[2]}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-forest-700 underline underline-offset-2 hover:text-forest-800"
      >
        {m[1]}
      </a>
    );
    ultimo = m.index! + m[0].length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

function linhaFormatada(linha: string, chave: string) {
  return linha.split(/(\*\*[^*\n]+\*\*)/g).map((parte, i) =>
    /^\*\*[^*\n]+\*\*$/.test(parte) ? (
      <strong key={`${chave}-${i}`} className="font-semibold text-ink">
        {comLinks(parte.slice(2, -2), `${chave}-${i}`)}
      </strong>
    ) : (
      <Fragment key={`${chave}-${i}`}>{comLinks(parte, `${chave}-${i}`)}</Fragment>
    )
  );
}

export function TextoFormatado({ texto, className = "" }: { texto: string; className?: string }) {
  const paragrafos = texto
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .filter((p) => p.trim());
  return (
    <div className={`space-y-4 ${className}`}>
      {paragrafos.map((p, i) => (
        <p key={i}>
          {p.split("\n").map((linha, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {linhaFormatada(linha, `${i}-${j}`)}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}
