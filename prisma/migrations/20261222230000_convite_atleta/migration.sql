-- Convite por link e cadastros esperando aprovação. Só acrescenta.
SET LOCAL lock_timeout = '5s';

CREATE TABLE "ConviteAtleta" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "criadoPor" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConviteAtleta_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CadastroPendente" (
    "id" TEXT NOT NULL,
    "conviteId" TEXT NOT NULL,
    "dados" JSONB NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CadastroPendente_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ConviteAtleta_token_key" ON "ConviteAtleta"("token");
CREATE INDEX "CadastroPendente_conviteId_idx" ON "CadastroPendente"("conviteId");
CREATE INDEX "CadastroPendente_criadoEm_idx" ON "CadastroPendente"("criadoEm");

ALTER TABLE "CadastroPendente" ADD CONSTRAINT "CadastroPendente_conviteId_fkey" FOREIGN KEY ("conviteId") REFERENCES "ConviteAtleta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sem acesso pela API pública do Supabase.
ALTER TABLE "ConviteAtleta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CadastroPendente" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON "ConviteAtleta", "CadastroPendente" FROM %I', papel);
    END IF;
  END LOOP;
END $$;
