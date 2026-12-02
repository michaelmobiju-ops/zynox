import test from "node:test";
import assert from "node:assert/strict";
import {normalizeTags,crmApi,csvCell} from "../src/crm.js";
test("tags validated and deduplicated",()=>{assert.deepEqual(normalizeTags([" VIP ","VIP","recorrente"]),["VIP","recorrente"]);assert.equal(normalizeTags([""]),null);assert.equal(normalizeTags(["x".repeat(33)]),null);});
test("profile write rejects customers outside store",async()=>{
 const calls=[];const env={DB:{prepare(sql){return {bind(...args){calls.push({sql,args});return {first:async()=>null};}};}}};
 const r=await crmApi(new Request("https://zynox.test/api/commerce/crm/profile",{method:"POST"}),env,{id:"store-a"},{customer_id:"other",tags:[],notes:""});
 assert.equal(r.status,404);assert.deepEqual(calls[0].args,["other","store-a"]);assert.equal(calls.length,1);
});

test("CSV escapes quotes and spreadsheet formulas",()=>{
 assert.equal(csvCell('a"b'),'"a""b"');
 assert.equal(csvCell(" =1+1"),'"\' =1+1"');
 assert.equal(csvCell("@SUM(1)"),'"\'@SUM(1)"');
});
test("export scoped to store and filtered segment, omits notes",async()=>{
 const calls=[];const env={DB:{prepare(sql){return {bind(...args){calls.push({sql,args});return {all:async()=>({results:[{username:"=1",discord_id:"123",purchases:2,spent_cents:100,tags_json:"[]",notes:"PRIVATE"}]})};}};}}};
 const r=await crmApi(new Request("https://zynox.test/api/commerce/crm/export?segment=recurring"),env,{id:"s"},{});
 assert.equal(r.status,200);assert.equal(calls[0].args[0],"s");assert.match(calls[0].sql,/purchases>=2/);assert.doesNotMatch(await r.text(),/PRIVATE/);
});
