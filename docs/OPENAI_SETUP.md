# ZYNOX AI — Workers AI

A integração da OpenAI foi substituída por Workers AI. Nenhum token da OpenAI é necessário. Mantenha a conta Cloudflare no plano Workers Free para que o processamento seja limitado pela franquia gratuita do provedor. Não ative plano pago para aumentar a cota. O plano Premium da ZYNOX não tem limite diário individual, mas todos compartilham a franquia da Cloudflare; o limite de frequência do chat permanece ativo.

Modelos: @cf/google/gemma-4-26b-a4b-it (texto), @cf/black-forest-labs/flux-1-schnell (imagem), @cf/meta/llama-guard-3-8b (moderação). O modelo Llama 3.1 anterior foi retirado do catálogo. Referência: https://developers.cloudflare.com/workers-ai/platform/pricing/ e https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/.

Publique a versão atual com AI e CHAT_RATE_LIMITER, preservando o banco D1 e o trigger de cotas. Não reaplique ALTER TABLE manualmente se a coluna já existir. Teste CONTROL > Conexão IA e o chat. Não envie segredos ou dados pessoais. O contexto recente fica na página, e as criações guardadas ficam no aparelho. Nenhuma chamada à API paga OpenAI ocorre no chat.
