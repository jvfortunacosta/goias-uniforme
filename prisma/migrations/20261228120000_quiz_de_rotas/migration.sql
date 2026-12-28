-- Quiz de rotas da Sala de aula. Só cria uma tabela.
SET LOCAL lock_timeout = '5s';

CREATE TABLE "QuizDeRotas" (
    "atletaId" TEXT NOT NULL,
    "modalidade" TEXT NOT NULL,
    "melhor" INTEGER NOT NULL,
    "acertos" INTEGER NOT NULL,
    "erradas" INTEGER[],
    "vezes" INTEGER NOT NULL DEFAULT 1,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuizDeRotas_pkey" PRIMARY KEY ("atletaId", "modalidade")
);
ALTER TABLE "QuizDeRotas" ADD CONSTRAINT "QuizDeRotas_atletaId_fkey" FOREIGN KEY ("atletaId") REFERENCES "Atleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Fecha o acesso público do Supabase, como nas outras tabelas.
ALTER TABLE "QuizDeRotas" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "QuizDeRotas" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
