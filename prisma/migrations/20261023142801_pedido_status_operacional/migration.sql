-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "codigoRastreio" TEXT,
ADD COLUMN     "statusOperacional" TEXT,
ADD COLUMN     "statusOperacionalEm" TIMESTAMP(3);
