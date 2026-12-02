import test from "node:test";
import assert from "node:assert/strict";
import {checkServices} from "../src/monitor.js";
const env={DB:{prepare:()=>({first:async()=>({ok:1})})},ASSETS:{fetch:async()=>new Response("ok")},DISCORD_BOT_TOKEN:"test-secret"};
test("healthy dependencies",async()=>{
 const r=await checkServices(env,{request:async()=>new Response(null,{status:200})});
 assert.equal(r.status,"operational");
 assert.equal(r.services.length,3);
 assert.ok(!JSON.stringify(r).includes("test-secret"));
});
test("discord authentication failure",async()=>{
 const r=await checkServices(env,{request:async()=>new Response(null,{status:401})});
 assert.equal(r.status,"degraded");
 assert.equal(r.services.find(s=>s.name==="discord_rest").status,"authentication_failed");
});
test("database failure and missing token do not throw",async()=>{
 const r=await checkServices({...env,DISCORD_BOT_TOKEN:undefined,DB:{prepare(){throw Error("private");}}});
 assert.equal(r.status,"degraded");
 assert.equal(r.services[0].status,"unavailable");
 assert.equal(r.services[1].status,"not_configured");
 assert.ok(!JSON.stringify(r).includes("private"));
});
