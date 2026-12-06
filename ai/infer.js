import model from "./model/field-model.json" with { type: "json" };
import { tokenize } from "./tokenize.js";

// Static import so the bundler ships the model to serverless deployments.
const loadModel = () => model;

function vectorize(tokens, current) {
  const index = new Map(current.vocab.map((token, i) => [token, i]));
  const counts = new Map();
  for (const token of tokens) {
    const at = index.get(token);
    if (at !== undefined) counts.set(at, (counts.get(at) ?? 0) + 1);
  }
  const entries = [...counts].map(([at, count]) => [at, (1 + Math.log(count)) * current.idf[at]]);
  const norm = Math.sqrt(entries.reduce((sum, [, value]) => sum + value * value, 0)) || 1;
  return entries.map(([at, value]) => [at, value / norm]);
}

export function classifyFields(text, limit = 3) {
  const current = loadModel();
  const x = vectorize(tokenize(text), current);
  const scores = current.labels.map((_, labelIndex) =>
    x.reduce((sum, [at, value]) => sum + value * current.weights[labelIndex][at], current.bias[labelIndex]),
  );
  const max = Math.max(...scores);
  const exp = scores.map((score) => Math.exp(score - max));
  const total = exp.reduce((sum, value) => sum + value, 0);

  const ranked = current.labels
    .map((label, labelIndex) => ({
      id: label,
      title: label.toLowerCase().split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" "),
      score: Math.round((exp[labelIndex] / total) * 100),
      terms: x
        .map(([at, value]) => ({ term: current.vocab[at], weight: value * current.weights[labelIndex][at] }))
        .filter((item) => item.weight > 0 && !item.term.includes(" "))
        .sort((first, second) => second.weight - first.weight)
        .slice(0, 4)
        .map((item) => item.term),
    }))
    .sort((first, second) => second.score - first.score);

  // 24 classes makes ~4% a coin flip. Hide a guess that is not actually ahead.
  if (!ranked[0] || ranked[0].score < 20) return [];
  return ranked.filter((field) => field.score >= 15).slice(0, limit);
}
