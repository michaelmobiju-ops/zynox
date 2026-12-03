// Shared by the classic dashboard script and the routing regression tests.
(function(){
 const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const visual=/\b(?:imagem|imagens|banner|banners|logo|logos|logotipo|logotipos|arte|artes|avatar|foto|fotos|poster|cartaz|post|ilustracao|desenho|wallpaper|thumbnail|capa|figurinha)\b/;
 const textOnly=/\b(?:ideias?|sugestoes?|prompts?|descricao|descreva|explique|dicas?|tutorial|conceitos?|nomes?|slogans?|texto|frases?|instrucoes)\b/;
 const direct=/\b(?:crie|cria|criar|gere|gera|gerar|faca|faz|fazer|desenhe|desenha|desenhar|produza|produzir|monte|monta|renderize|renderizar|manda|mande|envie|envia|quero|preciso|gostaria|me da|me de|mostre|mostra)\b/;
 const approval=/^(?:(?:sim|s|o|ok|isso|isso mesmo|pode|pode sim|vai|bora|perfeito|beleza|claro|exato|faz|faca|crie|gere|manda|mande|pode fazer|pode criar|pode gerar|faz ai|faca ai|faz agora|faca agora|faz do seu jeito|faca do seu jeito|do seu jeito|como voce faria|como voce faria isso|se fosse voce|so a imagem|somente a imagem|apenas a imagem|sem texto|sem explicacao)[!?.\s]*)$/;
 const infer=s=>{s=normalize(s);return /\b(?:banner|capa|horizontal)\b/.test(s)?"banner":/\b(?:poster|cartaz|story|vertical)\b|9:16/.test(s)?"portrait":/\b(?:logo|logotipo|avatar|foto de perfil)\b/.test(s)?"avatar":/\b(?:post|quadrado|quadrada)\b|1:1/.test(s)?"square":"image";};
 function route(message,history=[],selectedMode="ideas",selectedFormat="image"){
  const s=normalize(message),v=visual.exec(s),verb=direct.exec(s);
  const previousUser=[...history].reverse().find(m=>m.role==="user")?.content||"";
  const previousAssistant=history.at(-1)?.role==="assistant"?history.at(-1).content:"";
  const previous=previousUser+"\n"+previousAssistant;
  const contextual=approval.test(s)&&visual.test(normalize(previous));
  // Ideas/prompts ABOUT an image remain text; only actual creation routes to the image model.
  const beforeVisual=v?s.slice(0,v.index):"";
  const askingText=textOnly.test(beforeVisual)||/^(?:como (?:criar|gerar|fazer)|o que|qual|quais|por que|me explique|explique)/.test(s);
  const requestsImage=!!v&&!askingText&&(!!verb&&verb.index<v.index||/^(?:um |uma |o |a )?(?:logo|logotipo|banner|imagem|avatar|arte|foto|poster|cartaz|ilustracao|desenho|wallpaper|thumbnail|capa|figurinha)(?:\s|$)/.test(s)&&s.length>v[0].length+2);
  const mode=selectedMode==="image"||contextual||requestsImage?"image":"ideas";
  const useContext=mode==="image"&&contextual;
  const prompt=useContext?("Pedido atual: "+message+"\nContexto do pedido anterior: "+previousUser.slice(0,650)+"\nDireção visual discutida: "+previousAssistant.slice(0,550)).slice(0,1500):message;
  return {mode,format:selectedMode==="image"?selectedFormat:infer(useContext?previous+" "+message:message),prompt};
 }
 globalThis.ZynoxChatIntent=Object.freeze({route});
})();
