import assert from "node:assert/strict";
import test from "node:test";
import { mergeProfiles, parseProfiles, profilesDocument } from "./library.ts";
import type { Profile } from "./profiles.ts";

function profile(id: string, name: string): Profile {
  return {
    id,
    name,
    bandCount: 10,
    bands: [0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    effects: { clarity: 1, ambience: 0, punch: 2, width: 0, bass: 3 },
    autoOn: true,
    autoName: "HD 600",
    autoStrength: 80,
    signature: "Warm",
  };
}

test("import adds profiles and does not remove the ones already saved", () => {
  const local = [profile("mine-1", "Night")];
  const file = parseProfiles(
    profilesDocument([profile("mine-1", "Night changed"), profile("mine-2", "Bus")]),
  );
  assert.ok(file);
  const merged = mergeProfiles(local, file);
  assert.deepEqual(
    merged.map((item) => item.name),
    ["Night", "Bus"],
  );
  assert.equal(merged[0]?.bands[1], 1);
});

test("a bad file is rejected and an empty list adds nothing", () => {
  assert.equal(parseProfiles("nope"), null);
  assert.deepEqual(mergeProfiles([profile("mine-1", "Night")], []), [profile("mine-1", "Night")].map((item) => item));
  const empty = parseProfiles('{"soundnote":1,"profiles":[]}');
  assert.deepEqual(empty, []);
});
