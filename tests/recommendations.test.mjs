import assert from "node:assert/strict";
import { test } from "node:test";
import { recommendRoles } from "../lib/recommendations.js";

test("returns no role suggestions when there are no reviewed skills", () => {
  assert.deepEqual(recommendRoles([]), []);
});

test("returns only positive, ranked matches for the reviewed skills", () => {
  const matches = recommendRoles(["React", "TypeScript"]);

  assert.equal(matches[0].title, "Frontend Developer");
  assert.deepEqual(matches[0].matchedSkills, ["TypeScript", "React"]);
  assert.ok(matches[0].missingSkills.includes("CSS"));
  assert.ok(matches.every((role, i) => role.score >= 0 && role.score <= 100 && (i === 0 || matches[i - 1].score >= role.score)));
});

test("removing a skill changes the recommendations", () => {
  const withPython = recommendRoles(["Python", "SQL", "Excel"]);
  assert.equal(withPython[0].title, "Data Analyst");
  assert.notEqual(recommendRoles(["React", "HTML", "CSS"])[0].id, withPython[0].id);
});

test("trained model meets the quality bar on held-out synthetic data", async () => {
  const { default: model } = await import("../ml/model.js");
  assert.ok(model.metrics.recallAt3 >= 0.95);
  assert.ok(model.metrics.top1 >= 0.85);
});

test("recommendations only cite skills the user actually has", () => {
  const skills = ["Figma", "UX Design", "User Research"];
  const [top] = recommendRoles(skills);
  assert.equal(top.id, "ux-ui-designer");
  assert.ok(top.matchedSkills.every((skill) => skills.includes(skill)));
});

test("field model predicts a plausible career field from résumé text and meets its bar", async () => {
  const { classifyFields } = await import("../ai/infer.js");
  const { default: model } = await import("../ai/model/field-model.json", { with: { type: "json" } });
  const [top] = classifyFields("Registered nurse with 6 years of patient care, clinical documentation, medication administration and hospital experience");
  assert.equal(top.id, "HEALTHCARE");
  assert.ok(top.score > 0 && top.score <= 100);
  assert.ok(model.metrics.top3 >= 0.8);
});

test("rate limiter blocks a client after the limit", async () => {
  const { rateLimited } = await import("../lib/rateLimit.js");
  const request = new Request("http://x", { headers: { "x-forwarded-for": "9.9.9.9" } });
  const results = Array.from({ length: 4 }, () => rateLimited(request, { limit: 3 }));
  assert.deepEqual(results, [false, false, false, true]);
});
