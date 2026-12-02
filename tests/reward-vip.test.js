import test from "node:test";
import assert from "node:assert/strict";
import {safeVipRole} from "../src/reward-vip.js";
const guild="123456789012345678",role="234567890123456789";
test("VIP role must be cosmetic and unmanaged",async()=>{
 for(const [permissions,managed,expected] of [["0",false,true],["8",false,false],["0",true,false]]){
  assert.equal(await safeVipRole("token",guild,role,async()=>Response.json([{id:role,permissions,managed}])),expected);
 }
 assert.equal(await safeVipRole("token",guild,guild,async()=>{throw Error("unexpected")}),false);
});
