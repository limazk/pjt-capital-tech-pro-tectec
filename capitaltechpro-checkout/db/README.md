# Etapa 2 — banco de homologação

Não execute em projetos Euler ou em produção. Crie um projeto Supabase exclusivo de teste. Em SQL Editor, aplique uma vez 001_inventory_orders.sql. O seed histórico LE-407 fica inativo. Não contém dados de clientes. Configure SUPABASE_URL e SUPABASE_SERVER_KEY apenas no servidor (secret key ou service_role legado); nunca NEXT_PUBLIC. As funções são SECURITY INVOKER, tabelas têm RLS e nenhum acesso anon/authenticated. O servidor usa a Data API com grants explícitos. Não é necessário SDK adicional.

Para simular, em SQL Editor do projeto de teste, execute:
```sql
update public.ct_products set active=true where id='carregador-le-407' and demo_only;
```
Configure as variáveis da etapa 1 e HTTPS de teste. O catálogo consulta preço e disponibilidade do banco; não faz checkout se o banco não responder. O cliente envia UUID de idempotência. A reserva é atômica por SKU (READ COMMITTED, padrão PostgREST), dura 30 minutos e guarda título, preço em centavos e total. Reservas vencidas deixam de consumir estoque e são marcadas ao reservar novamente. Um único criador pode chamar o gateway; falhas ambíguas mantêm a reserva até expirar. Após aplicar 002, há confirmação financeira e baixa definitiva apenas de teste. Consulte [PAYMENTS.md](PAYMENTS.md). Não há reembolso automático nem pedidos reais. A consulta exige o ID do pedido e o UUID de tentativa; não há PII.

## Validação
Em banco descartável, execute db/test_inventory.sql com psql após a instalação do esquema. Em PostgreSQL sem Supabase, crie previamente os papéis anon, authenticated e service_role (BYPASSRLS). Não use papéis de produção. Execute também npm test, npm run typecheck e npm run build. Para concorrência real, execute db/test_concurrency.sh com DATABASE_URL de um banco descartável. Valide as permissões com Supabase advisors e teste a Data API e o Mercado Pago antes de liberar qualquer acesso externo. Falta rate limiting, reconciliação de pagamentos, tratamento de aprovações tardias, rotina de limpeza, autenticação administrativa e lockfile; não publique a versão como loja comercial.
