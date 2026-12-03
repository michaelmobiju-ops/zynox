import test from "node:test";
import assert from "node:assert/strict";
import {generateImage,imageModels,imageQuality,ImagePolicyError,buildImagePrompt} from "../src/image-generation.js";
const fakeJpeg="/9j/2Q==";
test("quality uses FLUX.2 multipart, native banner shape and verified expanded prompt",async()=>{
 const calls=[];
 const ai={run:async(model,data)=>{calls.push(model);if(model.includes("gemma"))return {choices:[{message:{content:"Clean contrast and precise golden lettering."}}]};assert.equal(model,imageModels.quality);const form=await new Response(data.multipart.body,{headers:{"content-type":data.multipart.contentType}}).formData();assert.equal(form.get("width"),"1280");assert.equal(form.get("height"),"512");assert.equal(form.get("steps"),"20");assert.match(form.get("prompt"),/BORGES/);assert.match(form.get("prompt"),/golden lettering/);return {image:fakeJpeg};}};
 let checked=false;const r=await generateImage(ai,{format:"banner",prompt:'Escreva "BORGES"',quality:"quality"},async(_ai,p)=>{checked=p.includes("golden lettering");return true;});assert.ok(checked);assert.equal(calls.length,2);assert.equal(r.headers.get("X-Zynox-Image-Quality"),"quality");
});
test("quick profile uses one image inference only",async()=>{const r=await generateImage({run:async(model,b)=>{assert.equal(model,imageModels.fast);assert.equal(b.steps,8);assert.ok(b.prompt.length<=2048);return {image:fakeJpeg};}},{format:"avatar",prompt:"Logo",quality:"fast"});assert.equal(r.headers.get("Content-Type"),"image/jpeg");});
test("blocked expansion never reaches image generation",async()=>{let calls=0;await assert.rejects(()=>generateImage({run:async()=>{calls++;return {response:"enhanced"};}},{format:"image",prompt:"Logo"},async()=>false),ImagePolicyError);assert.equal(calls,1);});
test("invalid profiles and corrupt outputs fail closed",async()=>{assert.equal(imageQuality("other"),null);await assert.rejects(()=>generateImage({run:async()=>({image:"aGVsbG8="})},{format:"avatar",prompt:"Logo",quality:"fast"}));});
