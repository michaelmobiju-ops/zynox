import test from "node:test";
import assert from "node:assert/strict";
import {cartChannelId,closeConfirmedCart} from "../src/cart-auto-close.js";
import {cartTopic} from "../src/private-cart.js";
const channel="523456789012345678",buyer="123456789012345678",bot="223456789012345678",owner="323456789012345678",guild="423456789012345678",id="cart:"+channel;
const row={id,store_id:"s",product_id:"p",product_name:"Produto",guild_id:guild,owner_discord:owner,buyer,quantity:2,total_cents:2000};
const valid={id:channel,guild_id:guild,type:0,topic:cartTopic("p",buyer),permission_overwrites:[{id:guild,type:0,deny:"1024",allow:"0"},...[buyer,bot,owner].map(id=>({id,type:1,allow:"1024",deny:"0"}))]};
function scenario({order=row,changed=false,noticeFails=false}={}){
 let reads=0,events=[];
 const env={DB:{prepare(sql){return {bind(...args){return {first:async()=>{if(sql.startsWith("SELECT application_id"))return {application_id:bot};assert.deepEqual(args,[id,"s"]);assert.match(sql,/m.status='confirmed'/);return order;}};}}}}};
 const opts={getBot:async()=>({id:bot,token:"fake"}),branding:async()=>null,sleep:async(ms)=>events.push(["sleep",ms]),fetcher:async(url,o)=>{events.push([o.method,url]);if(o.method==="GET")return Response.json(changed&&++reads===2?{...valid,topic:"changed"}:valid);if(o.method==="POST"){const p=JSON.parse(o.body);assert.match(p.embeds[0].fields.at(-1).value,/10 segundos/);assert.equal(p.embeds[0].fields[1].value,"2");return new Response(null,{status:noticeFails?403:200});}return new Response(null,{status:204});}};
 return {env,opts,events};
}
test("only current cart order ids can be closed",()=>{assert.equal(cartChannelId(id),channel);assert.equal(cartChannelId("discord:"+channel),null);assert.equal(cartChannelId("cart:bad"),null);});
test("confirmed cart posts receipt, waits 10 seconds, rechecks, then closes",async()=>{const s=scenario();assert.equal(await closeConfirmedCart(s.env,id,"s",s.opts),"closed");assert.deepEqual(s.events.map(x=>x[0]),["GET","POST","sleep","GET","DELETE"]);assert.equal(s.events[2][1],10000);});
test("never deletes on missing confirmation, failed notice or changed channel",async()=>{for(const [arg,result] of [[{order:null},"not_confirmed"],[{noticeFails:true},"notice_failed"],[{changed:true},"channel_changed"]]){const s=scenario(arg);assert.equal(await closeConfirmedCart(s.env,id,"s",s.opts),result);assert.ok(!s.events.some(x=>x[0]==="DELETE"));}});
