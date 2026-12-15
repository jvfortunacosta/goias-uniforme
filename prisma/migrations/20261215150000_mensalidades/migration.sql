-- CreateTable
CREATE TABLE "PlanoMensalidade" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlanoMensalidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracaoMensalidade" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "diaVencimento" INTEGER NOT NULL DEFAULT 10,
    "cobrancaAutomatica" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ConfiguracaoMensalidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atleta" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "dataNascimento" DATE,
    "responsavelNome" TEXT,
    "responsavelCpf" TEXT,
    "responsavelEmail" TEXT,
    "responsavelTelefone" TEXT,
    "planoId" TEXT NOT NULL,
    "valorEspecialCents" INTEGER,
    "cobrarDesde" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "observacoes" TEXT,
    "asaasClienteId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Atleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mensalidade" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "valorCents" INTEGER NOT NULL,
    "vencimento" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'aberta',
    "pagoEm" DATE,
    "formaPagamento" TEXT,
    "pagoManualmente" BOOLEAN NOT NULL DEFAULT false,
    "asaasCobrancaId" TEXT,
    "linkPagamento" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mensalidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricoAtleta" (
    "id" TEXT NOT NULL,
    "atletaId" TEXT NOT NULL,
    "mensalidadeId" TEXT,
    "tipo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "autor" TEXT,
    "chave" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricoAtleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoAsaas" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "recebidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoAsaas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Atleta_ativo_nome_idx" ON "Atleta"("ativo", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "Mensalidade_asaasCobrancaId_key" ON "Mensalidade"("asaasCobrancaId");

-- CreateIndex
CREATE INDEX "Mensalidade_competencia_status_idx" ON "Mensalidade"("competencia", "status");

-- CreateIndex
CREATE INDEX "Mensalidade_status_vencimento_idx" ON "Mensalidade"("status", "vencimento");

-- CreateIndex
CREATE UNIQUE INDEX "Mensalidade_atletaId_competencia_key" ON "Mensalidade"("atletaId", "competencia");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricoAtleta_chave_key" ON "HistoricoAtleta"("chave");

-- CreateIndex
CREATE INDEX "HistoricoAtleta_atletaId_criadoEm_idx" ON "HistoricoAtleta"("atletaId", "criadoEm");

-- CreateIndex
CREATE INDEX "HistoricoAtleta_mensalidadeId_idx" ON "HistoricoAtleta"("mensalidadeId");

-- AddForeignKey
ALTER TABLE "Atleta" ADD CONSTRAINT "Atleta_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "PlanoMensalidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mensalidade" ADD CONSTRAINT "Mensalidade_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoAtleta" ADD CONSTRAINT "HistoricoAtleta_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoAtleta" ADD CONSTRAINT "HistoricoAtleta_mensalidadeId_fkey" FOREIGN KEY ("mensalidadeId") REFERENCES "Mensalidade"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Valores iniciais. Dá pra mudar no painel, em Mensalidades > Configurar.
INSERT INTO "PlanoMensalidade" ("id", "nome", "valorCents", "ordem") VALUES
  ('fullpad', 'Fullpad', 7500, 1),
  ('academy', 'Academy', 7500, 2),
  ('flag', 'Flag', 5000, 3),
  ('fullpad-flag', 'Fullpad + Flag', 10000, 4);
INSERT INTO "ConfiguracaoMensalidade" ("id") VALUES (1);

-- CPF e dados de menores: ninguém lê estas tabelas pela API pública do
-- Supabase. O site usa o papel dono do banco, que não é afetado.
ALTER TABLE "PlanoMensalidade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConfiguracaoMensalidade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Atleta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Mensalidade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HistoricoAtleta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventoAsaas" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format(
        'REVOKE ALL ON "PlanoMensalidade", "ConfiguracaoMensalidade", "Atleta", "Mensalidade", "HistoricoAtleta", "EventoAsaas" FROM %I',
        papel
      );
    END IF;
  END LOOP;
END $$;
