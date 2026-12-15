-- Fecha o acesso público às tabelas. O site não é afetado: ele entra no banco
-- como dono das tabelas. Nenhum registro é lido, alterado ou apagado.

-- Se alguma tabela estiver ocupada, desiste em vez de travar a loja.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "AdminLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminUser" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConfiguracaoLoja" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InscricaoSeletiva" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ItemPedido" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Jogo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MensagemContato" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Noticia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Pedido" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Produto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Video" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE papel TEXT;
BEGIN
  -- A tabela de controle do Prisma não existe no banco temporário que ele usa
  -- pra conferir as migrações.
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
  END IF;

  -- Estes papéis só existem no Supabase.
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = papel) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', papel);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', papel);
    END IF;
  END LOOP;
END $$;
