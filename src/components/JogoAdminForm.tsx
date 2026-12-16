"use client";

import { useState } from "react";
import Link from "next/link";
import { botaoPrimario, botaoSecundario } from "@/components/AdminUi";
import { useRouter } from "next/navigation";

export type JogoFormData = {
  id?: string;
  temporada: string;
  adversario: string;
  dataHora: string;
  local: string;
  mandante: boolean;
  golsPro: number | null;
  golsContra: number | null;
  ativo: boolean;
};

const VAZIO: Omit<JogoFormData, "temporada"> = {
  adversario: "",
  dataHora: "",
  local: "",
  mandante: true,
  golsPro: null,
  golsContra: null,
  ativo: true,
};

export function JogoAdminForm({
  jogoInicial,
  temporadas,
  temporadaAtual,
}: {
  jogoInicial?: JogoFormData;
  temporadas: string[];
  temporadaAtual: string;
}) {
  const router = useRouter();
  const editando = Boolean(jogoInicial?.id);

  const [form, setForm] = useState<JogoFormData>(jogoInicial ?? { ...VAZIO, temporada: temporadaAtual });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Num jogo novo, a temporada acompanha o ano da data. Dá pra trocar depois.
  function mudarData(dataHora: string) {
    const ano = dataHora.slice(0, 4);
    setForm((f) => ({
      ...f,
      dataHora,
      temporada: !editando && temporadas.includes(ano) ? ano : f.temporada,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!form.adversario.trim() || !form.dataHora || !form.local.trim()) {
      setErro("Preencha adversário, data/hora e local.");
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(
        editando ? `/api/admin/jogos/${jogoInicial!.id}` : "/api/admin/jogos",
        {
          method: editando ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível salvar o jogo.");
        setEnviando(false);
        return;
      }
      router.push("/admin/agenda");
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="jogo-temporada" className="mb-1 block text-sm font-medium">Temporada</label>
          <select
            id="jogo-temporada"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.temporada}
            onChange={(e) => setForm((f) => ({ ...f, temporada: e.target.value }))}
          >
            {temporadas.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="jogo-data" className="mb-1 block text-sm font-medium">Data e hora</label>
          <input
            id="jogo-data"
            type="datetime-local"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.dataHora}
            onChange={(e) => mudarData(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="jogo-adversario" className="mb-1 block text-sm font-medium">Adversário</label>
        <input
          id="jogo-adversario"
          className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          value={form.adversario}
          onChange={(e) => setForm((f) => ({ ...f, adversario: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="jogo-local" className="mb-1 block text-sm font-medium">Local</label>
        <input
          id="jogo-local"
          className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          value={form.local}
          onChange={(e) => setForm((f) => ({ ...f, local: e.target.value }))}
        />
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-forest-700"
          checked={form.mandante}
          onChange={(e) => setForm((f) => ({ ...f, mandante: e.target.checked }))}
        />
        Goiás F.A. manda o jogo
      </label>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="jogo-pontos-pro" className="mb-1 block text-sm font-medium">
            Pontos do Goiás F.A. <span className="font-normal text-slate-600">(opcional)</span>
          </label>
          <input
            id="jogo-pontos-pro"
            min={0}
            inputMode="numeric"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.golsPro ?? ""}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                golsPro: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
          />
        </div>
        <div>
          <label htmlFor="jogo-pontos-contra" className="mb-1 block text-sm font-medium">
            Pontos do adversário <span className="font-normal text-slate-600">(opcional)</span>
          </label>
          <input
            id="jogo-pontos-contra"
            min={0}
            inputMode="numeric"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.golsContra ?? ""}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                golsContra: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
          />
        </div>
      </div>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-forest-700"
          checked={form.ativo}
          onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
        />
        Ativo (visível na agenda)
      </label>

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

      <p className="-mt-2 text-xs text-slate-600">Preencha os pontos depois do jogo pra mostrar o placar.</p>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando}
          className={botaoPrimario}
        >
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Adicionar jogo"}
        </button>
        <Link
          href="/admin/agenda"
          className={botaoSecundario}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
