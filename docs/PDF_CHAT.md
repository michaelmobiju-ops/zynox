# Análise de PDF

No chat, use + > Analisar PDF. O PDF é extraído localmente com PDF.js (dependência fixada e servida pela própria ZYNOX), sem carregar o arquivo original no servidor. O texto extraído é enviado à Cloudflare Workers AI ao enviar a pergunta e salvo no histórico local. Não envie documentos confidenciais. Remover o anexo não apaga o histórico anterior.

Limites: 10 MB, primeiras 12 páginas, 16.000 caracteres. O chat informa quando a extração é parcial ou existem páginas sem texto. Não há OCR, leitura visual de gráficos ou PDF protegido por senha. Divida documentos maiores em arquivos menores. O usuário pode reutilizar o texto de um PDF a partir da mensagem no histórico.

O build do Wrangler executa npm run build:pdf depois da instalação das dependências; para deploy manual instale as dependências antes. Não há serviço pago de PDF, mas as cotas normais de IA se aplicam.
