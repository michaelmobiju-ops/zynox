import test from "node:test";
import assert from "node:assert/strict";
import {registerRewardCommands,rewardCommands} from "../src/reward-commands.js";
test("registers only reward commands in selected guild without replacing unrelated commands",async()=>{
 const calls=[];const result=await registerRewardCommands({token:"test",applicationId:"123456789012345678",guildId:"234567890123456789",request:async(url,opts)=>{calls.push({url,method:opts.method,body:JSON.parse(opts.body)});return new Response(null,{status:201});}});
 assert.equal(result.success,true);assert.deepEqual(result.registered,rewardCommands.map(x=>x.name));
 for(const c of calls){assert.equal(c.method,"POST");assert.match(c.url,/guilds\/234567890123456789\/commands$/);}
});
test("reports partial registration failure",async()=>{
 let n=0;const result=await registerRewardCommands({token:"test",applicationId:"123456789012345678",guildId:"234567890123456789",request:async()=>new Response(null,{status:++n===1?201:403})});
 assert.deepEqual(result,{success:false,registered:["pontos"],failed:"recompensas",status:403});
});
