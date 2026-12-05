# Publicação oficial

1. Confirmar CI da main. No Worker zynox, conferir branch main e D1 zynox-db, não Preview.
2. Backup do D1; validar migrações pendentes sobre cópia isolada. Aplicar somente as pendentes em ordem, incluindo 0039 e 0040. Nunca executar schema.sql inteiro em banco existente. Gateway-v1 é migração Durable Object do deploy.
3. Publicar main, conferir build e logs. Abrir /api/release e conferir preview-integration-review-1; como owner, /api/owner/release-readiness. Não compartilhar secrets.
4. Testar em loja isolada login, PWA, IA, PDF, voz, arquivos, Agent, Analytics, bot e endpoint, produto com duas keys fictícias, quantidade, Pix, confirmação real pelo extrato, entrega, estoque e fechamento. Testar falhas e cupom unitário. Não fingir confirmação bancária em produção.
5. Ainda pendentes: desconexão definitiva, autoria de anúncios legados, cupons multiunidade, demais módulos com bot principal, retries duráveis e comparação integral dos commits do Preview. CI não comprova deploy nem funcionamento no Discord.
