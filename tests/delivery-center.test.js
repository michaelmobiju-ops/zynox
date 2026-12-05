import test from "node:test";
import assert from "node:assert/strict";
import {deliveryCenter} from "../src/delivery-center.js";
const request=new Request("https://zynox.test/api/commerce/deliveries/retry",{method:"POST"});
test("retry is scoped to store and refuses unsafe orders",async()=>{
 for(const row of [null,{status:"delivering",quantity:1,confirmed:1},{status:"paid",quantity:11,confirmed:1},{status:"paid",quantity:1,confirmed:0},{status:"paid",quantity:1,confirmed:1,delivered_at:"now"}]){
  let args;const env={DB:{prepare:sql=>{assert.match(sql,/o.store_id=\?/);return {bind:(...a)=>{args=a;return {first:async()=>row};}};}}};
  const r=await deliveryCenter(request,env,{id:"store-a"},{order_id:"order-b"},{deliverOrder:async()=>{throw Error("must not deliver");}});
  assert.deepEqual(args,["order-b","store-a"]);assert.equal(r.status,row?409:404);
 }
});
test("verified multi-unit paid order can be delivered",async()=>{
 const env={DB:{prepare:()=>({bind:()=>({first:async()=>({status:"paid",quantity:2,confirmed:1})})})}};
 const r=await deliveryCenter(request,env,{id:"store-a"},{order_id:"order-a"},{deliverOrder:async(e,id)=>{assert.equal(id,"order-a");return "delivered";}});
 assert.equal(r.status,200);assert.equal((await r.json()).delivery,"delivered");
});
