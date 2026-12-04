// Explicit, opt-in preferences; isolated per signed-in account and browser.
(function(){
 const maximum=10,limit=1600,perItem=240;
 const empty=()=>({enabled:false,items:[]});
 function clean(value){
  if(typeof value!=="string")return null;
  const text=value.trim().replace(/\s+/g," ");
  if(!text||text.length>perItem)return null;
  // Best-effort secret filter, not a guarantee. Never enter confidential information.
  if(/\b(?:senha|password|token|api[ _-]?key|chave privada|cpf|rg|cart[aã]o de cr[eé]dito|cvv|c[oó]digo de recupera[cç][aã]o)\b/i.test(text)||/\b(?:sk-|ghp_|gho_|github_pat_|Bearer\s+)[\w-]+/i.test(text)||/\b\d{11,19}\b/.test(text)||/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text))return null;
  return text;
 }
 function validate(items){return Array.isArray(items)&&items.length<=maximum&&items.every(x=>clean(x)===x)&&items.reduce((n,x)=>n+x.length,0)<=limit&&new Set(items).size===items.length;}
 function key(account){if(typeof account!=="string"||!account)throw Error("Conta indisponível.");return "zynox-chat-memory-v1:"+encodeURIComponent(account);}
 function read(account,store=globalThis.localStorage){const raw=store.getItem(key(account));if(!raw)return empty();try{const d=JSON.parse(raw);return typeof d.enabled==="boolean"&&validate(d.items)?d:empty();}catch{return empty();}}
 function write(account,state,store=globalThis.localStorage){if(typeof state.enabled!=="boolean"||!validate(state.items))throw Error("Memória inválida ou limite atingido.");store.setItem(key(account),JSON.stringify(state));return state;}
 function add(state,value,index=-1){
  const text=clean(value);if(!text)throw Error("Use uma preferência não confidencial de até 240 caracteres.");
  const items=state.items.slice();if(index<0){if(items.includes(text))return state;items.push(text);}else{if(index>=items.length)throw Error("Preferência não encontrada.");items[index]=text;}
  if(!validate(items))throw Error("Limite de 10 preferências ou 1.600 caracteres atingido, ou item duplicado.");
  return {...state,items};
 }
 function command(text){const m=/^(?:lembre(?:-se)?(?: de)? que|memorize que|guarde na mem[oó]ria que)\s+(.+)$/i.exec(text.trim());return m?m[1]:null;}
 globalThis.ZynoxChatMemory=Object.freeze({read,write,add,command,clean,validate});
})();
