import { recommendRoles } from "./recommendations.js";
import { extractProfile, normalizeSkills } from "./profile.js";

export class ServiceError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const MAX_RESPONSE_CHARS = 1_000_000;
const MAX_TEXT = 500;
const MAX_EVIDENCE = 240;

export function analysisConfig() {
  const url = process.env.ML_API_URL?.trim() ?? "";
  const key = process.env.ML_API_KEY?.trim() ?? "";
  const timeoutMs = Number(process.env.ML_API_TIMEOUT_MS);

  if ((url && !key) || (!url && key)) {
    return { error: "Set both ML_API_URL and ML_API_KEY, or leave both empty." };
  }

  return {
    enabled: Boolean(url && key),
    url,
    key,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs >= 100 ? timeoutMs : 8000,
  };
}

function textOrNull(value, max) {
  if (value == null) return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return null;
  if (text.length > max) return undefined;
  return text;
}

function validateProfile(body) {
  const skills = normalizeSkills(body?.skills);
  const experience = textOrNull(body?.experience, MAX_TEXT);
  const education = textOrNull(body?.education, MAX_TEXT);
  if (!skills || experience === undefined || education === undefined) {
    throw new ServiceError("The analysis service sent an unexpected profile.", 502);
  }

  const skillDetails = [];
  if (body?.skillDetails != null) {
    if (!Array.isArray(body.skillDetails) || body.skillDetails.length > skills.length + 10) {
      throw new ServiceError("The analysis service sent an unexpected profile.", 502);
    }
    for (const detail of body.skillDetails) {
      const name = textOrNull(detail?.name, 80);
      const canonicalId = textOrNull(detail?.canonicalId, 80);
      const evidence = textOrNull(detail?.evidence, MAX_EVIDENCE);
      const confidence = detail?.confidence;
      if (!name || !canonicalId || evidence === undefined) {
        throw new ServiceError("The analysis service sent an unexpected profile.", 502);
      }
      if (typeof confidence !== "number" || confidence < 0 || confidence > 1) {
        throw new ServiceError("The analysis service sent an unexpected profile.", 502);
      }
      skillDetails.push({ name, canonicalId, confidence, evidence });
    }
  }

  return { skills, experience, education, skillDetails };
}

function validateRecommendations(body) {
  if (!Array.isArray(body?.recommendations) || body.recommendations.length > 10) {
    throw new ServiceError("The analysis service sent unexpected role matches.", 502);
  }

  return body.recommendations.slice(0, 3).map((role) => {
    const title = textOrNull(role?.title, 120);
    const description = textOrNull(role?.description, MAX_TEXT);
    const explanation = textOrNull(role?.explanation, MAX_TEXT);
    const id = textOrNull(role?.id, 80);
    const matchedSkills = normalizeSkills(role?.matchedSkills ?? []);
    const missingSkills = normalizeSkills(role?.missingSkills ?? []);
    const score = role?.score;
    if (!id || !title || !description || !explanation || !matchedSkills || !missingSkills) {
      throw new ServiceError("The analysis service sent unexpected role matches.", 502);
    }
    if (typeof score !== "number" || score < 0 || score > 100) {
      throw new ServiceError("The analysis service sent unexpected role matches.", 502);
    }
    return {
      id,
      title,
      description,
      explanation,
      matchedSkills,
      missingSkills,
      score: Math.round(score),
    };
  }).sort((first, second) => second.score - first.score);
}

async function requestService(config, payload) {
  let response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new ServiceError(
      timedOut ? "The analysis service timed out. Please try again." : "The analysis service is unavailable.",
      timedOut ? 504 : 502,
    );
  }

  if (!response.ok) {
    throw new ServiceError("The analysis service could not complete this request.", 502);
  }

  const raw = await response.text();
  if (raw.length > MAX_RESPONSE_CHARS) {
    throw new ServiceError("The analysis service sent a response that is too large.", 502);
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new ServiceError("The analysis service sent an unreadable response.", 502);
  }
}

export async function resolveProfile(text) {
  const config = analysisConfig();
  if (config.error) throw new ServiceError(config.error, 500);
  if (!config.enabled) {
    const profile = extractProfile(text);
    return { ...profile, recommendations: recommendRoles(profile.skills), analysis: "builtin" };
  }

  const profile = validateProfile(await requestService(config, { task: "analyze", text }));
  return { ...profile, analysis: "external" };
}

export async function resolveRecommendations(skills) {
  const config = analysisConfig();
  if (config.error) throw new ServiceError(config.error, 500);
  const reviewed = normalizeSkills(skills);
  if (!reviewed) throw new ServiceError("Review your skills and try again.", 400);
  if (!config.enabled) return recommendRoles(reviewed);

  return validateRecommendations(await requestService(config, { task: "recommend", skills: reviewed }));
}
