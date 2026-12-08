# Etapa 4 — administração sandbox

Aplicar 001, 002 e 003 em projeto Supabase exclusivo de teste. Não reutilizar Euler.
1. No Supabase Auth, desabilitar cadastro público, criar manualmente usuário administrativo com senha forte e e-mail verificado. Configurar rate limiting e tempo de JWT curto; MFA e controle de sessões revogáveis precisam ser homologados antes de produção.
2. Copiar UUID do usuário para CT_ADMIN_USER_IDS (lista separada por vírgulas); usar SUPABASE_AUTH_PUBLIC_KEY (publishable ou anon legada, nunca service_role). SUPABASE_SERVER_KEY continua exclusivamente no servidor.
3. Configurar NEXT_PUBLIC_SITE_URL para origem HTTPS exata, CT_ADMIN_ENABLED=true. Abrir /admin. Sessão HTTP-only, Secure, SameSite Strict, máximo 15 min no navegador, sem refresh token. Logout remove cookie local; JWT pode continuar válido até expiração. Cada chamada verifica usuário junto ao Auth e allowlist; retirar UUID bloqueia futuras chamadas. HTTPS é obrigatório inclusive no ambiente de homologação.
4. Testar autenticação, acesso sem sessão, acesso por usuário comum, origens cruzadas, expiração, concorrência de alteração de estoque, notas, filtros, paginação e catálogo. Usar projeto de teste e dados fictícios.

Produtos são sempre demo_only; não há controle para liberar vendas reais. Alteração de estoque usa revision atualizada inclusive pela baixa financeira e trava por produto; não reduz abaixo das reservas válidas. Pedidos preservam custo/preço históricos. Notas são append-only pela API e não autorizam entrega, pagamento ou reembolso. A auditoria não é imutável contra o proprietário do banco. Métricas de pedidos pagos e margem bruta conhecida não representam saldo, lucro líquido, nem conciliam taxas. Custos desconhecidos são excluídos da margem. Ações de reembolso real, cancelamento financeiro, MFA, política de sessão revogável, rate limiting verificado, testes integrados, auditoria financeira imutável, exportação e alertas permanecem pendentes. Não publicar comercialmente.

Executar npm test, npm run typecheck, npm run build e testes SQL 001/002/003 em banco descartável, incluindo test_admin.sql.
