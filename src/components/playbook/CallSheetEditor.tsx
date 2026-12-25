"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { botaoPrimario, botaoSecundario, CampoBusca, campoTexto, cartao, tituloSecao } from "@/components/AdminUi";
import { criarMedidor, entregarPdf, FolhaSvg, podeCompartilharPdf, type Campos } from "@/components/playbook/FolhaPdf";
import type { JogadaParaPdf } from "@/components/playbook/PlaybookPdf";
import { PulseiraPdf } from "@/components/playbook/PulseiraPdf";
import { blocosPorSituacao, CORES_BLOCO, FORMATOS, LIMITES_CALL_SHEET, montarCallSheet, unidadesComSituacao, type Bloco, type OpcoesCallSheet } from "@/lib/callSheet";
import { rotuloUnidade } from "@/lib/playbook";
import { tamanhoDaFolha, type Medir } from "@/lib/playbookFolhas";

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const novoId = () => Math.random().toString(36).slice(2, 12);
const pequeno =
  "inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-lg text-lg hover:bg-painel-fundo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 disabled:opacity-30";

function trocar<T>(lista: T[], i: number, passo: number): T[] {
  const nova = [...lista];
  const [item] = nova.splice(i, 1);
  nova.splice(i + passo, 0, item);
  return nova;
}

function Escolher({ jogadas, bloco, aoMudar }: { jogadas: JogadaParaPdf[]; bloco: Bloco; aoMudar: (ids: string[]) => void }) {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState("");
  const situacoes = useMemo(() => [...new Set(jogadas.flatMap((j) => j.situacoes))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })), [jogadas]);
  const termo = semAcento(busca.trim());
  const visiveis = jogadas.filter((j) => (!situacao || j.situacoes.includes(situacao)) && (!termo || semAcento([j.nome, j.formacao, ...j.situacoes].join(" ")).includes(termo)));
  const faltam = visiveis.filter((j) => !bloco.jogadas.includes(j.id));
  return (
    <div className="space-y-3 border-t border-painel-linha bg-painel-fundo p-3">
      <CampoBusca rotulo="Buscar jogada" valor={busca} aoMudar={setBusca} />
      <div className="flex gap-2">
        {situacoes.length > 0 && (
          <select aria-label="Situação" value={situacao} onChange={(e) => setSituacao(e.target.value)} className={campoTexto}>
            <option value="">Todas as situações</option>
            {situacoes.map((s) => <option key={s}>{s}</option>)}
          </select>
        )}
        <button type="button" className={botaoSecundario} disabled={faltam.length === 0} onClick={() => aoMudar([...bloco.jogadas, ...faltam.map((j) => j.id)].slice(0, LIMITES_CALL_SHEET.jogadas))}>
          Pôr estas
        </button>
      </div>
      <ul className="max-h-72 divide-y divide-painel-linha overflow-y-auto rounded-lg border border-painel-linha bg-white">
        {visiveis.map((j) => (
          <li key={j.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 text-sm hover:bg-painel-fundo">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-forest-700"
                checked={bloco.jogadas.includes(j.id)}
                disabled={!bloco.jogadas.includes(j.id) && bloco.jogadas.length >= LIMITES_CALL_SHEET.jogadas}
                onChange={(e) => aoMudar(e.target.checked ? [...bloco.jogadas, j.id] : bloco.jogadas.filter((id) => id !== j.id))}
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{j.nome}</span>
                <span className="block truncate text-painel-suave">{[rotuloUnidade(j.unidade), j.formacao, ...j.situacoes, j.pronta ? "" : "Rascunho"].filter(Boolean).join(" · ")}</span>
              </span>
            </label>
          </li>
        ))}
        {visiveis.length === 0 && <li className="px-3 py-4 text-sm text-painel-suave">Nenhuma jogada aqui.</li>}
      </ul>
    </div>
  );
}

export function CallSheetEditor({
  url,
  jogadas,
  nomeInicial,
  blocosIniciais,
  opcoesIniciais,
}: {
  url: string;
  /** Só as jogadas da modalidade desta call sheet. */
  jogadas: JogadaParaPdf[];
  nomeInicial: string;
  blocosIniciais: Bloco[];
  opcoesIniciais: OpcoesCallSheet;
}) {
  const porId = useMemo(() => new Map(jogadas.map((j) => [j.id, j])), [jogadas]);
  const [nome, setNome] = useState(nomeInicial);
  // Jogada apagada do playbook sai da call sheet.
  const [blocos, setBlocos] = useState<Bloco[]>(() => blocosIniciais.map((b) => ({ ...b, jogadas: b.jogadas.filter((id) => porId.has(id)) })));
  const [opcoes, setOpcoes] = useState(opcoesIniciais);
  const [aberto, setAberto] = useState<string | null>(null);
  const [escolhendo, setEscolhendo] = useState<string | null>(null);
  const atual = JSON.stringify({ nome: nome.trim(), blocos, opcoes });
  const [salvo, setSalvo] = useState(atual);
  const [ocupado, setOcupado] = useState<"salvando" | "gerando" | null>(null);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const [medir, setMedir] = useState<Medir | null>(null);
  const [compartilhavel, setCompartilhavel] = useState(false);
  const campos = useRef<Campos>(new Map());
  const [vista, setVista] = useState<"folha" | "pulseira">("folha");
  const mudou = atual !== salvo;

  useEffect(() => {
    setMedir(() => criarMedidor());
    setCompartilhavel(podeCompartilharPdf());
  }, []);
  useEffect(() => {
    if (!mudou) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [mudou]);

  const resolvidos = useMemo(() => blocos.map((b) => ({ ...b, jogadas: b.jogadas.map((id) => porId.get(id)!) })), [blocos, porId]);
  const { folhas, coube, apertada } = useMemo(
    () => (medir ? montarCallSheet(nome, resolvidos, opcoes, medir) : { folhas: [], coube: true, apertada: false }),
    [medir, nome, resolvidos, opcoes]
  );
  const tamanho = tamanhoDaFolha(opcoes.orientacao, opcoes.papel);
  const mudar = (m: Partial<OpcoesCallSheet>) => setOpcoes((o) => ({ ...o, ...m }));
  const mudarBloco = (id: string, m: Partial<Bloco>) => setBlocos((l) => l.map((b) => (b.id === id ? { ...b, ...m } : b)));

  function criarBloco() {
    const id = novoId();
    setBlocos((l) => [...l, { id, nome: "", cor: CORES_BLOCO[l.length % CORES_BLOCO.length].cor, jogadas: [] }]);
    setAberto(id);
    setEscolhendo(id);
  }

  async function salvar(): Promise<boolean> {
    setOcupado("salvando");
    setAviso(null);
    const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: atual }).catch(() => null);
    const erro = r?.ok ? null : ((await r?.json().catch(() => null))?.error ?? "Não consegui salvar. Confira a internet e tente de novo.");
    setOcupado(null);
    if (erro === null) setSalvo(atual);
    setAviso(erro === null ? { erro: false, texto: "Call sheet salva." } : { erro: true, texto: erro });
    return erro === null;
  }

  async function gerar(modo: "baixar" | "compartilhar") {
    setOcupado("gerando");
    setAviso(null);
    try {
      const feito = await entregarPdf(folhas, campos.current, tamanho, nome.trim() || "Call sheet", modo);
      if (feito === "baixou") setAviso({ erro: false, texto: opcoes.folhas === "2" && folhas.length === 2 ? "PDF baixado. Na impressora, escolha frente e verso." : "PDF baixado." });
    } catch {
      setAviso({ erro: true, texto: "Não consegui gerar o PDF. Tente de novo." });
    } finally {
      setOcupado(null);
    }
  }

  const seletor = <C extends "formato" | "papel" | "orientacao" | "folhas">(campo: C, rotulo: string, itens: [OpcoesCallSheet[C], string][]) => (
    <div>
      <label htmlFor={`cs-${campo}`} className="mb-1 block text-sm font-medium">{rotulo}</label>
      <select id={`cs-${campo}`} value={opcoes[campo]} onChange={(e) => mudar({ [campo]: e.target.value })} className={campoTexto}>
        {itens.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
      </select>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <section className={`overflow-hidden ${cartao}`} aria-labelledby="cs-titulo-formato">
          <h2 id="cs-titulo-formato" className={`px-5 pt-5 ${tituloSecao}`}>Formato</h2>
          <div className="space-y-4 p-5">
            <div>
              <label htmlFor="cs-nome" className="mb-1 block text-sm font-medium">Nome</label>
              <input id="cs-nome" value={nome} maxLength={LIMITES_CALL_SHEET.nome} onChange={(e) => setNome(e.target.value)} className={campoTexto} />
            </div>
            {seletor("formato", "Cada jogada com", FORMATOS.map((f): [OpcoesCallSheet["formato"], string] => [f.valor, f.label]))}
            <div className="grid grid-cols-2 gap-3">
              {seletor("papel", "Papel", [["a4", "A4"], ["a3", "A3"]])}
              {seletor("orientacao", "Posição", [["paisagem", "Deitada"], ["retrato", "Em pé"]])}
              <div className="col-span-2">{seletor("folhas", "Quantas páginas", [["1", "Só uma"], ["2", "Até frente e verso"], ["auto", "Quantas precisar"]])}</div>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-forest-700" checked={opcoes.numerar} onChange={(e) => mudar({ numerar: e.target.checked })} />
              Numerar as jogadas
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={salvar} disabled={ocupado !== null || !mudou} className={botaoPrimario}>{ocupado === "salvando" ? "Salvando..." : mudou ? "Salvar" : "Salva"}</button>
              <button type="button" onClick={() => gerar("baixar")} disabled={ocupado !== null || folhas.length === 0 || vista !== "folha"} className={botaoSecundario}>{ocupado === "gerando" ? "Gerando PDF..." : "Baixar PDF"}</button>
              {compartilhavel && vista === "folha" && <button type="button" onClick={() => gerar("compartilhar")} disabled={ocupado !== null || folhas.length === 0} className={botaoSecundario}>Compartilhar</button>}
            </div>
            <p role="status" className={aviso ? `text-sm font-semibold ${aviso.erro ? "text-red-700" : "text-forest-700"}` : "sr-only"}>{aviso?.texto ?? ""}</p>
          </div>
        </section>

        <section aria-labelledby="cs-blocos">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="cs-blocos" className={tituloSecao}>Blocos</h2>
            <button type="button" onClick={criarBloco} disabled={blocos.length >= LIMITES_CALL_SHEET.blocos} className={botaoSecundario}>Novo bloco</button>
          </div>
          {blocos.length === 0 && (
            <div className={`space-y-3 p-5 ${cartao}`}>
              <p className="text-sm text-painel-suave">Divida do seu jeito: por tipo de jogada, por situação ou os dois. A mesma jogada pode entrar em vários blocos.</p>
              {unidadesComSituacao(jogadas).map((u) => (
                <button key={u} type="button" className={botaoSecundario} onClick={() => setBlocos(blocosPorSituacao(jogadas.filter((j) => j.pronta && j.unidade === u), novoId))}>Montar pelas situações: {rotuloUnidade(u).toLowerCase()}</button>
              ))}
            </div>
          )}
          <ol className="space-y-3">
            {blocos.map((b, i) => {
              const rotulo = b.nome || `Bloco ${i + 1}`;
              return (
                <li key={b.id} className={`overflow-hidden ${cartao}`}>
                  <div className="flex items-center gap-1 border-l-8 py-1 pl-3 pr-1" style={{ borderColor: b.cor }}>
                    <button type="button" aria-expanded={aberto === b.id} onClick={() => setAberto(aberto === b.id ? null : b.id)} className="min-h-11 min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500">
                      <span className="block truncate font-semibold">{rotulo}</span>
                      <span className="block text-sm text-painel-suave">{b.jogadas.length} {b.jogadas.length === 1 ? "jogada" : "jogadas"}</span>
                    </button>
                    <button type="button" aria-label={`Subir o bloco ${rotulo}`} disabled={i === 0} onClick={() => setBlocos((l) => trocar(l, i, -1))} className={pequeno}>↑</button>
                    <button type="button" aria-label={`Descer o bloco ${rotulo}`} disabled={i === blocos.length - 1} onClick={() => setBlocos((l) => trocar(l, i, 1))} className={pequeno}>↓</button>
                  </div>
                  {aberto === b.id && (
                    <div className="border-t border-painel-linha">
                      <div className="space-y-3 p-3">
                        <input aria-label="Nome do bloco" placeholder="Nome do bloco, ex.: Red zone" value={b.nome} maxLength={LIMITES_CALL_SHEET.bloco} onChange={(e) => mudarBloco(b.id, { nome: e.target.value })} className={campoTexto} />
                        <div role="radiogroup" aria-label="Cor do bloco" className="flex flex-wrap gap-1">
                          {CORES_BLOCO.map((c) => (
                            <button key={c.cor} type="button" role="radio" aria-checked={b.cor === c.cor} aria-label={c.nome} onClick={() => mudarBloco(b.id, { cor: c.cor })} className={`h-10 w-10 rounded-full border-4 border-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${b.cor === c.cor ? "ring-2 ring-painel-tinta" : ""}`} style={{ backgroundColor: c.cor }} />
                          ))}
                        </div>
                      </div>
                      {b.jogadas.length > 0 && (
                        <ol className="divide-y divide-painel-linha border-t border-painel-linha">
                          {b.jogadas.map((id, k) => {
                            const j = porId.get(id)!;
                            const mover = (passo: number) => mudarBloco(b.id, { jogadas: trocar(b.jogadas, k, passo) });
                            return (
                              <li key={id} className="flex items-center pl-3 pr-1 text-sm">
                                <span className="min-w-0 flex-1 truncate font-medium">{j.nome}</span>
                                <button type="button" aria-label={`Subir ${j.nome}`} disabled={k === 0} onClick={() => mover(-1)} className={pequeno}>↑</button>
                                <button type="button" aria-label={`Descer ${j.nome}`} disabled={k === b.jogadas.length - 1} onClick={() => mover(1)} className={pequeno}>↓</button>
                                <button type="button" aria-label={`Tirar ${j.nome} deste bloco`} onClick={() => mudarBloco(b.id, { jogadas: b.jogadas.filter((x) => x !== id) })} className={pequeno}>×</button>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                      <div className="flex flex-wrap justify-between gap-2 border-t border-painel-linha p-3">
                        <button type="button" aria-expanded={escolhendo === b.id} onClick={() => setEscolhendo(escolhendo === b.id ? null : b.id)} className={botaoSecundario}>{escolhendo === b.id ? "Fechar lista" : "Escolher jogadas"}</button>
                        <button type="button" onClick={() => setBlocos((l) => l.filter((x) => x.id !== b.id))} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:underline">Tirar bloco</button>
                      </div>
                      {escolhendo === b.id && <Escolher jogadas={jogadas} bloco={b} aoMudar={(ids) => mudarBloco(b.id, { jogadas: ids })} />}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <section aria-labelledby="cs-previa" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="cs-previa" className={tituloSecao}>Prévia{vista === "folha" && folhas.length > 0 && ` (${folhas.length} ${folhas.length === 1 ? "página" : "páginas"})`}</h2>
          <div role="group" aria-label="O que ver" className="flex rounded-lg border border-painel-controle bg-white p-1">
            {([["folha", "Call sheet"], ["pulseira", "Wristcoach"]] as const).map(([valor, texto]) => (
              <button key={valor} type="button" aria-pressed={vista === valor} onClick={() => setVista(valor)} className={`min-h-11 rounded-md px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${vista === valor ? "bg-forest-700 text-white" : "hover:bg-painel-fundo"}`}>{texto}</button>
            ))}
          </div>
        </div>
        {vista === "pulseira" ? (
          <div className="lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
            {medir && <PulseiraPdf nome={nome} blocos={resolvidos} medir={medir} compartilhavel={compartilhavel} />}
          </div>
        ) : (<>
        {!coube ? (
          <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Não coube no número de páginas que você pediu, então usei mais. Tente A3, só texto ou menos jogadas.</p>
        ) : apertada && (
          <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Está ficando pequeno para ler na lateral. Tente mais páginas, A3 ou só texto.</p>
        )}
        {folhas.length === 0 ? (
          <p className="rounded-xl border border-dashed border-painel-controle p-10 text-center text-sm text-painel-suave">Crie um bloco e escolha as jogadas para ver a folha.</p>
        ) : (
          <div className="space-y-5 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            {folhas.map((folha, i) => <FolhaSvg key={i} folha={folha} tamanho={tamanho} numero={i + 1} campos={campos.current} />)}
          </div>
        )}
        </>)}
      </section>
    </div>
  );
}
