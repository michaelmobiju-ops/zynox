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

## Etapa 4 — fechamento automático

Após confirmação manual pelo painel (EndToEndId válido e ambas as atualizações confirmadas), o Worker inicia a notificação e a entrega de forma independente. O canal recebe um recibo sem chaves, com aviso de 10 segundos. Após aguardar 10 segundos a partir do aviso, o Worker relê pedido, identidade do comprador e permissões do canal antes de excluir. Só fecha canais criados pela versão atual com topic ZYNOX_CART:v1 e order_id cart:. Se aviso, permissões ou exclusão falharem, o canal pode permanecer aberto; use fechamento manual. O processamento waitUntil é best effort, não uma fila persistente. Não altera estoque nem pagamento, não depende de sucesso da DM e não exige nova migração.

## Etapa 5A — gerenciamento avançado de bots

Portados diagnósticos REST, apelido com token da própria loja, presença opt-in, atividade, comandos e substituição segura do token do mesmo bot. Gateway de presença usa Durable Object SQLite e inicia apenas após confirmação do proprietário; GET de status não inicia conexão. O endpoint HTTP oficial continua responsável por todas as interações. Desligar presença não desativa vendas. Conexão permanente consome franquia e pode gerar cobrança no plano pago; não ativar automaticamente. A migração de classe gateway-v1 ocorre no deploy do Worker, não é migração D1. Não portados ainda: onboarding sem loja, desconexão definitiva, roteamento de todos os anúncios e personalização visual completa. Testar conexão real em Cloudflare antes de declarar produção pronta.

## Etapa 5B — painel compacto e onboarding

Portados lista de bots, perfil com banner e avatar, cartões de configuração e salvamento conjunto com resultados parciais, registro de comandos e presença opt-in. Novo vínculo aceita ID Discord de servidor novo ou loja existente; valida token antes do convite, revalida permissões reais do usuário após instalar, respeita proprietário e triggers de limite de plano. Não liga presença automaticamente. O endpoint de interações deve ser configurado no Developer Portal. A desconexão definitiva continua pendente para não invalidar anúncios e entregas antigos. Não há migração D1 adicional.

## Etapa 6A — anúncios e estoque

Anúncio usa preços e estoque físico por variação, com cor do produto, identidade visual, rodapé/banner da marca e botão desabilitado quando esgotado. Reservas não contam como vendas; estoque confirmado exclui pedidos pagos. Atualização PATCH após edição de produto, adição/remoção de keys, modo infinito, importação CSV e confirmação de pagamento. Não reposta anúncios automaticamente: se a mensagem foi criada por outro bot, Discord pode recusar a edição; a migração de autoria exige revisão. O painel mantém a seleção de canais restrita ao bot escolhido para produtos; outros módulos preservam a configuração anterior. Atualizações do Discord são best effort, sem fila persistente. Recompensas, licenças, cancelamentos administrativos e alterações de branding podem exigir atualização manual do anúncio. Nenhuma migração D1 nova.

## Revisão de produção

Corrigidos timeout de seleção de variação/quantidade, feedback de anúncio/entrega, definição de cidade no schema novo e incompatibilidade de bancos. Migração 0040 exige 0039 e preserva registros. Não executar schema.sql sobre banco existente. GET /api/release informa versão; GET /api/owner/release-readiness verifica configurações, migrations e assets, não substitui testes reais.
