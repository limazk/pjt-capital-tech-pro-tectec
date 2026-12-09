# Capital Tech Pro

Loja Next.js em preparação. Vendas reais bloqueadas. Etapa 1: base e checkout de teste. Etapa 2: banco Postgres/Supabase, reservas de estoque, idempotência e pedidos de teste. Etapa 3: conciliação financeira sandbox e baixa transacional de estoque.

## Executar
Node.js 22.13+.
```bash
cd capitaltechpro-checkout
npm install
npm test
npm run typecheck
npm run build
npm run dev
```
Abra http://localhost:3000. Para hospedagem use capitaltechpro-checkout como raiz.

## Banco e checkout de teste
Siga [db/README.md](db/README.md) para criar um banco isolado, aplicar o SQL e executar testes. Copie .env.local.example para .env.local. Somente use MP_ACCESS_TOKEN de teste TEST-, MP_TEST_CHECKOUT_ENABLED=true e URL HTTPS de homologação. Não use credenciais reais. O gateway sandbox ainda precisa ser homologado. A etapa 3 implementa conciliação sandbox opt-in; siga [db/PAYMENTS.md](db/PAYMENTS.md). Não configure notificações reais.

## Pendências
- Provisionar Supabase dedicado, aplicar SQL e rodar testes e advisors.
- Confirmar homologação, estoque, preço e fotos do LE-407.
- Homologar conciliação sandbox, implementar auditoria imutável, rotina periódica de recuperação e resolução administrativa de pagamentos em revisão.
- Implementar rate limiting, limpeza de pedidos, administração autenticada, frete, políticas, notificações.
- Gerar lockfile e validar dependências, build e integração sandbox. Não trocar apenas o token para ir a produção.

## Administração sandbox
Etapa 4: [configuração e limites do painel /admin](db/ADMIN.md). Aplicar 003 após 001 e 002. Vendas reais permanecem bloqueadas.

## Experiência de compra
Etapa 5: [carrinho, catálogo, frete e acompanhamento sandbox](db/STOREFRONT.md). Aplicar 004 após 001–003. Checkout separado por SKU; vendas reais bloqueadas.

## Marketing e conversão
Etapa 6: [campanhas, SEO, cupons e métricas de teste](db/MARKETING.md). Aplicar 005 após 001–004. Vendas reais e indexação bloqueadas.
