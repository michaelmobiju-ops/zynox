# Pesquisa pública da ZYNOX AI

Por padrão, a pesquisa utiliza a API pública da Wikipédia em português, sem cadastro ou chave. É uma busca enciclopédica, não um mecanismo geral de notícias, preços ou informações em tempo real. O usuário ativa a pesquisa para cada pergunta; somente a pergunta é enviada ao serviço de busca, não o histórico ou as memórias. Os trechos retornados são utilizados pelo modelo e as fontes reais exibidas separadamente.

Opcionalmente, o operador pode configurar `BRAVE_SEARCH_API_KEY` como segredo do Worker (`npx wrangler secret put BRAVE_SEARCH_API_KEY`). Isso ativa a busca geral via Brave. Consulte https://brave.com/search/api/ para preços e requisitos antes de configurar; não há garantia de gratuidade. Não coloque a chave no GitHub. Sem esse segredo, a ZYNOX não usa o Brave. Nenhum fallback pago automático. A cota normal de IA continua aplicável.
