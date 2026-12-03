import test from "node:test";
import assert from "node:assert/strict";
import {validDiscordId,validShieldSettings} from "../src/shield.js";
test("shield validates identifiers and bounded settings",()=>{assert.equal(validDiscordId("123456789012345678"),true);assert.equal(validDiscordId("bad"),false);assert.equal(validShieldSettings({attempt_limit:8,pending_limit:3}),true);assert.equal(validShieldSettings({attempt_limit:0,pending_limit:3}),false);});
