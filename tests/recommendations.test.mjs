import assert from "node:assert/strict";
import { test } from "node:test";
import { recommendRoles } from "../lib/recommendations.js";

test("returns no role suggestions when there are no reviewed skills", () => {
  assert.deepEqual(recommendRoles([]), []);
});

test("returns only positive, ranked matches for the reviewed skills", () => {
  const matches = recommendRoles(["React", "TypeScript"]);

  assert.equal(matches.length, 1);
  assert.equal(matches[0].title, "Frontend Developer");
  assert.equal(matches[0].score, 33);
  assert.deepEqual(matches[0].matchedSkills, ["TypeScript", "React"]);
});
