-- Débito automático no cartão (assinatura no Asaas). Só acrescenta colunas.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "Atleta" ADD COLUMN "asaasAssinaturaId" TEXT,
ADD COLUMN "asaasCheckoutId" TEXT,
ADD COLUMN "checkoutCriadoEm" TIMESTAMP(3),
ADD COLUMN "cartaoDebito" TEXT;

CREATE UNIQUE INDEX "Atleta_asaasAssinaturaId_key" ON "Atleta"("asaasAssinaturaId");

ALTER TABLE "ConfiguracaoMensalidade" ADD COLUMN "debitoAutomatico" BOOLEAN NOT NULL DEFAULT false;
