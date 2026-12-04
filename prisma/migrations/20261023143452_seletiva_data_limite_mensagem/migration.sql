-- AlterTable
ALTER TABLE "ConfiguracaoLoja" ADD COLUMN     "seletivaDataLimite" TIMESTAMP(3),
ADD COLUMN     "seletivaMensagemEncerramento" TEXT NOT NULL DEFAULT 'A Seletiva Goiás F.A. 2026 já aconteceu. Obrigado a todos que participaram! Fique de olho no site para a próxima seletiva.';
