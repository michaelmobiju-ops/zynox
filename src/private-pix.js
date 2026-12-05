import {pixPayload,qrGif,normalizePixText} from "./pix-qr.js";
export {qrGif,normalizePixText};
export async function pixSettings(db,storeId){
 const settings=await db.prepare("SELECT bank,key_type,pix_key,recipient,enabled FROM manual_pix_settings WHERE store_id=?").bind(storeId).first();
 if(!settings)return null;
 try{const city=await db.prepare("SELECT merchant_city FROM manual_pix_settings WHERE store_id=?").bind(storeId).first();return {...settings,merchant_city:city?.merchant_city||"",qr_ready:true};}
 catch(e){if(!/no such column.*merchant_city/i.test(String(e)))throw e;return {...settings,merchant_city:"",qr_ready:false};}
}
export function paymentCard(p,v,order,pix,code){
 let payload=null;try{if(pix.merchant_city)payload=pixPayload({key:pix.pix_key,recipient:pix.recipient,city:pix.merchant_city,cents:order.total_cents});}catch{}
 return {type:4,data:{flags:64,allowed_mentions:{parse:[]},embeds:[{title:"💠 Pix manual",color:0x14b8a6,description:"Confira o valor e o titular no banco. O vendedor confirma pelo painel após verificar o extrato.",fields:[{name:"Produto",value:(p.name+" — "+v.name).slice(0,1024)},{name:"Quantidade",value:String(order.quantity),inline:true},{name:"Total",value:new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(order.total_cents/100),inline:true},{name:"Titular",value:pix.recipient},{name:payload?"Pix copia e cola":"Chave Pix",value:payload||pix.pix_key},...(code?[{name:"Cupom",value:code}]:[]),{name:"Pedido",value:order.id}],footer:{text:payload?"Pix estático • confira no banco":"QR indisponível; pague pela chave Pix."}}],components:[{type:1,components:[{type:2,style:1,label:"Copiar Pix",custom_id:"copy-cart-pix:"+p.id}]}]},...(payload?{qr:payload}:{})};
}
export function originalPixValue(message,botId,orderId){
 if(String(message?.author?.id)!==botId)return null;
 const fields=message?.embeds?.flatMap(e=>e.fields||[])||[];
 if(!fields.some(f=>f.name==="Pedido"&&f.value===orderId))return null;
 const v=fields.find(f=>["Pix copia e cola","Chave Pix"].includes(f.name))?.value;
 return typeof v==="string"&&v.length>0&&v.length<=1024?v:null;
}
