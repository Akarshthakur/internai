import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import { POST } from "../app/api/analyze/route.js";
import { POST as recommend } from "../app/api/recommend/route.js";
import { extractProfile } from "../lib/profile.js";
import { recommendRoles } from "../lib/recommendations.js";

const resumePath = new URL("./fixtures/resume.docx", import.meta.url);
const pdfPath = new URL("./fixtures/resume.pdf", import.meta.url);

describe("résumé analysis", { concurrency: false }, () => {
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
  const react = profile.skillDetails.find((skill) => skill.name === "React");
  assert.ok(react.confidence > 0 && react.confidence <= 1);
  assert.match(react.evidence, /react/i);
  assert.equal(profile.recommendations[0].title, "Frontend Developer");
  assert.ok(Array.isArray(profile.fields));
  assert.ok(profile.fields.length <= 3);
  assert.ok(profile.fields.every((field, index) => field.score >= 15 && field.score <= 100 && (index === 0 || profile.fields[index - 1].score >= field.score)));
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

test("extracts a text-based PDF résumé", async () => {
  const resume = await readFile(pdfPath);
  const formData = new FormData();
  formData.set("resume", new File([resume], "resume.pdf"));

  const response = await POST(new Request("http://localhost/api/analyze", {
    method: "POST",
    body: formData,
  }));
  const profile = await response.json();

  assert.equal(response.status, 200);
  assert.ok(profile.skills.includes("React"));
  assert.ok(profile.skills.includes("JavaScript"));
  assert.equal(profile.education, "Bachelor");
});

test("does not treat MS Office as a degree or JavaScript as Java", () => {
  const profile = extractProfile("Daily tools: MS Office and JavaScript. Bachelor of Science.");
  assert.equal(profile.education, "Bachelor");
  assert.ok(profile.skills.includes("JavaScript"));
  assert.equal(profile.skills.includes("Java"), false);
});

test("ranks reviewed skills on the recommend endpoint", async () => {
  const response = await recommend(new Request("http://localhost/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills: ["React", "TypeScript"] }),
  }));
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.recommendations[0].title, "Frontend Developer");
});

test("rejects a recommend request without a skill list", async () => {
  const response = await recommend(new Request("http://localhost/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills: "React" }),
  }));

  assert.equal(response.status, 400);
});

test("returns an error when the analysis service fails", async () => {
    const previous = {
      url: process.env.ML_API_URL,
      key: process.env.ML_API_KEY,
    };
    process.env.ML_API_URL = "https://ml.example/analyze";
    process.env.ML_API_KEY = "test-key";
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response("no", { status: 503 });

    try {
      const resume = await readFile(resumePath);
      const formData = new FormData();
      formData.set("resume", new File([resume], "resume.docx"));
      const response = await POST(new Request("http://localhost/api/analyze", {
        method: "POST",
        body: formData,
      }));
      const result = await response.json();
      assert.equal(response.status, 502);
      assert.match(result.error, /analysis service/i);
    } finally {
      globalThis.fetch = originalFetch;
      if (previous.url == null) delete process.env.ML_API_URL;
      else process.env.ML_API_URL = previous.url;
      if (previous.key == null) delete process.env.ML_API_KEY;
      else process.env.ML_API_KEY = previous.key;
    }
  });
});
