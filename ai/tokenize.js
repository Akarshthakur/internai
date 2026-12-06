// Shared by training and inference so features always match.
export function tokenize(text) {
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#]*/g) ?? [];
  const tokens = words.filter((w) => w.length > 1);
  const bigrams = tokens.slice(1).map((w, i) => `${tokens[i]} ${w}`);
  return [...tokens, ...bigrams];
}
