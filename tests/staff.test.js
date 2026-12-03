import test from "node:test";
import assert from "node:assert/strict";
import {normalizeStaff} from "../src/staff.js";
test("staff permissions are allowlisted and cannot grant owner privileges",()=>{const b={role_name:"Suporte",department:"Suporte"};assert.equal(normalizeStaff({...b,permissions:["owner"]}),null);assert.equal(normalizeStaff({...b,permissions:["crm.edit"]}),null);assert.deepEqual(normalizeStaff({...b,permissions:["crm.read","crm.edit","crm.read"]}).permissions,["crm.read","crm.edit"]);});
