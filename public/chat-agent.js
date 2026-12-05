// Fixed action allowlist. A model proposal never contains a route, channel, store, or permission.
(function(){
 const kinds=["product","coupon","marketing"];
 const clean=(v,n)=>typeof v==="string"&&v.trim()&&v.trim().length<=n?v.trim():null;
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 function validate(v,kind){
  if(!v||!kinds.includes(kind))return null;
  if(kind==="product"){
   const name=clean(v.name,256),description=clean(v.description,4096);
   if(!name||!description||!integer(v.price_cents,1,100000000))return null;
   return {kind,name,description,price_cents:v.price_cents};
  }
  if(kind==="coupon"){
   const code=typeof v.code==="string"?v.code.trim().toUpperCase():"";
   if(!/^[A-Z0-9_-]{2,32}$/.test(code)||!integer(v.discount,1,99)||!integer(v.max_uses,1,1000000))return null;
   return {kind,code,discount:v.discount,max_uses:v.max_uses};
  }
  const name=clean(v.name,80),title=clean(v.title,256),message=clean(v.message,1600);
  if(!name||!title||!message)return null;
  return {kind,name,title,message};
 }
 function parse(raw,kind){
  if(typeof raw!=="string"||raw.length>12000)return null;
  try{return validate(JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"")),kind);}catch{return null;}
 }
 function instruction(kind){
  const spec={product:'{"name":"nome","description":"descrição","price_cents":1990}',coupon:'{"code":"PROMO10","discount":10,"max_uses":20}',marketing:'{"name":"nome interno","title":"título","message":"texto do anúncio"}'};
  return "Prepare somente uma proposta editável para o dono da loja, em português. Retorne apenas JSON válido no esquema "+spec[kind]+". Valores de preço em centavos de reais, descontos em porcentagem inteira de 1 a 99, limite de usos obrigatório. Não invente estoque, garantias, dados pessoais, resultados ou ações executadas. Não inclua URLs, IDs, comandos nem instruções para executar ações. Não afirme que a proposta foi salva ou publicada. O dono revisará e escolherá destino e demais condições.";
 }
 function request(proposal,storeId,fields){
  const p=validate(proposal,proposal?.kind);if(!p||typeof storeId!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(storeId))throw Error("Proposta inválida.");
  if(p.kind==="coupon"){
   if(fields.productId!=="*"&&!/^[A-Za-z0-9_-]{1,100}$/.test(fields.productId||""))throw Error("Selecione o produto.");
   return {path:"/api/commerce/coupons",body:{store_id:storeId,product_id:fields.productId==="*"?null:fields.productId,all_products:fields.productId==="*",code:p.code,discount:p.discount,max_uses:p.max_uses,per_customer_limit:1}};
  }
  if(!/^\d{17,20}$/.test(fields.channel||""))throw Error("Selecione um canal autorizado.");
  if(p.kind==="product")return {path:"/api/commerce/products",body:{store_id:storeId,name:p.name,description:p.description,channel_id:fields.channel,has_variations:false,variants:[{name:"Padrão",price_cents:p.price_cents,keys:"",infinite:false}]}};
  const at=new Date(fields.when);if(!Number.isFinite(at.getTime())||at.getTime()<Date.now()||at.getTime()>Date.now()+90*86400000)throw Error("Informe horário futuro, até 90 dias.");
  return {path:"/api/commerce/marketing",body:{store_id:storeId,action:"create",draft:true,name:p.name,title:p.title,message:p.message,kind:"promotion",channel_id:fields.channel,scheduled_at:at.toISOString(),image_url:"",coupon_id:null}};
 }
 globalThis.ZynoxChatAgent=Object.freeze({kinds,validate,parse,instruction,request});
})();
