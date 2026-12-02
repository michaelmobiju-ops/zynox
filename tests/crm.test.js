import test from "node:test";
import assert from "node:assert/strict";
import {normalizeTags,crmApi} from "../src/crm.js";
test("tags validated and deduplicated",()=>{assert.deepEqual(normalizeTags([" VIP ","VIP","recorrente"]),["VIP","recorrente"]);assert.equal(normalizeTags([""]),null);assert.equal(normalizeTags(["x".repeat(33)]),null);});
test("profile write rejects customers outside store",async()=>{
 const calls=[];const env={DB:{prepare(sql){return {bind(...args){calls.push({sql,args});return {first:async()=>null};}};}}};
 const r=await crmApi(new Request("https://zynox.test/api/commerce/crm/profile",{method:"POST"}),env,{id:"store-a"},{customer_id:"other",tags:[],notes:""});
 assert.equal(r.status,404);assert.deepEqual(calls[0].args,["other","store-a"]);assert.equal(calls.length,1);
});
