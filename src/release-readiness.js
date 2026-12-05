export const RELEASE="preview-integration-review-1";
export async function releaseReadiness(env){
 const checks={};
 async function check(name,fn){try{checks[name]=(await fn())?"ok":"missing";}catch{checks[name]="unavailable";}}
 await check("database",async()=> (await env.DB.prepare("SELECT 1 AS ok").first())?.ok===1);
 await check("pix_city_0039",async()=> (await env.DB.prepare("PRAGMA table_info(manual_pix_settings)").all()).results.some(r=>r.name==="merchant_city"));
 await check("pix_banks_0040",async()=>{const r=await env.DB.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='manual_pix_settings'").first();return typeof r?.sql==="string"&&r.sql.includes("'mercadopago'")&&r.sql.includes("'santander'");});
 await check("gateway_binding",()=>typeof env.BOT_GATEWAY?.idFromName==="function");
 await check("ai_binding",()=>typeof env.AI?.run==="function");
 await check("discord_config",()=>!!env.DISCORD_BOT_TOKEN&&!!env.DISCORD_CLIENT_ID);
 await check("stock_encryption_config",()=>typeof env.STOCK_ENCRYPTION_KEY==="string"&&env.STOCK_ENCRYPTION_KEY.length>=32);
 await check("bot_encryption_config",()=>typeof env.PASSWORD_PEPPER==="string"&&env.PASSWORD_PEPPER.length>=16);
 for(const asset of ["/manifest.webmanifest","/chat-voice.js","/chat-files.js","/chat-agent.js","/chat-analytics.js","/vendor/pdfjs/pdf.mjs","/vendor/pdfjs/pdf.worker.mjs"]){await check("asset:"+asset,async()=>{const r=await env.ASSETS.fetch(new Request("https://zynox.internal"+asset));return r.ok&&!String(r.headers.get("content-type")).includes("text/html");});}
 return {release:RELEASE,configuration_ready:Object.values(checks).every(x=>x==="ok"),checks,live_discord_checkout_verified:false};
}
