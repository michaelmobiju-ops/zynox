import {botTokenForStore} from "./custom-bots.js";
const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status=400)=>json({error},status);
const snow=id=>typeof id==="string"&&/^\d{17,22}$/.test(id);
const eligible="u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now')))) AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))";
export function giveawayInput(b,now=Date.now()){
 if(!b||typeof b.title!=="string"||!b.title.trim()||b.title.length>150||typeof b.prize!=="string"||!b.prize.trim()||b.prize.length>800||!snow(b.channel_id)||!Number.isInteger(b.winner_count)||b.winner_count<1||b.winner_count>10||typeof b.ends_at!=="string")return null;
 const t=Date.parse(b.ends_at);if(!Number.isFinite(t)||t<now+300000||t>now+30*86400000)return null;
 if(b.role_id&&!snow(b.role_id))return null;
 return {title:b.title.trim(),prize:b.prize.trim(),channel_id:b.channel_id,role_id:b.role_id||null,winner_count:b.winner_count,ends_at:new Date(t).toISOString()};
}
export function selectWinners(entries,count,random=()=>crypto.getRandomValues(new Uint32Array(1))[0]){
 const pool=[...new Set(entries)],out=[];
 for(let i=0;i<Math.min(count,entries.length)&&pool.length;i++){const n=pool.length,limit=Math.floor(4294967296/n)*n;let r;do{r=random();}while(r>=limit);const j=r%n;out.push(pool[j]);pool[j]=pool[n-1];pool.pop();}return out;
}
async function discord(token,path,method="GET",body){
 return fetch("https://discord.com/api/v10"+path,{method,headers:{Authorization:"Bot "+token,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});
}
const eligibleStore=async(db,id)=>db.prepare("SELECT s.id,s.guild_id FROM stores s JOIN users u ON u.id=s.owner_id WHERE s.id=? AND "+eligible).bind(id).first();
const textFor=g=>"**"+g.title+"**\nPrêmio: "+g.prize+"\nVencedores: "+g.winner_count+"\nEncerramento: <t:"+Math.floor(Date.parse(g.ends_at)/1000)+":R>\nParticipação gratuita, uma por conta."+(g.role_id?"\nRequer o cargo configurado pelo servidor.":"");
export async function giveawayApi(request,env,store,body){
 const db=env.DB,id=store.id;
 if(request.method==="GET"){
 const rows=(await db.prepare("SELECT g.*,(SELECT count(*) FROM giveaway_entries e WHERE e.giveaway_id=g.id) participants FROM giveaways g WHERE g.store_id=? ORDER BY created_at DESC LIMIT 50").bind(id).all()).results;
 const winners=(await db.prepare("SELECT w.* FROM giveaway_winners w JOIN giveaways g ON g.id=w.giveaway_id WHERE g.store_id=? ORDER BY g.created_at DESC,w.position LIMIT 500").bind(id).all()).results;
 return json({rows,winners});
 }
 if(request.method!=="POST"||!body)return fail("Dados inválidos.");
 if(body.action==="cancel"){
 const r=await db.prepare("UPDATE giveaways SET status='cancelled' WHERE id=? AND store_id=? AND status='open'").bind(body.id,id).run();return r.meta.changes?json({success:true}):fail("Sorteio indisponível.",409);
 }
 if(body.action!=="create")return fail("Ação inválida.");
 const g=giveawayInput(body);if(!g||body.confirm!=="PUBLICAR")return fail("Confira os dados e confirme a publicação.");
 if(!await eligibleStore(db,id))return fail("Loja indisponível.",403);
 const token=await botTokenForStore(env,id);if(!token)return fail("Bot indisponível.",503);
 const cr=await discord(token,"/channels/"+g.channel_id);if(!cr.ok)return fail("Canal indisponível.",403);const c=await cr.json();if(c.guild_id!==store.guild_id||![0,5].includes(c.type))return fail("Canal não autorizado.",403);
 if(g.role_id){const rr=await discord(token,"/guilds/"+store.guild_id+"/roles");if(!rr.ok||!(await rr.json()).some(r=>r.id===g.role_id&&r.id!==store.guild_id))return fail("Cargo indisponível.",403);}
 const gid=crypto.randomUUID();
 try{await db.prepare("INSERT INTO giveaways(id,store_id,title,prize,channel_id,role_id,winner_count,ends_at,status) VALUES(?,?,?,?,?,?,?,?,'publishing')").bind(gid,id,g.title,g.prize,g.channel_id,g.role_id,g.winner_count,g.ends_at).run();}catch(e){if(String(e).includes("giveaway_cap"))return fail("Máximo de 5 sorteios ativos.",409);throw e;}
 try{
 const r=await discord(token,"/channels/"+g.channel_id+"/messages","POST",{content:textFor(g),components:[{type:1,components:[{type:2,style:1,label:"Participar gratuitamente",custom_id:"giveaway:"+gid}]}],allowed_mentions:{parse:[]},nonce:gid.replaceAll("-","").slice(0,25),enforce_nonce:true});
 if(!r.ok)throw Error("publish failed");
 const m=await r.json();if(!snow(m.id))throw Error("invalid message");
 await db.prepare("UPDATE giveaways SET status='open',message_id=? WHERE id=? AND status='publishing'").bind(m.id,gid).run();return json({success:true,id:gid},201);
 }catch{await db.prepare("UPDATE giveaways SET status='uncertain' WHERE id=? AND status='publishing'").bind(gid).run();return fail("Publicação não confirmada. Confira o canal antes de tentar novamente.",502);}
}
export async function giveawayInteraction(interaction,env){
 const custom=interaction.data?.custom_id||"";if(interaction.type!==3||!custom.startsWith("giveaway:"))return null;
 const reply=content=>({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}}),id=custom.slice(9),actor=interaction.member?.user;
 if(!snow(actor?.id)||actor.bot||!interaction.guild_id)return reply("Participação indisponível.");
 const db=env.DB,g=await db.prepare("SELECT g.*,s.guild_id FROM giveaways g JOIN stores s ON s.id=g.store_id JOIN users u ON u.id=s.owner_id WHERE g.id=? AND g.status='open' AND datetime(g.ends_at)>datetime('now') AND "+eligible).bind(id).first();
 if(!g||g.guild_id!==interaction.guild_id||g.channel_id!==interaction.channel_id||g.message_id!==interaction.message?.id)return reply("Sorteio encerrado ou indisponível.");
 if(g.role_id&&!interaction.member.roles?.includes(g.role_id))return reply("Você não possui o cargo necessário.");
 if(await db.prepare("SELECT 1 FROM shield_blacklist WHERE store_id=? AND discord_id=?").bind(g.store_id,actor.id).first())return reply("Participação indisponível.");
 try{const r=await db.prepare("INSERT INTO giveaway_entries(giveaway_id,discord_id) SELECT g.id,? FROM giveaways g JOIN stores s ON s.id=g.store_id JOIN users u ON u.id=s.owner_id WHERE g.id=? AND g.status='open' AND datetime(g.ends_at)>datetime('now') AND "+eligible+" AND NOT EXISTS(SELECT 1 FROM shield_blacklist b WHERE b.store_id=g.store_id AND b.discord_id=?) ON CONFLICT DO NOTHING").bind(actor.id,id,actor.id).run();return reply(r.meta.changes?"Participação registrada! Boa sorte.":"Você já participou ou o sorteio encerrou.");}catch(e){if(String(e).includes("giveaway_entry_cap"))return reply("Limite de participantes atingido.");throw e;}
}
export async function runGiveaways(env){
 const db=env.DB;
 await db.prepare("UPDATE giveaways SET status='uncertain' WHERE status='publishing' AND datetime(created_at)<datetime('now','-10 minutes')").run();
 await db.prepare("UPDATE giveaways SET result_status='uncertain' WHERE status='closed' AND result_status='sending' AND datetime(ends_at)<datetime('now','-30 minutes')").run();
 const due=(await db.prepare("SELECT g.* FROM giveaways g WHERE status='open' AND datetime(ends_at)<=datetime('now') ORDER BY ends_at LIMIT 5").all()).results;
 for(const g of due){
 try{
 const entries=(await db.prepare("SELECT e.discord_id FROM giveaway_entries e WHERE e.giveaway_id=? AND NOT EXISTS(SELECT 1 FROM shield_blacklist b WHERE b.store_id=? AND b.discord_id=e.discord_id) ORDER BY e.discord_id LIMIT 5000").bind(g.id,g.store_id).all()).results;
 const winners=selectWinners(entries.map(e=>e.discord_id),g.winner_count);
 const claim=crypto.randomUUID();
 // Unique winner positions and guarded inserts keep the selected result immutable across concurrent workers.
 const result=await db.batch([db.prepare("UPDATE giveaways SET status='closed',draw_id=? WHERE id=? AND status='open' AND datetime(ends_at)<=datetime('now')").bind(claim,g.id),...winners.map((user,i)=>db.prepare("INSERT OR IGNORE INTO giveaway_winners(giveaway_id,discord_id,position) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM giveaways WHERE id=? AND draw_id=?)").bind(g.id,user,i+1,g.id,claim))]);
 // Results already persisted; a separate atomic claim protects result publication.
 }catch(e){console.warn("giveaway_close_error",{id:g.id,error:e?.name});}
 }
 const closed=(await db.prepare("SELECT * FROM giveaways WHERE status='closed' AND result_status='pending' ORDER BY ends_at LIMIT 5").all()).results;
 for(const g of closed){
 const claim=await db.prepare("UPDATE giveaways SET result_status='sending' WHERE id=? AND result_status='pending'").bind(g.id).run();if(!claim.meta.changes)continue;
 let state="failed";
 try{const store=await eligibleStore(db,g.store_id),token=store&&await botTokenForStore(env,g.store_id);if(token){
 const w=(await db.prepare("SELECT discord_id FROM giveaway_winners WHERE giveaway_id=? ORDER BY position").bind(g.id).all()).results;
 const r=await discord(token,"/channels/"+g.channel_id);if(r.ok&&(await r.json()).guild_id===store.guild_id){
 state="uncertain";const sent=await discord(token,"/channels/"+g.channel_id+"/messages","POST",{content:"Resultado: **"+g.title+"**\n"+(w.length?w.map((x,i)=>(i+1)+". <@"+x.discord_id+">").join("\n"):"Nenhum participante elegível.")+"\nA entrega do prêmio é organizada pelo vendedor.",allowed_mentions:{parse:[]},nonce:g.id.replaceAll("-","").slice(0,23)+"r",enforce_nonce:true});state=sent.ok?"sent":sent.status>=500?"uncertain":"failed";}
 }}catch{}
 await db.prepare("UPDATE giveaways SET result_status=? WHERE id=? AND result_status='sending'").bind(state,g.id).run();
 }
}
