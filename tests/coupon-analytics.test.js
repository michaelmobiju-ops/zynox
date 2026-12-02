import test from "node:test";
import assert from "node:assert/strict";
import {couponAnalytics} from "../src/coupon-analytics.js";
test("analytics scopes both queries to the requested store and separates confirmed revenue",async()=>{
 const calls=[];
 const stats={reservations:2,paid:1,discount_cents:200,revenue_cents:800},rows=[{code:"TEST"}];
 const env={DB:{prepare(sql){return {bind(id){calls.push({sql,id});return {first:async()=>stats,all:async()=>({results:rows})};}};}}};
 assert.deepEqual(await couponAnalytics(env,"store-a"),{stats,rows});
 assert.equal(calls.length,2);
 for(const call of calls){assert.equal(call.id,"store-a");assert.match(call.sql,/o.store_id=\?/);assert.match(call.sql,/c.store_id=o.store_id/);}
 assert.match(calls[0].sql,/paid','delivering','delivered/);
 assert.match(calls[1].sql,/LIMIT 100/);
});
