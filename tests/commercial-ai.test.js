import test from "node:test";
import assert from "node:assert/strict";
import {commercialInput,runCommercial} from "../src/commercial-ai.js";
test("only supported commercial tasks accepted",()=>{assert.equal(commercialInput({topic:"other",prompt:"x"}),null);assert.equal(commercialInput({topic:"support",prompt:"x".repeat(2001)}),null);assert.deepEqual(commercialInput({topic:"embed",prompt:" anúncio "}),{topic:"embed",prompt:"anúncio"});});
test("commercial response is plain text without actions",async()=>{const ai={run:async(model,input)=>{assert.match(model,/gemma/);assert.match(input.messages[0].content,/Não publique nada/);assert.equal(input.messages[1].content,"Anúncio");return {response:"Título: Loja"};}};assert.equal(await runCommercial(ai,{topic:"embed",prompt:"Anúncio"}),"Título: Loja");});
