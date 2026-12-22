-- Cria a tabela do playbook. Só acrescenta: nenhuma tabela ou registro que já
-- existe é alterado ou apagado.

-- CreateTable
CREATE TABLE "Jogada" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "modalidade" TEXT NOT NULL,
    "unidade" TEXT NOT NULL,
    "formacao" TEXT NOT NULL DEFAULT '',
    "situacoes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "descricao" TEXT NOT NULL DEFAULT '',
    "desenho" JSONB NOT NULL,
    "pronta" BOOLEAN NOT NULL DEFAULT false,
    "criadoPor" TEXT NOT NULL DEFAULT '',
    "atualizadoPor" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Jogada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Jogada_modalidade_unidade_nome_idx" ON "Jogada"("modalidade", "unidade", "nome");

-- Ninguém lê esta tabela pela API pública do Supabase. O site usa o papel
-- dono do banco, que não é afetado.
ALTER TABLE "Jogada" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "Jogada" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
