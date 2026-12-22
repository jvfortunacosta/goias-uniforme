# Goiás F.A.

Site e sistema de gestão da equipe de futebol americano **Goiás F.A.**: página institucional, loja de uniformes, seletiva, mensalidades, playbook e área do atleta.

🔗 **Site:** [goiasfa.vercel.app](https://goiasfa.vercel.app)

## O que o sistema faz

**Site público**
- Início, notícias, vídeos, agenda de jogos e página de sócio.
- Loja de uniformes por lote, com personalização, frete pelo Melhor Envio e pagamento pelo Mercado Pago. O preço e o frete são sempre recalculados no servidor.
- Inscrição paga na seletiva. As edições ficam em `src/lib/seletivaEvento.ts`.

**Área do atleta (`/atleta`)**
- Entrada com e-mail e senha. A senha é criada no cadastro pelo convite ou num link que a equipe manda pela ficha.
- Quem esquece a senha troca com um código por e-mail. A equipe também pode mandar o link ou trocar a senha na ficha.
- Mensalidades, acordos e histórico de pagamento, só de quem paga. Se o atleta é menor, quem vê é o responsável.
- Débito automático no cartão, opcional: quem paga cadastra o cartão na página do Asaas e a mensalidade cai sozinha todo mês.
- Cadastro por link de convite: o atleta preenche e a equipe aprova em `/admin/atletas/convite`.
- Jogadas prontas e vídeos da modalidade e da unidade do atleta, com a marcação "estudei".

**Painel da equipe (`/admin`)**, com permissão por seção
- Loja: pedidos, produtos, resumo de produção e configuração.
- Conteúdo, seletiva e usuários.
- Mensalidades: cadastro, cobrança pelo Asaas, baixa manual, acordos para atrasados e lembretes por e-mail e WhatsApp.
- Playbook: prancheta com desenho livre ou na grade, animação das jogadas e quem já estudou.
- Vídeos de jogada: envio, cortes e desenho sobre um quadro.

## Tecnologia

| Camada | O que usa |
|---|---|
| Aplicação | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Zod |
| Banco de dados | PostgreSQL (Supabase) com Prisma |
| Pagamentos | Mercado Pago (loja e seletiva) e Asaas (mensalidades) |
| Mensagens | Resend (e-mail) e API oficial do WhatsApp |
| Arquivos | Cloudflare R2: um bucket público de imagens e um privado de vídeos |
| Hospedagem | Vercel, em São Paulo, com rotina diária das mensalidades |

## Rodar no computador

```bash
npm install
cp .env.example .env   # preencha com valores de teste
npx prisma migrate dev
npm run db:seed
npm run dev
```

Use um banco local. Nunca rode `migrate dev`, o seed ou os testes apontando para o banco de produção.

## Testes

```bash
npm run test:playbook
npm run test:seguranca
npm run test:mensalidades
npm run test:atleta
```

Os testes que gravam no banco só rodam com `MENSALIDADES_BANCO_DE_TESTE=1` (ou `SEGURANCA_BANCO_DE_TESTE=1`) e um banco local. Eles apagam os dados desse banco.

## Publicar

Quando houver migração nova, aplique no banco antes de publicar o site:

```bash
npx prisma migrate deploy
```

Toda tabela nova precisa ligar o RLS e tirar o acesso de `anon` e `authenticated` na própria migração. Toda página ou rota nova do painel começa com `exigirPagina` ou `barrarApi` (`src/lib/sessao.ts`), e as do atleta com `exigirAtleta` (`src/lib/sessaoAtleta.ts`).

## Ligar os serviços opcionais

Sem as chaves, cada recurso fica desligado e o resto do site funciona normalmente.

### Mensalidades pelo Asaas
Preencha `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN` e `CRON_SECRET`. No Asaas, cadastre o webhook em `/api/webhooks/asaas` com o mesmo token. Com a chave de teste, os e-mails vão só para `MENSALIDADES_EMAIL_TESTE`.

**Débito automático no cartão.** Começa desligado: liga em Mensalidades → Configurações. Antes de ligar:
- No webhook do Asaas, marque também os eventos de **assinatura**, além dos de cobrança.
- Em Minha Conta → Informações do Asaas, o site da empresa precisa ser o mesmo domínio do site, porque o Asaas só devolve o atleta para o domínio cadastrado.

Como funciona:
- O atleta abre o Checkout do Asaas pela área dele e digita o cartão lá. O número nunca passa pelo site.
- O Asaas cria uma assinatura mensal no dia de vencimento. Cada cobrança dela fica ligada à mensalidade do mês, e a baixa segue igual às outras formas de pagamento.
- O primeiro mês cobrado é o primeiro que ainda não venceu. Os atrasados continuam no botão Pagar.
- Quem está no débito não recebe aviso antes do vencimento. Se o cartão recusar, o mês fica em aberto e os avisos de atraso saem com o link.
- Mês isento, pago na mão ou em acordo não é cobrado: a cobrança do cartão daquele mês é apagada.
- Desativar o atleta encerra a assinatura. A equipe também pode desligar pela ficha, e o atleta pela área dele.
- Mudar o dia de vencimento não muda as assinaturas que já existem.

### Vídeos de jogada
Os vídeos podem mostrar menores, então o bucket **não pode ter acesso público**.

1. No Cloudflare R2, crie um bucket separado do de imagens. Não ligue o endereço `r2.dev` nem um domínio próprio nele.
2. Dê à chave de `R2_ACCESS_KEY_ID` permissão de leitura e escrita também nesse bucket.
3. Nas configurações do bucket, cadastre esta regra de CORS, com o endereço do site (se o domínio próprio entrar no ar, acrescente-o):

```json
[
  {
    "AllowedOrigins": ["https://goiasfa.vercel.app"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

4. Coloque o nome do bucket em `R2_VIDEOS_BUCKET` e publique o site de novo.

### Lembretes por WhatsApp
1. Crie a conta do WhatsApp Business na Meta com um número só do time.
2. Cadastre um modelo chamado `lembrete_mensalidade`, categoria Utilidade, idioma Português (BR), com este texto:

```text
Olá, {{1}}! Lembrete do Goiás F.A.: {{2}}, no valor de {{3}}, {{4}}.
Para pagar por Pix, boleto ou cartão: {{5}}
Se já pagou, pode desconsiderar.
```

3. Depois da aprovação, preencha `WHATSAPP_TOKEN` (token permanente) e `WHATSAPP_NUMERO_ID`.

Só recebe quem autorizou no cadastro. Com a chave de teste do Asaas, tudo vai para `WHATSAPP_TESTE`.

## Mais detalhes

O arquivo [`CONTEXTO-E-APRENDIZADOS.md`](./CONTEXTO-E-APRENDIZADOS.md) reúne as regras da loja e os aprendizados com o Mercado Pago.

Desenvolvido por [João Victor Fortuna Costa](https://github.com/jvfortunacosta).
