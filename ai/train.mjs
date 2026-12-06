// Trains a TF-IDF + softmax-regression résumé→career-field classifier on real résumés.
// Input:  ai/archive/Resume/Resume.csv (git-ignored raw data, columns ID,Resume_str,Resume_html,Category)
// Output: ai/model/field-model.json (the only artifact the app needs / that gets committed)
// Run:    npm run train:fields
import { readFileSync, writeFileSync } from "node:fs";
import { tokenize } from "./tokenize.js";

const CSV = new URL("./archive/Resume/Resume.csv", import.meta.url);
const OUT = new URL("./model/field-model.json", import.meta.url);
const FEATURES = 6000;
const EPOCHS = 300;
const LR = 30;
const L2 = 1e-4;

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

const [header, ...rows] = parseCsv(readFileSync(CSV, "utf8"));
const iText = header.indexOf("Resume_str"), iCat = header.indexOf("Category");
const docs = rows.filter((r) => r[iText] && r[iCat]).map((r) => ({ tokens: tokenize(r[iText]), label: r[iCat].trim() }));
// Drop exact duplicate résumés so they can't leak between train and test.
const seen = new Set();
const unique = docs.filter((d) => { const k = d.tokens.join(" "); return seen.has(k) ? false : (seen.add(k), true); });

const labels = [...new Set(unique.map((d) => d.label))].sort();
const labelIndex = new Map(labels.map((l, i) => [l, i]));

// Stratified 80/20 split.
const train = [], test = [];
for (const label of labels) {
  const group = unique.filter((d) => d.label === label).sort(() => rand() - 0.5);
  const cut = Math.round(group.length * 0.8);
  train.push(...group.slice(0, cut));
  test.push(...group.slice(cut));
}

// Vocabulary and IDF from the training set only.
const df = new Map();
for (const d of train) for (const t of new Set(d.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
const vocab = [...df].filter(([, n]) => n >= 3 && n <= train.length * 0.8)
  .sort((a, b) => b[1] - a[1]).slice(0, FEATURES).map(([t]) => t);
const vIndex = new Map(vocab.map((t, i) => [t, i]));
const idf = vocab.map((t) => Math.log((1 + train.length) / (1 + df.get(t))) + 1);

function vectorize(tokens) {
  const counts = new Map();
  for (const t of tokens) { const i = vIndex.get(t); if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1); }
  const entries = [...counts].map(([i, c]) => [i, (1 + Math.log(c)) * idf[i]]);
  const norm = Math.sqrt(entries.reduce((s, [, v]) => s + v * v, 0)) || 1;
  return entries.map(([i, v]) => [i, v / norm]);
}

const C = labels.length, F = vocab.length;
const W = labels.map(() => new Float64Array(F)), b = new Float64Array(C);
const classCount = labels.map((l) => train.filter((d) => d.label === l).length);
const classWeight = classCount.map((n) => train.length / (C * n));
const trainX = train.map((d) => vectorize(d.tokens)), trainY = train.map((d) => labelIndex.get(d.label));

function probs(x) {
  const z = labels.map((_, c) => x.reduce((s, [i, v]) => s + v * W[c][i], b[c]));
  const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), sum = e.reduce((s, v) => s + v, 0);
  return e.map((v) => v / sum);
}

for (let epoch = 0; epoch < EPOCHS; epoch += 1) {
  const gW = W.map(() => new Float64Array(F)), gb = new Float64Array(C);
  trainX.forEach((x, n) => {
    const p = probs(x);
    for (let c = 0; c < C; c += 1) {
      const err = (p[c] - (trainY[n] === c ? 1 : 0)) * classWeight[trainY[n]];
      gb[c] += err;
      for (const [i, v] of x) gW[c][i] += err * v;
    }
  });
  for (let c = 0; c < C; c += 1) {
    b[c] -= (LR * gb[c]) / train.length;
    for (let i = 0; i < F; i += 1) W[c][i] -= LR * (gW[c][i] / train.length + L2 * W[c][i]);
  }
}

let top1 = 0, top3 = 0;
const perClass = Object.fromEntries(labels.map((l) => [l, { n: 0, hit: 0 }]));
for (const d of test) {
  const p = probs(vectorize(d.tokens));
  const ranked = [...p.keys()].sort((a, c) => p[c] - p[a]);
  const truth = labelIndex.get(d.label);
  perClass[d.label].n += 1;
  if (ranked[0] === truth) { top1 += 1; perClass[d.label].hit += 1; }
  if (ranked.slice(0, 3).includes(truth)) top3 += 1;
}

const r4 = (v) => Number(v.toFixed(4));
const model = {
  version: "tfidf-softmax-resume-v1",
  trainedOn: `${train.length} real résumés (Kaggle "Resume Dataset", 24 categories), deduplicated`,
  labels, vocab, idf: idf.map(r4),
  weights: W.map((row) => [...row].map(r4)), bias: [...b].map(r4),
  metrics: {
    testSize: test.length, top1: r4(top1 / test.length), top3: r4(top3 / test.length),
    perClassTop1: Object.fromEntries(Object.entries(perClass).map(([l, s]) => [l, r4(s.hit / s.n)])),
  },
};
writeFileSync(OUT, JSON.stringify(model));
console.log(model.version, model.trainedOn, { ...model.metrics, perClassTop1: undefined });
console.log(model.metrics.perClassTop1);
