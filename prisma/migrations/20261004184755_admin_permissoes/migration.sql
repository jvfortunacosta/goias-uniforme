-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "isMaster" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "permissoes" TEXT[] DEFAULT ARRAY[]::TEXT[];
