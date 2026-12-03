# ZYNOX — checklist de publicação

CI não equivale a deploy nem a testes com Discord real.

## Banco e secrets

- Faça backup do D1 antes de aplicar migrações. Consulte `npx wrangler d1 migrations list zynox-db --remote`. Não execute schema.sql sobre banco existente.
- Confirme as migrações já aplicadas, inclusive os dois arquivos com prefixo 0005. Valide em uma cópia de teste do banco.
- Verifique STOCK_ENCRYPTION_KEY existente sem substituí-la; rotação exige migração dos dados criptografados. Configure BACKUP_ENCRYPTION_KEY separadamente.
- Para webhooks externos, configure API_WEBHOOK_SECRET e API_WEBHOOK_ALLOWLIST como JSON com IDs de lojas e destinos HTTPS autorizados.
- Verifique bindings DB, AI, rate limits e, se desejar mídia enviada, SALE_IMAGES (R2). Não inclua segredos em Git.
- Teste em staging antes de executar `npx wrangler d1 migrations apply zynox-db --remote` e `npx wrangler deploy`.

## Aceitação manual

- Login, sessão, suspensão, troca de servidor e permissões owner/admin/subscriber/staff.
- Carrinho, reserva, cupom, Pix manual, confirmação no extrato, entrega e estoque, inclusive concorrência.
- Cada módulo: criação, edição quando suportada, isolamento entre duas lojas e comportamento de plano.
- IA com bindings reais, moderação, limites e aplicação de arte.
- Jobs cron, anúncios, sorteios, recompensas, webhooks autorizados, backup e restauração seletiva.
- Dashboard desktop e celular, menu, formulários, catálogo público e estados vazios.
- Cobrança de assinaturas, criação de pedidos por API, recuperação integral de estoque, atribuição automática de links Discord e entrega automática de prêmios não concluídas.

Não aplicar mudanças em produção sem backup e teste de migrações.
