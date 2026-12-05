import {getBranding,brandEmbed} from "./branding.js";
import {botTokenForStore} from "./custom-bots.js";
export async function announceSale(env,orderId){
  let row;
  try{
    row=await env.DB.prepare("SELECT n.channel_id,n.template,n.image_url,o.id,o.store_id,o.total_cents,o.quantity,p.name AS product_name,c.discord_id,c.username FROM orders o JOIN stores st ON st.id=o.store_id JOIN sale_notifications n ON n.store_id=st.id AND n.enabled=1 JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id JOIN variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id AND p.store_id=o.store_id WHERE o.id=? AND o.status IN ('paid','delivering','delivered')").bind(orderId).first();
  }catch{return false;}
  if(!row)return false;
  const botToken=await botTokenForStore(env,row.store_id);
  if(!botToken)return false;
  const money=(row.total_cents/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const username=row.username||"Cliente Discord";
  const templates={
    classic:{title:"🎉 Nova venda confirmada!",description:"**Produto:** "+row.product_name+"\n**Comprador:** "+username+"\n**Valor:** "+money,color:7419391},
    compact:{title:"💜 Venda realizada",description:username+" comprou **"+row.product_name+"** por **"+money+"**.",color:7419391},
    premium:{title:"✦ ZYNOX • VENDA APROVADA",description:"🛍️ "+row.product_name+"\n👤 "+username+"\n💰 Receita bruta: "+money,color:12616956}
  };
  const embed=templates[row.template]||templates.classic;
  embed.fields=[{name:"Quantidade",value:String(row.quantity||1),inline:true}];
  if(row.image_url)embed.image={url:row.image_url};
  return sendSaleNotification(row,botToken,brandEmbed(embed,await getBranding(env,row.store_id),{accent:true,sale:true,banner:true}));
}

// Discord deduplicates enforced nonces for the same author within a short window.
export async function sendSaleNotification(row,token,embed,{request=fetch,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(row.store_id)+":"+String(row.id)));
  const nonce=Array.from(new Uint8Array(digest).slice(0,12),b=>b.toString(16).padStart(2,"0")).join("");
  const url="https://discord.com/api/v10/channels/"+encodeURIComponent(row.channel_id)+"/messages";
  const body=JSON.stringify({embeds:[embed],allowed_mentions:{parse:[]},nonce,enforce_nonce:true});
  for(let attempt=1;attempt<=3;attempt++){
    let delay=250*2**(attempt-1);
    try{
      const response=await request(url,{method:"POST",headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},body,signal:AbortSignal.timeout(2500)});
      if(response.ok)return true;
      console.warn("sale_notification_failed",{order_id:row.id,attempt,status:response.status});
      if(response.status===429){
        const data=await response.json().catch(()=>({}));
        const seconds=Number(data.retry_after??response.headers.get("Retry-After")??1);
        if(!Number.isFinite(seconds)||seconds<0||seconds>2)return false;
        delay=Math.max(delay,Math.ceil(seconds*1000));
      }else if(response.status<500||response.status>=600)return false;
    }catch{
      console.warn("sale_notification_network_error",{order_id:row.id,attempt});
    }
    if(attempt<3)await sleep(delay);
  }
  return false;
}
