import test from "node:test";
import assert from "node:assert/strict";
import {campaignInput} from "../src/marketing.js";
test("campaign validates channel, schedule and safe image URLs",()=>{const now=Date.parse("2026-12-03T12:00:00Z"),b={kind:"launch",name:"Lançamento",title:"Novidade",message:"Confira",channel_id:"123456789012345678",scheduled_at:"2026-12-03T13:00:00.000Z"};assert.ok(campaignInput(b,now));assert.equal(campaignInput({...b,image_url:"javascript:alert(1)"},now),null);assert.equal(campaignInput({...b,scheduled_at:"2027-12-03T13:00:00.000Z"},now),null);});
