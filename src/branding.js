const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export function normalizeBranding(body){
 const limits={display_name:80,footer:120,banner_url:500,delivery_message:250,sale_title:100},out={};
 for(const [field,limit] of Object.entries(limits)){const value=body[field]??"";if(typeof value!=="string"||value.length>limit)return null;out[field]=value.trim();}
 if(!/^#[0-9a-f]{6}$/i.test(body.accent||""))return null;out.accent=body.accent.toUpperCase();
 if(out.banner_url){try{const u=new URL(out.banner_url);if(u.protocol!=="https:"||u.username||u.password)return null;}catch{return null;}}
 return out;
}
export async function getBranding(env,id){
 try{return await env.DB.prepare("SELECT display_name,accent,footer,banner_url,delivery_message,sale_title FROM store_branding WHERE store_id=?").bind(id).first();}
 catch(e){if(String(e).includes("no such table"))return null;throw e;}
}
export function brandEmbed(embed,brand,{accent=false,sale=false,banner=false}={}){
 if(!brand)return embed;
 return {...embed,...(accent?{color:parseInt(brand.accent.slice(1),16)}:{}),...(sale&&brand.sale_title?{title:brand.sale_title}:{}),...(brand.footer?{footer:{text:brand.footer}}:{}),...(banner&&brand.banner_url&&!embed.image?{image:{url:brand.banner_url}}:{})};
}
export async function brandingApi(request,env,store,body){
 if(request.method==="GET")return json({branding:await getBranding(env,store.id)});
 if(request.method!=="POST")return json({error:"Método inválido."},405);
 const b=normalizeBranding(body);if(!b)return json({error:"Confira as cores, textos e URL HTTPS do banner."},400);
 await env.DB.prepare("INSERT INTO store_branding(store_id,display_name,accent,footer,banner_url,delivery_message,sale_title) VALUES(?,?,?,?,?,?,?) ON CONFLICT(store_id) DO UPDATE SET display_name=excluded.display_name,accent=excluded.accent,footer=excluded.footer,banner_url=excluded.banner_url,delivery_message=excluded.delivery_message,sale_title=excluded.sale_title,updated_at=CURRENT_TIMESTAMP").bind(store.id,b.display_name,b.accent,b.footer,b.banner_url,b.delivery_message,b.sale_title).run();
 return json({success:true,branding:b});
}
