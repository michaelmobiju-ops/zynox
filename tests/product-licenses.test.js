import test from "node:test";
import assert from "node:assert/strict";
import {generateProductKey,validProductKey,hash,productLicenseApi,validateProductLicense} from "../src/product-licenses.js";
test("product keys are distinct from subscription keys",async()=>{const a=generateProductKey(),b=generateProductKey();assert.ok(validProductKey(a));assert.notEqual(a,b);assert.equal((await hash(a)).length,64);assert.equal(validProductKey("ZYNOX-123"),false);});
test("management cannot cross store boundary",async()=>{const env={DB:{prepare(){return {bind(...args){assert.deepEqual(args,["a","b"]);return {first:async()=>null};}};}}};const r=await productLicenseApi(new Request("https://test.example/api/commerce/product-licenses/manage",{method:"POST"}),env,{id:"a"},{id:"b",action:"revoke"});assert.equal(r.status,404);});
test("invalid validation input never queries database",async()=>{const r=await validateProductLicense(new Request("https://test.example/api/v1/licenses/validate",{method:"POST",body:JSON.stringify({key:"bad",device_id:"device-123"})}),{});assert.equal(r.status,400);});

test("new short keys use ZYNOX prefix and 16 characters",()=>{for(let i=0;i<100;i++){const k=generateProductKey();assert.match(k,/^ZYNOX-[0-9A-HJKMNP-TV-Z]{16}$/);assert.ok(validProductKey(k));}assert.ok(validProductKey("ZL-"+"A".repeat(48)));});
test("validation requires a trusted store credential",async()=>{const r=await validateProductLicense(new Request("https://test.example/api/v1/licenses/validate",{method:"POST",body:JSON.stringify({key:generateProductKey(),account_id:"customer-a",device_id:"device-123"})}),{});assert.equal(r.status,401);});
