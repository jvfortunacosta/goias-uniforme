export type Resposta<T> = { ok: true; dados: T } | { ok: false; erro: string; campos?: Record<string, string>; completar?: boolean };

/** Chamada às rotas do painel, com erro sempre em texto pronto pra mostrar. */
export async function enviarJson<T = unknown>(metodo: string, url: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const res = await fetch(url, {
      method: metodo,
      headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const dados = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, dados: dados as T };
    return {
      ok: false,
      erro: dados.error ?? "Não foi possível concluir. Tente novamente.",
      campos: dados.campos,
      completar: dados.completar,
    };
  } catch {
    return { ok: false, erro: "Falha de conexão. Tente novamente." };
  }
}
