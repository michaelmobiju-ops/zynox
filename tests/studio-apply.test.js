import test from "node:test";
import assert from "node:assert/strict";
import {validArtwork,destinations} from "../src/studio-apply.js";
test("only bounded PNG and JPEG payloads accepted",()=>{assert.equal(validArtwork(Uint8Array.from([137,80,78,71,13,10,26,10,0,0]),"image/png"),true);assert.equal(validArtwork(new Uint8Array(10),"image/png"),false);assert.equal(validArtwork(new Uint8Array(10),"image/svg+xml"),false);assert.equal(validArtwork(new Uint8Array(5242881),"image/jpeg"),false);});
test("only explicit destinations",()=>{assert.deepEqual(destinations,["avatar","bot_banner","store_banner","product","sale_banner"]);});
