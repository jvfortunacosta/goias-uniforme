-- Senha do atleta e do responsável. Só acrescenta.
SET LOCAL lock_timeout = '5s';

CREATE TABLE "SenhaAtleta" (
    "email" TEXT NOT NULL,
    "senhaHash" TEXT,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoAte" TIMESTAMP(3),
    "linkHash" TEXT,
    "linkExpiraEm" TIMESTAMP(3),
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SenhaAtleta_pkey" PRIMARY KEY ("email")
);

CREATE UNIQUE INDEX "SenhaAtleta_linkHash_key" ON "SenhaAtleta"("linkHash");

ALTER TABLE "CadastroPendente" ADD COLUMN "senhaHash" TEXT;

-- Sem acesso pela API pública do Supabase.
ALTER TABLE "SenhaAtleta" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "SenhaAtleta" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
