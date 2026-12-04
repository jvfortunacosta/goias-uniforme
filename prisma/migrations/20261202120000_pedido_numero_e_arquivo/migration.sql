-- Número curto do pedido (#0034). Os pedidos que já existem recebem números
-- na ordem em que foram criados; os novos seguem a sequência.
ALTER TABLE "Pedido" ADD COLUMN "numero" INTEGER;

UPDATE "Pedido" AS p
SET "numero" = o.n
FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "dataCriacao", "id") AS n FROM "Pedido") AS o
WHERE p."id" = o."id";

CREATE SEQUENCE "Pedido_numero_seq" OWNED BY "Pedido"."numero";
SELECT setval('"Pedido_numero_seq"', COALESCE((SELECT MAX("numero") FROM "Pedido"), 0) + 1, false);

ALTER TABLE "Pedido"
  ALTER COLUMN "numero" SET DEFAULT nextval('"Pedido_numero_seq"'),
  ALTER COLUMN "numero" SET NOT NULL;

CREATE UNIQUE INDEX "Pedido_numero_key" ON "Pedido"("numero");

-- Pedido de teste ou descartado: sai das listas, das contagens e da produção.
ALTER TABLE "Pedido" ADD COLUMN "arquivadoEm" TIMESTAMP(3);
