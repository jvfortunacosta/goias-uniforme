"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario, campoTexto, cartao } from "@/components/AdminUi";
import { entregarPdf, FolhaSvg, type Campos } from "@/components/playbook/FolhaPdf";
import { FORMATOS, type BlocoResolvido } from "@/lib/callSheet";
import { tamanhoDaFolha, type Medir } from "@/lib/playbookFolhas";
import { LIMITES_PULSEIRA, lerPulseira, montarPulseira, PULSEIRA_PADRAO, type OpcoesPulseira } from "@/lib/pulseira";

// A medida da pulseira é a mesma jogo após jogo, então fica guardada no aparelho.
const CHAVE = "pulseira";

const numero = (t: string) => Number(t.replace(",", "."));

/** Deixa digitar à vontade e só usa o valor quando ele faz sentido. */
function Medida({ id, rotulo, valor, limites, inteiro, aoMudar }: { id: string; rotulo: string; valor: number; limites: readonly [number, number]; inteiro?: boolean; aoMudar: (n: number) => void }) {
  const [texto, setTexto] = useState(String(valor).replace(".", ","));
  const n = numero(texto);
  const ruim = !texto.trim() || !Number.isFinite(n) || n < limites[0] || n > limites[1] || (inteiro === true && !Number.isInteger(n));
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{rotulo}</label>
      <input
        id={id}
        inputMode={inteiro ? "numeric" : "decimal"}
        value={texto}
        aria-invalid={ruim}
        aria-describedby={ruim ? `${id}-erro` : undefined}
        onChange={(e) => {
          setTexto(e.target.value);
          const novo = numero(e.target.value);
          if (e.target.value.trim() && novo >= limites[0] && novo <= limites[1] && (!inteiro || Number.isInteger(novo))) aoMudar(novo);
        }}
        className={campoTexto}
      />
      {ruim && <p id={`${id}-erro`} className="mt-1 text-sm text-red-700">De {limites[0]} a {limites[1]}</p>}
    </div>
  );
}

export function PulseiraPdf({ nome, blocos, medir, compartilhavel }: { nome: string; blocos: BlocoResolvido[]; medir: Medir; compartilhavel: boolean }) {
  const [o, setO] = useState<OpcoesPulseira>(() => {
    try {
      return lerPulseira(JSON.parse(localStorage.getItem(CHAVE) ?? "null"));
    } catch {
      return PULSEIRA_PADRAO;
    }
  });
  const [gerando, setGerando] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const campos = useRef<Campos>(new Map());
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(o));
    } catch {
      // Sem espaço ou em aba anônima: só não lembra da próxima vez.
    }
  }, [o]);

  const mudar = (m: Partial<OpcoesPulseira>) => setO((a) => ({ ...a, ...m }));
  const { folhas, orientacao, coube, apertada } = useMemo(() => montarPulseira(blocos, o, medir), [blocos, o, medir]);
  const tamanho = tamanhoDaFolha(orientacao);

  async function gerar(modo: "baixar" | "compartilhar") {
    setGerando(true);
    setAviso(null);
    try {
      const feito = await entregarPdf(folhas, campos.current, tamanho, `${nome.trim() || "Call sheet"} wristcoach`, modo);
      if (feito === "baixou") setAviso({ erro: false, texto: "PDF baixado. Imprima em 100%, sem ajustar à página." });
    } catch {
      setAviso({ erro: true, texto: "Não consegui gerar o PDF. Tente de novo." });
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className={`space-y-4 p-5 ${cartao}`}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Medida id="pl-largura" rotulo="Largura, em cm" valor={o.largura} limites={LIMITES_PULSEIRA.largura} aoMudar={(largura) => mudar({ largura })} />
          <Medida id="pl-altura" rotulo="Altura, em cm" valor={o.altura} limites={LIMITES_PULSEIRA.altura} aoMudar={(altura) => mudar({ altura })} />
          <Medida id="pl-copias" rotulo="Quantas cópias" valor={o.copias} limites={LIMITES_PULSEIRA.copias} inteiro aoMudar={(copias) => mudar({ copias })} />
          <div>
            <label htmlFor="pl-telas" className="mb-1 block text-sm font-medium">Telas</label>
            <select id="pl-telas" value={o.telas} onChange={(e) => mudar({ telas: e.target.value === "1" ? 1 : 3 })} className={campoTexto}>
              <option value={3}>3, com aba que abre</option>
              <option value={1}>1</option>
            </select>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="pl-formato" className="mb-1 block text-sm font-medium">Cada jogada com</label>
            <select id="pl-formato" value={o.formato} onChange={(e) => mudar({ formato: e.target.value as OpcoesPulseira["formato"] })} className={campoTexto}>
              {FORMATOS.map((f) => <option key={f.valor} value={f.valor}>{f.label}</option>)}
            </select>
          </div>
        </div>
        <p className="text-sm text-painel-suave">Meça o papel que entra no wristcoach, não só a parte transparente. Os números são os mesmos da call sheet.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => gerar("baixar")} disabled={gerando || folhas.length === 0} className={botaoPrimario}>{gerando ? "Gerando PDF..." : "Baixar wristcoach"}</button>
          {compartilhavel && <button type="button" onClick={() => gerar("compartilhar")} disabled={gerando || folhas.length === 0} className={botaoSecundario}>Compartilhar</button>}
        </div>
        <p role="status" className={aviso ? `text-sm font-semibold ${aviso.erro ? "text-red-700" : "text-forest-700"}` : "sr-only"}>{aviso?.texto ?? ""}</p>
      </div>
      {!coube ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Não cabe nessa medida. Use só texto, ou tire jogadas da call sheet.</p>
      ) : apertada && folhas.length > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">A letra está pequena para ler em campo. Use só texto, ou tire jogadas da call sheet.</p>
      )}
      {coube && folhas.length === 0 && <p className="rounded-xl border border-dashed border-painel-controle p-10 text-center text-sm text-painel-suave">Crie um bloco e escolha as jogadas para ver o wristcoach.</p>}
      {folhas.map((folha, i) => <FolhaSvg key={i} folha={folha} tamanho={tamanho} numero={i + 1} campos={campos.current} />)}
    </div>
  );
}
