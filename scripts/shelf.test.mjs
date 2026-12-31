import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function shelfAlpha(sin, A, q) {
  const slope = q > 0.05 ? q : 1;
  const inside = (A + 1 / A) * (1 / slope - 1) + 2;
  return (sin / 2) * Math.sqrt(Math.max(inside, 1e-6));
}

function lowShelfDb(freq, f0, gainDb, q) {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * f0) / 48000;
  const cos = Math.cos(w0);
  const alpha = shelfAlpha(Math.sin(w0), A, q);
  const two = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 - (A - 1) * cos + two);
  const b1 = 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = A * (A + 1 - (A - 1) * cos - two);
  const a0 = A + 1 + (A - 1) * cos + two;
  const a1 = -2 * (A - 1 + (A + 1) * cos);
  const a2 = A + 1 + (A - 1) * cos - two;
  const w = (2 * Math.PI * freq) / 48000;
  const z1r = Math.cos(w);
  const z1i = -Math.sin(w);
  const z2r = Math.cos(2 * w);
  const z2i = -Math.sin(2 * w);
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;
  const numR = nb0 + nb1 * z1r + nb2 * z2r;
  const numI = nb1 * z1i + nb2 * z2i;
  const denR = 1 + na1 * z1r + na2 * z2r;
  const denI = na1 * z1i + na2 * z2i;
  const mag = Math.hypot(numR, numI) / (Math.hypot(denR, denI) || 1);
  return 20 * Math.log10(mag);
}

test("shelf slope 1 is about half the gain at the cutoff", () => {
  const atCutoff = lowShelfDb(100, 100, 6, 1);
  assert.ok(Math.abs(atCutoff - 3) < 0.2, atCutoff);
});

test("a shallower shelf is not the same curve", () => {
  const broad = lowShelfDb(40, 100, 6, 1);
  const narrow = lowShelfDb(40, 100, 6, 0.5);
  assert.ok(Math.abs(narrow - broad) > 0.4);
});

test("Android punch times are milliseconds", () => {
  const engine = readFileSync(new URL("../android/src/com/sonara/eq/EqEngine.java", import.meta.url), "utf8");
  assert.match(engine, /MBC_ATTACK = \{3f, 4f, 8f, 10f, 10f\}/);
  assert.match(engine, /MBC_RELEASE = \{55f, 70f, 90f, 100f, 100f\}/);
  assert.match(engine, /1f, 50f, 20f, -0\.8f, 0f/);
  assert.doesNotMatch(engine, /0\.003f/);
});
