import type { Atleta } from "@prisma/client";
import { conteudoEhDoAtleta } from "./acessoAtletaRegras";
import { prisma } from "./prisma";

// Jogadas e vídeos que o atleta pode ver. Toda tela e rota do atleta busca por
// aqui, pra um rascunho ou algo de outra unidade nunca escapar.

type Quem = Pick<Atleta, "id" | "modalidades" | "unidades">;

export const jogadasDoAtleta = (a: Quem) =>
  prisma.jogada.findMany({
    where: { pronta: true, modalidade: { in: a.modalidades }, unidade: { in: a.unidades } },
    include: { estudos: { where: { atletaId: a.id } } },
    orderBy: [{ unidade: "asc" }, { nome: "asc" }],
  });

export async function jogadaDoAtleta(id: string, a: Quem) {
  const j = await prisma.jogada.findUnique({ where: { id }, include: { estudos: { where: { atletaId: a.id } } } });
  return j?.pronta && conteudoEhDoAtleta({ modalidade: j.modalidade, unidades: [j.unidade] }, a) ? j : null;
}

export async function videosDoAtleta(a: Quem) {
  const videos = await prisma.videoTreino.findMany({
    where: { enviado: true, publicado: true, modalidade: { in: a.modalidades } },
    include: { _count: { select: { cortes: true } } },
    orderBy: { criadoEm: "desc" },
  });
  return videos.filter((v) => conteudoEhDoAtleta(v, a));
}

export async function videoDoAtleta(id: string, a: Quem) {
  const v = await prisma.videoTreino.findUnique({
    where: { id },
    include: { cortes: { orderBy: { inicioMs: "asc" }, include: { jogada: true } } },
  });
  return v?.enviado && v.publicado && conteudoEhDoAtleta(v, a) ? v : null;
}

/** Vale marcar de novo quando a jogada mudou depois do estudo. */
export function situacaoDoEstudo(j: { atualizadoEm: Date; estudos: { em: Date }[] }): "nao" | "sim" | "mudou" {
  const estudo = j.estudos[0];
  if (!estudo) return "nao";
  return j.atualizadoEm > estudo.em ? "mudou" : "sim";
}
