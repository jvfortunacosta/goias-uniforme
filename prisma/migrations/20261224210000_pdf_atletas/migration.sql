-- O treinador decide se os atletas geram o PDF do playbook. Só acrescenta coluna.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "ConfiguracaoLoja" ADD COLUMN "pdfAtletas" BOOLEAN NOT NULL DEFAULT true;
