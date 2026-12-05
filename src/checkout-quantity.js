// Checkout quantity and delivery helpers, adapted from the Preview for production.
export function checkoutRef(raw){
 const [id,n,...rest]=String(raw).split(":");if(!id||rest.length)return null;
 if(n===undefined)return {id,quantity:1};
 if(!/^(?:[1-9]|10)$/.test(n))return null;
 return {id,quantity:Number(n)};
}
export function quantityLimit(variant){return variant.infinite_stock?Math.min(1,Number(variant.available)||0):Math.min(10,Math.max(0,Number(variant.available)||0));}
export function completeAllocation(items,quantity,infinite){
 return Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=10&&(!infinite||quantity===1)&&Array.isArray(items)&&items.length===quantity&&new Set(items.map(x=>x.id)).size===quantity&&items.every(x=>typeof x.id==="string"&&typeof x.key_encrypted==="string");
}
export function receiptBody(order,brand,values,nonce){
 const amount=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(order.total_cents/100);
 const keys=values.length===1?values[0]:values.map((v,i)=>(i+1)+". "+v).join("\n");
 const embed={title:"Compra confirmada",color:/^#[0-9a-f]{6}$/i.test(brand?.accent||"")?parseInt(brand.accent.slice(1),16):0x22c55e,author:{name:String(brand?.display_name||"ZYNOX").slice(0,80)},description:String(brand?.delivery_message||"Pagamento confirmado!").slice(0,250),fields:[{name:"Produto",value:String(order.product_name+" — "+order.variant_name).slice(0,1024)},{name:"Total",value:amount,inline:true},{name:"Quantidade",value:String(order.quantity),inline:true},{name:"Pedido",value:String(order.id).slice(0,128)}],footer:{text:String(brand?.footer||"Comprovante comercial — não substitui documento fiscal").slice(0,120)}};
 const payload={content:(values.length===1?"Sua key:\n":"Suas keys:\n")+keys,embeds:[embed],nonce,enforce_nonce:true,allowed_mentions:{parse:[]}};
 if(payload.content.length<=1900)return {payload,keys,attachment:false};
 payload.content="Suas keys estão no arquivo anexo.";payload.attachments=[{id:0,filename:"keys.txt"}];return {payload,keys,attachment:true};
}
