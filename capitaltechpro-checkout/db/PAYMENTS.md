# Etapa 3 — conciliação financeira sandbox

Não usar em produção. Aplicar 001_inventory_orders.sql e 002_payment_reconciliation.sql na ordem em banco exclusivo de teste. Variáveis anteriores continuam obrigatórias. Habilite MP_TEST_RECONCILIATION_ENABLED somente após aplicar 002, com token TEST-, MP_WEBHOOK_SECRET e MP_TEST_COLLECTOR_ID da conta de teste. Configure a notificação de pagamento (payment) no painel, URL HTTPS /api/webhook. O checkout inclui notification_url quando a conciliação está ativa.

O webhook verifica HMAC, consulta GET /v1/payments/{id} e GET /merchant_orders/{id} com credencial de teste e exige live_mode=false, coletor esperado, referência, ID do pagamento na ordem comercial e preferência. SQL compara valor em centavos e moeda, serializa por ID de pagamento e SKU e atualiza pedido, estoque e registro financeiro atomicamente. Pagamento tardio ou divergente vai para revisão. Eventos repetidos/antigos não debitam novamente; estornos e contestações não repõem estoque automaticamente. A tabela ct_payments guarda o último estado observado por pagamento, não um histórico imutável. O painel/admin de revisão e o procedimento de devolver mercadoria e resolver pagamentos duplicados são pendentes. Não há chamada de reembolso, cobrança real ou autorização de envio.

## Homologação obrigatória
- npm test, npm run typecheck, npm run build.
- psql com 001, 002, test_inventory.sql, test_payments.sql e bash test_concurrency.sh no banco descartável.
- Conferir sandbox real: campos live_mode, merchant order, preferência, coletor, moeda e assinatura. Não relaxar verificações se a API de teste não emitir os campos esperados.
- Simular Pix/cartão, pagamentos pendentes, duplicados, divergência, estorno parcial/total, contestação, expiração, indisponibilidade e corrida entre reserva e webhook.
- Confirmar reentrega de webhooks e implementar reconciliação periódica de eventos perdidos, auditoria imutável, fila operacional, limites de requisições, autenticação administrativa e alertas antes de produção.
- Não usar credenciais APP_USR nem ativar vendas reais nesta etapa.

Referências:
https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications
https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro-preferences/get-payment/get
https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro-preferences/merchant-orders/get-merchant-order/get
