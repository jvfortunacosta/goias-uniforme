"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { botaoPrimario, cartao } from "@/components/AdminUi";
import { CamposVideo, type DadosVideo } from "@/components/videoteca/CamposVideo";
import { enviarJson } from "@/lib/enviarJson";
import { TAMANHO_MAXIMO, TIPOS_VIDEO } from "@/lib/videotecaSchema";

/** Manda o arquivo direto pro depósito, com progresso (fetch não informa). */
function mandar(url: string, arquivo: File, aoAndar: (p: number) => void) {
  return new Promise<boolean>((ok) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", arquivo.type);
    x.upload.onprogress = (e) => e.lengthComputable && aoAndar(Math.round((e.loaded / e.total) * 100));
    x.onload = () => ok(x.status >= 200 && x.status < 300);
    x.onerror = () => ok(false);
    x.send(arquivo);
  });
}

export function EnviarVideoForm() {
  const router = useRouter();
  const [dados, setDados] = useState<DadosVideo>({ titulo: "", descricao: "", modalidade: "fullpad", unidades: [] });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (progresso === null) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [progresso]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!arquivo) return setErro("Escolha o vídeo.");
    if (!(arquivo.type in TIPOS_VIDEO)) return setErro("Use um vídeo MP4, MOV ou WebM.");
    if (arquivo.size > TAMANHO_MAXIMO) return setErro("O vídeo passa de 1 GB. Corte ou diminua a qualidade.");
    setErro(null);
    setProgresso(0);
    const r = await enviarJson<{ id: string; envio: string }>("POST", "/api/admin/videoteca", {
      ...dados,
      tipo: arquivo.type,
      tamanhoBytes: arquivo.size,
    });
    if (!r.ok) {
      setProgresso(null);
      return setErro(r.erro);
    }
    const chegou = await mandar(r.dados.envio, arquivo, setProgresso);
    const fim = chegou ? await enviarJson("PATCH", `/api/admin/videoteca/${r.dados.id}`) : null;
    setProgresso(null);
    if (!fim?.ok) {
      // Não deixa um registro vazio na lista.
      await enviarJson("DELETE", `/api/admin/videoteca/${r.dados.id}`);
      return setErro(fim && !fim.ok ? fim.erro : "O envio foi interrompido. Confira a internet e tente de novo.");
    }
    router.push(`/admin/videoteca/${r.dados.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className={`max-w-xl space-y-4 p-5 ${cartao}`}>
      <label className="block text-sm font-medium">
        Arquivo (MP4, MOV ou WebM, até 1 GB)
        <input
          type="file"
          accept={Object.keys(TIPOS_VIDEO).join(",")}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setArquivo(f);
            if (f && !dados.titulo) setDados((d) => ({ ...d, titulo: f.name.replace(/\.\w+$/, "").slice(0, 100) }));
          }}
          className="mt-1 block min-h-11 w-full text-[15px] file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-solid file:border-painel-controle file:bg-white file:px-4 file:text-sm file:font-medium"
        />
      </label>
      <CamposVideo dados={dados} aoMudar={setDados} />
      {progresso !== null && (
        <div>
          <progress max={100} value={progresso} aria-label="Envio do vídeo" className="h-2 w-full accent-forest-500" />
          <p className="text-sm text-painel-suave">Enviando, {progresso}%. Não feche esta página.</p>
        </div>
      )}
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      <button type="submit" disabled={progresso !== null} className={botaoPrimario}>
        {progresso !== null ? "Enviando..." : "Enviar vídeo"}
      </button>
    </form>
  );
}
