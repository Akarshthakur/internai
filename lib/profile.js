const skillAliases = [
  ["JavaScript", ["javascript", "js"]],
  ["TypeScript", ["typescript", "ts"]],
  ["React", ["react", "react.js", "reactjs"]],
  ["Next.js", ["next.js", "nextjs"]],
  ["HTML", ["html", "html5"]],
  ["CSS", ["css", "css3"]],
  ["Node.js", ["node.js", "nodejs"]],
  ["Python", ["python"]],
  ["Java", ["java"]],
  ["SQL", ["sql", "mysql", "postgresql", "postgres"]],
  ["REST APIs", ["rest api", "restful api", "rest apis"]],
  ["Docker", ["docker"]],
  ["Excel", ["excel", "microsoft excel"]],
  ["Tableau", ["tableau"]],
  ["Power BI", ["power bi"]],
  ["Statistics", ["statistics", "statistical analysis"]],
  ["Machine Learning", ["machine learning", "ml"]],
  ["TensorFlow", ["tensorflow"]],
  ["PyTorch", ["pytorch"]],
  ["NLP", ["natural language processing", "nlp"]],
  ["Figma", ["figma"]],
  ["UX Design", ["ux design", "user experience"]],
  ["UI Design", ["ui design", "user interface"]],
  ["User Research", ["user research", "usability research"]],
  ["Prototyping", ["prototyping", "prototypes"]],
  ["Adobe XD", ["adobe xd"]],
  ["Product Management", ["product management", "product manager"]],
  ["Agile", ["agile", "scrum"]],
  ["Roadmapping", ["roadmapping", "product roadmap"]],
  ["Analytics", ["analytics", "data analytics"]],
  ["Communication", ["communication", "stakeholder management"]],
  ["Git", ["git", "github"]],
  ["C++", ["c++"]],
  ["C#", ["c#"]],
  ["AWS", ["aws", "amazon web services"]],
  ["Azure", ["azure", "microsoft azure"]],
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTerm(text, term) {
  const expression = escapeRegExp(term).replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${expression}(?=$|[^a-z0-9])`, "gi");
}

function detectSkill(text, [name, aliases]) {
  const hits = aliases.flatMap((alias) =>
    [...text.matchAll(findTerm(text, alias))].map((match) => ({ alias, index: match.index + match[1].length })),
  );
  if (hits.length === 0) return null;

  const first = hits.reduce((a, b) => (a.index <= b.index ? a : b));
  const evidence = text
    .slice(Math.max(0, first.index - 50), first.index + first.alias.length + 50)
    .replace(/\s+/g, " ")
    .trim();
  const confidence = Math.min(0.98, 0.55 + 0.12 * Math.min(hits.length, 3) + (first.alias.length > 3 ? 0.07 : 0));

  return {
    name,
    canonicalId: name.toLowerCase().replace(/[^a-z0-9+#]+/g, "-").replace(/^-|-$/g, ""),
    confidence: Number(confidence.toFixed(2)),
    evidence,
  };
}

export function extractProfile(text) {
  const skillDetails = skillAliases.map((entry) => detectSkill(text, entry)).filter(Boolean);

  const experienceMatch = text.match(/\b(\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?))\b/i);
  const educationMatch = text.match(
    /\b(Ph\.D\.|PhD|doctorate|master(?:'s)?|M\.S\.|M\.Sc\.|MBA|M\.Tech|bachelor(?:'s)?|B\.S\.|B\.A\.|B\.Tech|associate(?:'s)?|diploma)\b/i,
  );

  return {
    skills: skillDetails.map((detail) => detail.name),
    skillDetails,
    experience: experienceMatch ? `${experienceMatch[1].replace(/\s+/g, " ")} of experience` : null,
    education: educationMatch ? educationMatch[1].replace(/\s+/g, " ") : null,
  };
}

const MAX_SKILLS = 40;
const MAX_SKILL_LENGTH = 80;

export function normalizeSkills(skills) {
  if (!Array.isArray(skills) || skills.length > MAX_SKILLS) return null;

  const seen = new Set();
  const cleaned = [];
  for (const skill of skills) {
    if (typeof skill !== "string") return null;
    const name = skill.trim().replace(/\s+/g, " ");
    if (!name || name.length > MAX_SKILL_LENGTH) return null;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(name);
  }
  return cleaned;
}
