import test from "node:test";
import assert from "node:assert/strict";
import {generateProductKey,validProductKey,hash,productLicenseApi,validateProductLicense} from "../src/product-licenses.js";
test("product keys are distinct from subscription keys",async()=>{const a=generateProductKey(),b=generateProductKey();assert.ok(validProductKey(a));assert.notEqual(a,b);assert.equal((await hash(a)).length,64);assert.equal(validProductKey("ZYNOX-123"),false);});
test("management cannot cross store boundary",async()=>{const env={DB:{prepare(){return {bind(...args){assert.deepEqual(args,["a","b"]);return {first:async()=>null};}};}}};const r=await productLicenseApi(new Request("https://test.example/api/commerce/product-licenses/manage",{method:"POST"}),env,{id:"a"},{id:"b",action:"revoke"});assert.equal(r.status,404);});
test("invalid validation input never queries database",async()=>{const r=await validateProductLicense(new Request("https://test.example/api/v1/licenses/validate",{method:"POST",body:JSON.stringify({key:"bad",device_id:"device-123"})}),{});assert.equal(r.status,400);});
