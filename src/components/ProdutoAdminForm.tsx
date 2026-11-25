"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TAMANHOS_MASCULINO, TAMANHOS_FEMININO, CATEGORIAS_PRODUTO } from "@/lib/constants";
import { ImageUploadField } from "@/components/ImageUploadField";
import { formatCents } from "@/lib/format";
import { promocaoDoProduto } from "@/lib/promocao";

export type ProdutoFormData = {
  id?: number;
  nome: string;
  descricao: string;
  precoCents: number;
  precoOriginalCents: number | null;
  seloPromocao: string | null;
  imagemUrl: string;
  categoria: string;
  tamanhos: string[];
  cores: string[];
  permitePersonalizacao: boolean;
  ativo: boolean;
  pesoGramas: number;
  alturaCm: number;
  larguraCm: number;
  comprimentoCm: number;
};

const VAZIO: ProdutoFormData = {
  nome: "",
  descricao: "",
  precoCents: 0,
  precoOriginalCents: null,
  seloPromocao: null,
  imagemUrl: "",
  categoria: "",
  tamanhos: [],
  cores: [],
  permitePersonalizacao: false,
  ativo: true,
  pesoGramas: 300,
  alturaCm: 3,
  larguraCm: 25,
  comprimentoCm: 32,
};

function centsParaTexto(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function textoParaCents(texto: string) {
  return Math.round(parseFloat(texto.replace(".", "").replace(",", ".")) * 100);
}

// Prévia do desconto enquanto o admin digita, ex.: "De R$ 240,00 por R$ 156,00: 35% off."
function descontoTexto(precoTexto: string, originalTexto: string): string | null {
  const preco = textoParaCents(precoTexto);
  const original = textoParaCents(originalTexto);
  if (isNaN(preco) || isNaN(original)) return null;
  const promocao = promocaoDoProduto({ precoCents: preco, precoOriginalCents: original });
  if (!promocao) return null;
  return `De ${formatCents(original)} por ${formatCents(preco)}: ${promocao.percentual}% off.`;
}

export function ProdutoAdminForm({
  produtoInicial,
}: {
  produtoInicial?: ProdutoFormData;
}) {
  const router = useRouter();
  const editando = Boolean(produtoInicial?.id);

  const [form, setForm] = useState<ProdutoFormData>(produtoInicial ?? VAZIO);
  const [precoTexto, setPrecoTexto] = useState(
    produtoInicial ? centsParaTexto(produtoInicial.precoCents) : ""
  );
  const [precoOriginalTexto, setPrecoOriginalTexto] = useState(
    produtoInicial?.precoOriginalCents ? centsParaTexto(produtoInicial.precoOriginalCents) : ""
  );
  const [coresTexto, setCoresTexto] = useState((produtoInicial?.cores ?? []).join(", "));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function toggleTamanho(t: string) {
    setForm((f) => ({
      ...f,
      tamanhos: f.tamanhos.includes(t)
        ? f.tamanhos.filter((x) => x !== t)
        : [...f.tamanhos, t],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    const precoCents = textoParaCents(precoTexto);
    if (!precoTexto || isNaN(precoCents) || precoCents < 0) {
      setErro("Preço inválido.");
      return;
    }
    const precoOriginalCents = precoOriginalTexto.trim()
      ? textoParaCents(precoOriginalTexto)
      : null;
    if (precoOriginalCents !== null && (isNaN(precoOriginalCents) || precoOriginalCents <= precoCents)) {
      setErro("O preço original precisa ser maior que o preço de venda. Deixe vazio para tirar a promoção.");
      return;
    }
    if (!form.imagemUrl) {
      setErro("Envie uma imagem do produto.");
      return;
    }

    const payload = {
      ...form,
      precoCents,
      precoOriginalCents,
      seloPromocao: form.seloPromocao?.trim() || null,
      cores: coresTexto
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
    };

    setEnviando(true);
    try {
      const res = await fetch(
        editando ? `/api/admin/produtos/${produtoInicial!.id}` : "/api/admin/produtos",
        {
          method: editando ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível salvar o produto.");
        setEnviando(false);
        return;
      }
      router.push("/admin/produtos");
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="produto-nome" className="mb-1 block text-sm font-medium">Nome</label>
          <input
            id="produto-nome"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.nome}
            onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
          />
        </div>
        <div>
          <label htmlFor="produto-categoria" className="mb-1 block text-sm font-medium">Categoria</label>
          <select
            id="produto-categoria"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.categoria}
            onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
          >
            <option value="" disabled>
              Escolha uma categoria
            </option>
            {CATEGORIAS_PRODUTO.map((c) => (
              <option key={c.valor} value={c.valor}>
                {c.label}
              </option>
            ))}
            {form.categoria && !CATEGORIAS_PRODUTO.some((c) => c.valor === form.categoria) && (
              <option value={form.categoria}>{form.categoria}</option>
            )}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="produto-descricao" className="mb-1 block text-sm font-medium">Descrição</label>
        <textarea
          id="produto-descricao"
          className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
          rows={3}
          value={form.descricao}
          onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="produto-preco" className="mb-1 block text-sm font-medium">Preço (R$)</label>
          <input
            id="produto-preco"
            inputMode="decimal"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={precoTexto}
            onChange={(e) => setPrecoTexto(e.target.value)}
            placeholder="155,00"
          />
          <p className="mt-1 text-xs text-slate-500">Valor cobrado do cliente.</p>
        </div>
        <div>
          <label htmlFor="produto-cores" className="mb-1 block text-sm font-medium">Cores (separadas por vírgula)</label>
          <input
            id="produto-cores"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={coresTexto}
            onChange={(e) => setCoresTexto(e.target.value)}
            placeholder="Branca, Verde"
          />
        </div>
      </div>

      <fieldset className="rounded-lg border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium">Promoção (opcional)</legend>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="produto-preco-original" className="mb-1 block text-sm font-medium">Preço original (R$)</label>
            <input
              id="produto-preco-original"
              inputMode="decimal"
              className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
              value={precoOriginalTexto}
              onChange={(e) => setPrecoOriginalTexto(e.target.value)}
              placeholder="240,00"
            />
          </div>
          <div>
            <label htmlFor="produto-selo" className="mb-1 block text-sm font-medium">Selo</label>
            <input
              id="produto-selo"
              maxLength={30}
              className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
              value={form.seloPromocao ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, seloPromocao: e.target.value }))}
              placeholder="Black Friday"
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {descontoTexto(precoTexto, precoOriginalTexto) ??
            "O preço original aparece riscado na loja, com o selo e o % de desconto. Para encerrar a promoção, apague o preço original e volte o preço de venda."}
        </p>
      </fieldset>

      <div>
        <label className="mb-1 block text-sm font-medium">Tamanhos disponíveis · Masculino</label>
        <div className="flex flex-wrap gap-2">
          {TAMANHOS_MASCULINO.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => toggleTamanho(t)}
              aria-pressed={form.tamanhos.includes(t)}
              className={`min-h-11 min-w-11 rounded-md border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
                form.tamanhos.includes(t)
                  ? "border-forest-700 bg-forest-700 text-white"
                  : "border-slate-300 hover:border-forest-400"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Tamanhos disponíveis · Feminino</label>
        <div className="flex flex-wrap gap-2">
          {TAMANHOS_FEMININO.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => toggleTamanho(t)}
              aria-pressed={form.tamanhos.includes(t)}
              className={`min-h-11 min-w-11 rounded-md border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 ${
                form.tamanhos.includes(t)
                  ? "border-forest-700 bg-forest-700 text-white"
                  : "border-slate-300 hover:border-forest-400"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div>
          <label htmlFor="produto-pesoGramas" className="mb-1 block text-sm font-medium">Peso (g)</label>
          <input
            id="produto-pesoGramas"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.pesoGramas}
            onChange={(e) => setForm((f) => ({ ...f, pesoGramas: Number(e.target.value) }))}
          />
        </div>
        <div>
          <label htmlFor="produto-alturaCm" className="mb-1 block text-sm font-medium">Altura (cm)</label>
          <input
            id="produto-alturaCm"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.alturaCm}
            onChange={(e) => setForm((f) => ({ ...f, alturaCm: Number(e.target.value) }))}
          />
        </div>
        <div>
          <label htmlFor="produto-larguraCm" className="mb-1 block text-sm font-medium">Largura (cm)</label>
          <input
            id="produto-larguraCm"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.larguraCm}
            onChange={(e) => setForm((f) => ({ ...f, larguraCm: Number(e.target.value) }))}
          />
        </div>
        <div>
          <label htmlFor="produto-comprimentoCm" className="mb-1 block text-sm font-medium">Comprimento (cm)</label>
          <input
            id="produto-comprimentoCm"
            type="number"
            className="min-h-11 w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-sm focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20"
            value={form.comprimentoCm}
            onChange={(e) => setForm((f) => ({ ...f, comprimentoCm: Number(e.target.value) }))}
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-slate-500">
        Peso e dimensões da unidade embalada, usados pro cálculo automático de frete.
      </p>

      <div className="flex gap-6">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-forest-700"
            checked={form.permitePersonalizacao}
            onChange={(e) =>
              setForm((f) => ({ ...f, permitePersonalizacao: e.target.checked }))
            }
          />
          Permite nome e número personalizados
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-forest-700"
            checked={form.ativo}
            onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
          />
          Ativo (visível na loja)
        </label>
      </div>

      <ImageUploadField
        label="Imagem"
        value={form.imagemUrl}
        onChange={(url) => setForm((f) => ({ ...f, imagemUrl: url }))}
        required
      />

      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={enviando}
          aria-busy={enviando}
          className="min-h-11 rounded-md bg-forest-700 px-5 font-heading font-bold uppercase tracking-wide text-white transition hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          {enviando ? "Salvando..." : editando ? "Salvar alterações" : "Criar produto"}
        </button>
        <Link
          href="/admin/produtos"
          className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-5 text-sm font-medium text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
