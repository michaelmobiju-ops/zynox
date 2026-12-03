import test from "node:test";
import assert from "node:assert/strict";
import {normalizeFlow,renderFlow} from "../src/flow.js";
test("flow accepts only permitted triggers and actions",()=>{const b={name:"Estoque",trigger_type:"low_stock",action_type:"notification",threshold:2,template:"{produto}: {estoque}"};assert.ok(normalizeFlow(b));assert.equal(normalizeFlow({...b,action_type:"webhook"}),null);assert.equal(normalizeFlow({...b,threshold:-1}),null);assert.equal(renderFlow(b.template,{product:"Key",available:0}),"Key: 0");});
