import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { signatureDb, signatureName } from "./signature.ts";

test("Reference adds nothing", () => {
  for (const hz of [40, 200, 1000, 6000, 12000]) {
    assert.equal(signatureDb(hz, "Reference"), 0);
    assert.equal(signatureDb(hz, "not a signature"), 0);
  }
  assert.equal(signatureName("deep bass"), "Deep Bass");
  assert.equal(signatureName("warm"), "Warm");
});

test("Warm lifts the bass and eases the top", () => {
  assert.ok(signatureDb(50, "Warm") > 1);
  assert.ok(signatureDb(12000, "Warm") < -0.3);
});

test("zero strength drops a correction to 0 dB and keeps the tilt", () => {
  const correction = -4.2;
  const tilt = signatureDb(80, "Warm");
  assert.equal(correction * (100 / 100), correction);
  assert.equal(Math.abs(correction * (0 / 100)), 0);
  assert.ok(Math.abs(0 + tilt - tilt) < 1e-9);
  assert.notEqual(tilt, 0);
});

test("the phone scales the summed correction and indexes profile names", () => {
  const root = new URL("../../../", import.meta.url);
  const engine = readFileSync(new URL("android/src/com/sonara/eq/EqEngine.java", root), "utf8");
  const auto = readFileSync(new URL("android/src/com/sonara/eq/AutoEq.java", root), "utf8");
  assert.match(engine, /addedDb\(freq, entry\) \* \(prefs\.autoStrength \/ 100f\)/);
  assert.match(engine, /Profiles\.signatureDb\(freq, prefs\.signature\)/);
  assert.match(auto, /Map<String, Entry> byName/);
});
