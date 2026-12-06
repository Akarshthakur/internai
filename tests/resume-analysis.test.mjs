import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { POST } from "../app/api/analyze/route.js";
import { recommendRoles } from "../lib/recommendations.js";

const resumePath = new URL("./fixtures/resume.docx", import.meta.url);

test("extracts a DOCX résumé and recommends a matching role", async () => {
  const resume = await readFile(resumePath);
  const formData = new FormData();
  formData.set("resume", new File([resume], "resume.docx"));

  const response = await POST(new Request("http://localhost/api/analyze", {
    method: "POST",
    body: formData,
  }));
  const profile = await response.json();
  const matches = recommendRoles(profile.skills);

  assert.equal(response.status, 200);
  assert.ok(profile.skills.includes("React"));
  assert.ok(profile.skills.includes("JavaScript"));
  assert.equal(profile.experience, "4 years of experience");
  assert.equal(matches[0].title, "Frontend Developer");
  assert.ok(matches[0].score > 0);
});

test("rejects a file that is not a valid PDF", async () => {
  const formData = new FormData();
  formData.set("resume", new File(["not a PDF"], "resume.pdf"));

  const response = await POST(new Request("http://localhost/api/analyze", {
    method: "POST",
    body: formData,
  }));
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.match(result.error, /valid PDF/i);
});
