-- Acesso do atleta, acordos de atrasados, estudo das jogadas e vídeos. Só
-- acrescenta: nenhum registro que já existe é alterado ou apagado.

-- Se uma tabela estiver ocupada, desiste em vez de travar o site.
SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "Atleta" ADD COLUMN     "aceitaWhatsapp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "modalidades" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "posicao" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "unidades" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Mensalidade" ADD COLUMN     "acordoId" TEXT;

-- CreateTable
CREATE TABLE "Acordo" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ativo',
    "totalCents" INTEGER NOT NULL,
    "criadoPor" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradoEm" TIMESTAMP(3),

    CONSTRAINT "Acordo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParcelaAcordo" (
    "id" TEXT NOT NULL,
    "acordoId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "vencimento" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'aberta',
    "pagoEm" DATE,
    "formaPagamento" TEXT,
    "asaasCobrancaId" TEXT,
    "linkPagamento" TEXT,

    CONSTRAINT "ParcelaAcordo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EstudoJogada" (
    "jogadaId" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EstudoJogada_pkey" PRIMARY KEY ("jogadaId","atletaId")
);

-- CreateTable
CREATE TABLE "VideoTreino" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "modalidade" TEXT NOT NULL,
    "unidades" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "chave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamanhoBytes" INTEGER NOT NULL,
    "enviado" BOOLEAN NOT NULL DEFAULT false,
    "publicado" BOOLEAN NOT NULL DEFAULT false,
    "criadoPor" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VideoTreino_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorteVideo" (
    "id" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "jogadaId" TEXT,
    "titulo" TEXT NOT NULL,
    "comentario" TEXT NOT NULL DEFAULT '',
    "inicioMs" INTEGER NOT NULL,
    "fimMs" INTEGER NOT NULL,
    "quadroMs" INTEGER,
    "desenho" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorteVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodigoAtleta" (
    "email" TEXT NOT NULL,
    "codigoHash" TEXT NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CodigoAtleta_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "SessaoAtleta" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SessaoAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Acordo_atletaId_status_idx" ON "Acordo"("atletaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ParcelaAcordo_asaasCobrancaId_key" ON "ParcelaAcordo"("asaasCobrancaId");

-- CreateIndex
CREATE INDEX "ParcelaAcordo_status_vencimento_idx" ON "ParcelaAcordo"("status", "vencimento");

-- CreateIndex
CREATE UNIQUE INDEX "ParcelaAcordo_acordoId_numero_key" ON "ParcelaAcordo"("acordoId", "numero");

-- CreateIndex
CREATE INDEX "EstudoJogada_atletaId_idx" ON "EstudoJogada"("atletaId");

-- CreateIndex
CREATE UNIQUE INDEX "VideoTreino_chave_key" ON "VideoTreino"("chave");

-- CreateIndex
CREATE INDEX "VideoTreino_enviado_publicado_criadoEm_idx" ON "VideoTreino"("enviado", "publicado", "criadoEm");

-- CreateIndex
CREATE INDEX "CorteVideo_videoId_inicioMs_idx" ON "CorteVideo"("videoId", "inicioMs");

-- CreateIndex
CREATE INDEX "CorteVideo_jogadaId_idx" ON "CorteVideo"("jogadaId");

-- CreateIndex
CREATE INDEX "SessaoAtleta_expiraEm_idx" ON "SessaoAtleta"("expiraEm");

-- CreateIndex
CREATE INDEX "Atleta_email_idx" ON "Atleta"("email");

-- CreateIndex
CREATE INDEX "Atleta_responsavelEmail_idx" ON "Atleta"("responsavelEmail");

-- CreateIndex
CREATE INDEX "Mensalidade_acordoId_idx" ON "Mensalidade"("acordoId");

-- AddForeignKey
ALTER TABLE "Mensalidade" ADD CONSTRAINT "Mensalidade_acordoId_fkey" FOREIGN KEY ("acordoId") REFERENCES "Acordo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acordo" ADD CONSTRAINT "Acordo_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParcelaAcordo" ADD CONSTRAINT "ParcelaAcordo_acordoId_fkey" FOREIGN KEY ("acordoId") REFERENCES "Acordo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstudoJogada" ADD CONSTRAINT "EstudoJogada_jogadaId_fkey" FOREIGN KEY ("jogadaId") REFERENCES "Jogada"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EstudoJogada" ADD CONSTRAINT "EstudoJogada_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorteVideo" ADD CONSTRAINT "CorteVideo_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "VideoTreino"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorteVideo" ADD CONSTRAINT "CorteVideo_jogadaId_fkey" FOREIGN KEY ("jogadaId") REFERENCES "Jogada"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ninguém lê estas tabelas pela API pública do Supabase. O site usa o papel
-- dono do banco, que não é afetado.
ALTER TABLE "Acordo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParcelaAcordo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EstudoJogada" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VideoTreino" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CorteVideo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CodigoAtleta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SessaoAtleta" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "Acordo", "ParcelaAcordo", "EstudoJogada", "VideoTreino", "CorteVideo", "CodigoAtleta", "SessaoAtleta" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
