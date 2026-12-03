import test from "node:test";
import assert from "node:assert/strict";
import {encryptLicenseStock,normalizeImportedKeys,generateProductKey} from "../src/product-licenses.js";
import {decryptStock} from "../src/payment-webhook.js";
test("stock encryption is compatible with delivery",async()=>{const key=generateProductKey(),secret="x".repeat(48);const x=await encryptLicenseStock(key,"variant",secret);assert.equal(await decryptStock(x.encrypted,"variant",secret),key);assert.equal(x.fingerprint.length,64);});
test("import rejects duplicate and malformed keys",()=>{const key=generateProductKey();assert.equal(normalizeImportedKeys([key,key]),null);assert.equal(normalizeImportedKeys(["bad"]),null);assert.deepEqual(normalizeImportedKeys([key.toLowerCase()]),[key]);});
