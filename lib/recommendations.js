import model from "../ml/model.js";
import { roleCatalog } from "./roleCatalog.js";

export { roleCatalog };
export const MODEL_VERSION = model.version;

const MIN_SCORE = 10;

// Inference for the one-vs-rest logistic model trained by ml/train.mjs.
export function recommendRoles(skills) {
  const owned = new Set(skills.map((skill) => skill.trim().toLowerCase()).filter(Boolean));
  const x = model.vocab.map((skill) => (owned.has(skill.toLowerCase()) ? 1 : 0));

  return roleCatalog
    .map((role, r) => {
      const z = x.reduce((sum, v, i) => sum + v * model.weights[r][i], model.bias[r]);
      const matchedSkills = role.skills.filter((skill) => owned.has(skill.toLowerCase()));
      const missingSkills = role.skills.filter((skill) => !owned.has(skill.toLowerCase()));
      const { skills: _roleSkills, ...rest } = role;
      return {
        ...rest,
        score: Math.round(100 / (1 + Math.exp(-z))),
        matchedSkills,
        missingSkills,
        explanation: `You list ${matchedSkills.join(", ")}; building ${missingSkills.slice(0, 2).join(" and ") || "more depth"} would strengthen this match.`,
      };
    })
    .filter((role) => role.matchedSkills.length > 0 && role.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
