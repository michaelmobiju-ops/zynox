import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {sendSaleNotification} from "../src/sale-notifications.js";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const row={id:"order-1",store_id:"store-1",channel_id:"123"};
const embed={title:"Venda"};
const sleep=async()=>{};
test("transient failure retries with identical enforced nonce",async()=>{
 const calls=[];
 const ok=await sendSaleNotification(row,"test",embed,{sleep,request:async(url,opts)=>{
 calls.push(JSON.parse(opts.body));
 return new Response(null,{status:calls.length===1?503:200});
 }});
 assert.equal(ok,true);
 assert.equal(calls.length,2);
 assert.equal(calls[0].nonce,calls[1].nonce);
 assert.equal(calls[0].enforce_nonce,true);
 assert.ok(calls[0].nonce.length<=25);
});
test("permanent failure stops immediately",async()=>{
 let calls=0;
 assert.equal(await sendSaleNotification(row,"test",embed,{sleep,request:async()=>{calls++;return new Response(null,{status:403});}}),false);
 assert.equal(calls,1);
});
test("network failure stops after three attempts",async()=>{
 let calls=0;
 assert.equal(await sendSaleNotification(row,"test",embed,{sleep,request:async()=>{calls++;throw Error("network");}}),false);
 assert.equal(calls,3);
});
test("rate limit honors retry delay",async()=>{
 let calls=0;const delays=[];
 assert.equal(await sendSaleNotification(row,"test",embed,{sleep:async ms=>delays.push(ms),request:async()=>++calls===1?Response.json({retry_after:1},{status:429}):new Response(null,{status:200})}),true);
 assert.deepEqual(delays,[1000]);
});
