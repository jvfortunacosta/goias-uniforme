-- Call sheet: a folha de chamadas do treinador. Só cria uma tabela.
SET LOCAL lock_timeout = '5s';

CREATE TABLE "CallSheet" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "modalidade" TEXT NOT NULL,
    "blocos" JSONB NOT NULL,
    "opcoes" JSONB NOT NULL,
    "atualizadoPor" TEXT NOT NULL DEFAULT '',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CallSheet_pkey" PRIMARY KEY ("id")
);

-- Fecha o acesso público do Supabase, como nas outras tabelas.
ALTER TABLE "CallSheet" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "CallSheet" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
