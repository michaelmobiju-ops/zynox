# Integração Preview → produção

Origem: expansion/phase-20-22 @ 99fd93a21fecb98985eb05caaa90a0b4402379ec
Base de produção: main @ 658ccbca7f53b2c6773af976077311146a76f488

As branches divergem: 50 commits exclusivos do Preview, 82 exclusivos da main. Não substituir arquivos compartilhados integralmente, nem copiar as vinculações do D1 de Preview para produção.

Primeiro port compatível: manifesto PWA, registro de service worker e worker de navegação somente rede (sem cache de autenticação/API). Mantidos os estilos, scripts de IA, viewport e rotas da main.

Itens ainda não promovidos do Preview:
- BotGateway e controles de presença: integrar Durable Object, migrações de classe, roteamento, permissões e credenciais por loja sem remover bindings da main.
- Checkout privado, quantidade, confirmação manual, encerramento após 10 s, Pix copia e cola e QR: reconciliar esquema, reservas, estoque finito/infinito e proteção de cupons com as triggers e rotas da main; validar entregas de múltiplas keys e idempotência.
- Customização do bot, anúncios e identidade: portar de forma seletiva e preservar isolamento por loja e proteção de segredos.
- Shield, operações, CRM, storefront, marketing, rewards, API e demais módulos: comparar implementação e dados existentes antes de portar; nomes de migrações do Preview colidem com a numeração da main.

Antes de promover checkout e Gateway: backup D1 de produção, testar migração sobre cópia isolada, validar compra de múltiplas unidades, aplicação/expiração de cupons, Pix correto, confirmação única, entrega única, encerramento de carrinho, atualização de estoque, reconexão e funcionamento dos módulos da IA. A CI de JavaScript não prova o deploy Cloudflare nem o comportamento no Discord.

Deploy: manter branch main no Worker zynox; verificar o build e o domínio de produção no painel da Cloudflare. Nunca executar migrações da branch de Preview diretamente no banco oficial.

## Port de checkout — etapa 2

Quantidade de 1 a 10 para estoque finito, seleção no checkout existente, reserva atômica e conferência da quantidade antes de mostrar o Pix. Cupons permanecem restritos a uma unidade; estoque infinito permanece unitário. Entrega exige a quantidade completa de reservas, envia todas as keys em uma DM (arquivo quando necessário) e usa o recibo com branding da main. Mantém trava de entrega de resultado incerto e verificação de pagamentos da main. Não cria canal de compra privado, não fecha carrinho após 10 segundos, não altera esquema de cupons. Validar em ambiente isolado antes da publicação.

## Etapa 3A — carrinho privado

Novas compras abrem canal com permissões específicas, validação da identidade do bot e comprador; administradores do Discord ainda podem acessar. Pix permanece efêmero. Um pedido por canal; reserva e registro Pix na mesma transação. Confirmação permanece no painel com referência bancária. Fechar manualmente não cancela o pedido. Não altera o D1. QR e fechamento automático são etapas separadas.

## Etapa 3B — Pix copia e cola e QR

Migração 0039 adiciona cidade opcional. Sem migração, o Pix por chave permanece disponível; QR exige cidade real cadastrada. O valor é derivado do pedido reservado e o botão copia o valor original da mensagem, após conferir comprador, loja, canal e pedido pendente. Sem consulta ao banco nem confirmação automática. Aplique 0039 após backup e teste de migração. QR estático deve ser conferido no aplicativo bancário antes de pagar.
