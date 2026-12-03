# ZYNOX AI — conexão OpenAI

O dashboard tem um único chat para mensagens e imagens. O provedor é OpenAI, sem fallback silencioso. Configure o secret OPENAI_API_KEY no Worker (Settings > Variables and Secrets); nunca no código, GitHub ou navegador. A API é cobrada separadamente do ChatGPT. O titular autorizado deve configurar faturamento e limites do projeto e verificar os modelos disponíveis.

Modelos: gpt-6.2-sol, gpt-image-2.5-flare, omni-moderation-latest. A API de imagens pode exigir verificação de organização. Publique a versão atual com CHAT_RATE_LIMITER e mantenha as migrações de studio_usage e studio_plan_limits e o trigger de cotas. Não reaplique ALTER TABLE manualmente se a coluna já existir.

Teste em CONTROL > Conexão IA. O chat guarda contexto recente em memória da página, não tem acesso aos dados das lojas e não publica nada. Histórico de artes é local e opcional. A API de texto usa store:false; isso não equivale a ausência de retenção pelo provedor. A geração de imagens usa o endpoint de gerações, sem edição de imagens anteriores.

Premium permanece sem limite diário individual; todos os usuários têm proteção de frequência e estão sujeitos às cotas, disponibilidade e cobranças do provedor. Não envie segredos ou dados pessoais no chat.
