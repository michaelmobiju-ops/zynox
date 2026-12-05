import test from "node:test";
import assert from "node:assert/strict";
import {recoverPaidOrders} from "../src/delivery-recovery.js";
test("recovery selects only verified paid orders and isolates failures",async()=>{
 let sql;
 const env={DB:{prepare(s){sql=s;return {all:async()=>({results:[{id:"a"},{id:"b"},{id:"c"}]})};}}};
 const ids=[];
 const result=await recoverPaidOrders(env,{deliverOrder:async(e,id)=>{ids.push(id);if(id==="b")throw Error("failure");return id==="a"?"delivered":"pending";}});
 assert.deepEqual(ids,["a","b","c"]);
 assert.deepEqual(result,{selected:3,delivered:1,pending:1,errors:1});
 assert.match(sql,/o\.status='paid'/);
 assert.match(sql,/o\.quantity BETWEEN 1 AND 10/);
 assert.match(sql,/m\.status='confirmed'/);
 assert.match(sql,/p\.status='paid'/);
 assert.match(sql,/LIMIT 10/);
});
