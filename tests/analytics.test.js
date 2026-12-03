import test from "node:test";
import assert from "node:assert/strict";
import {analyticsRange} from "../src/analytics.js";
test("bounded inclusive date intervals and equal comparison",()=>{const now=Date.parse("2026-12-03");assert.deepEqual(analyticsRange(new URLSearchParams("from=2026-12-01&to=2026-12-03"),now),{from:"2026-12-01",to:"2026-12-03",end:"2026-12-04",days:3,previousFrom:"2026-11-28",previousTo:"2026-11-30"});for(const q of ["from=2026-02-30","from=2024-01-01","to=2026-12-04","from=2026-12-03&to=2026-12-01"])assert.equal(analyticsRange(new URLSearchParams(q),now),null);});
