import test from "node:test";
import assert from "node:assert/strict";
import {studioInput,runStudioModel,moderateStudio,studioDatabaseError} from "../src/studio.js";
test("explicit creative modes and prompt limits",()=>{assert.equal(studioInput({mode:"chat",prompt:"oi"}),null);assert.equal(studioInput({mode:"image",prompt:"x",format:"bad"}),null);assert.equal(studioInput({mode:"ideas",prompt:"x".repeat(1501)}),null);assert.deepEqual(studioInput({mode:"image",prompt:" logo ",format:"avatar"}),{mode:"image",prompt:"logo",format:"avatar"});});
test("image request returns binary only, never text chat",async()=>{const ai={run:async(model)=>{assert.match(model,/flux/);return {image:"/9j/2Q=="};}};const r=await runStudioModel(ai,{mode:"image",format:"avatar",prompt:"logo",quality:"fast"});assert.equal(r.headers.get("content-type"),"image/jpeg");assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[255,216,255,217]);});
test("ideas request returns text only",async()=>{const r=await runStudioModel({run:async(model)=>{assert.match(model,/gemma/);return {choices:[{message:{content:"1. Neon Store"}}]};}},{mode:"ideas",prompt:"nomes"});assert.deepEqual(await r.json(),{type:"ideas",text:"1. Neon Store"});});

test("moderation fails closed on unknown result",async()=>{assert.equal(await moderateStudio({run:async()=>({response:"safe"})},"logo"),true);assert.equal(await moderateStudio({run:async()=>({response:"unsafe\nS1"})},"bad"),false);await assert.rejects(()=>moderateStudio({run:async()=>({response:"unexpected"})},"logo"));});
test("extra formats accepted",()=>{assert.equal(studioInput({mode:"image",format:"portrait",prompt:"cartaz"}).format,"portrait");});

test("missing D1 migrations get explicit classification",()=>{assert.equal(studioDatabaseError(new Error("D1_ERROR: no such table: studio_usage")),true);assert.equal(studioDatabaseError(new Error("no such column: unlimited")),true);assert.equal(studioDatabaseError(new Error("network error")),false);});
