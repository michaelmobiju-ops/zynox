import test from "node:test";
import assert from "node:assert/strict";
import {normalizeBranding,brandEmbed} from "../src/branding.js";
test("branding validates colors, text and HTTPS",()=>{assert.equal(normalizeBranding({accent:"#bad"}),null);assert.equal(normalizeBranding({accent:"#AABBCC",banner_url:"javascript:alert(1)"}),null);assert.equal(normalizeBranding({accent:"#AABBCC",footer:"x".repeat(121)}),null);assert.equal(normalizeBranding({accent:"#aabbcc",display_name:" Loja "}).display_name,"Loja");});
test("brand preserves explicit image",()=>{const embed={title:"Produto",color:1,image:{url:"https://example.com/a"}};assert.deepEqual(brandEmbed(embed,{accent:"#AABBCC",footer:"Loja",banner_url:"https://example.com/b"},{accent:true,banner:true}),{...embed,color:0xAABBCC,footer:{text:"Loja"}});});
