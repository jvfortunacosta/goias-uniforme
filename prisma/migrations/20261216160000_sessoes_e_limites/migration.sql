-- Cria as tabelas de sessões do painel e de limites de uso. Só acrescenta:
-- nenhuma tabela ou registro que já existe é alterado ou apagado.

-- Se a tabela de contas estiver ocupada, desiste em vez de travar o painel.
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "SessaoAdmin" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SessaoAdmin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LimiteUso" (
    "chave" TEXT NOT NULL,
    "contagem" INTEGER NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LimiteUso_pkey" PRIMARY KEY ("chave")
);

-- CreateIndex
CREATE INDEX "SessaoAdmin_usuarioId_idx" ON "SessaoAdmin"("usuarioId");

-- CreateIndex
CREATE INDEX "LimiteUso_expiraEm_idx" ON "LimiteUso"("expiraEm");

-- AddForeignKey
ALTER TABLE "SessaoAdmin" ADD CONSTRAINT "SessaoAdmin_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ninguém lê estas tabelas pela API pública do Supabase. O site usa o papel
-- dono do banco, que não é afetado.
ALTER TABLE "SessaoAdmin" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LimiteUso" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "SessaoAdmin", "LimiteUso" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
