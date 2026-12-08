# Capital Tech Pro

Loja Next.js em preparação. O projeto anterior era apenas um pacote de integração Mercado Pago. Esta etapa adiciona estrutura independente e catálogo de demonstração. Não está liberada para vendas reais.

## Executar localmente
Node.js 22.13+.
```bash
cd capitaltechpro-checkout
npm install
npm test
npm run typecheck
npm run build
npm run dev
```
Abra http://localhost:3000. Para hospedagem, use capitaltechpro-checkout como diretório raiz.

## Checkout de teste
Copie .env.local.example para .env.local. Use apenas token TEST- e habilite MP_TEST_CHECKOUT_ENABLED=true, com URL pública HTTPS de teste. O botão usa exclusivamente sandbox_init_point. A integração precisa ser verificada com credenciais e comprador de teste. Não há registro persistente de pedidos nem reserva real de estoque. O webhook valida HMAC, mas retorna 503 mesmo para assinatura válida até haver armazenamento; não configure notificações reais neste estágio. As páginas de retorno não afirmam pagamento confirmado.

## Pendências para produção
- Confirmar preço, estoque, fotos e homologação do carregador LE-407 antes de ativar venda.
- Implementar banco de pedidos, reserva/baixa de estoque transacional, expiração e idempotência.
- Vincular pagamento obtido diretamente do Mercado Pago ao pedido, conferir valor/moeda/conta/status e persistir antes de responder 2xx; tratar estornos e eventos duplicados.
- Adicionar painel administrativo autenticado, frete, políticas comerciais, atendimento e notificações.
- Adicionar lockfile gerado por npm, verificar dependências, executar build e testes, testar integração sandbox e homologar publicação.
- Só após homologação, desenvolver e revisar fluxo de produção separado. Não trocar apenas o token.

Referência: https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications
