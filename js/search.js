// Forgiving search: matches names, other names, plurals and small typos.
// Pure functions only, so they can be tested in Node.

export function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Very small stemmer: "bottles" -> "bottle", "boxes" -> "box", "batteries" -> "battery".
export function stem(word) {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && /(sh|ch|x|ss)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function tokens(text) {
  return normalize(text).split(' ').filter(Boolean).map(stem);
}

// Edit distance with adjacent swaps (Damerau-Levenshtein, optimal string alignment).
export function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

// How many typos we forgive for a word of this length.
function allowedTypos(word) {
  if (word.length <= 3) return 0;
  if (word.length === 4) return 1;
  if (word.length <= 6) return 1;
  return 2;
}

// Score how well one query word matches one word of a phrase.
function wordScore(q, w) {
  if (q === w) return 1;
  if (q.length >= 3 && w.startsWith(q)) return 0.7;
  if (q.length >= 4 && w.includes(q)) return 0.55;
  // Typos only count when the first letter is right ("piza" yes, "foil" vs "oil" no).
  if (q[0] !== w[0]) return 0;
  const typos = editDistance(q, w, 2);
  if (typos <= allowedTypos(q)) return 0.8 - typos * 0.1;
  return 0;
}

// Score a query against one phrase (an item name or one of its other names).
export function phraseScore(query, phrase) {
  const nq = normalize(query);
  const np = normalize(phrase);
  if (!nq) return 0;
  if (nq === np) return 100;
  if (stem(nq) === stem(np)) return 95;
  const qWords = tokens(query);
  const pWords = tokens(phrase);
  let total = 0;
  for (const q of qWords) {
    let best = 0;
    for (const w of pWords) best = Math.max(best, wordScore(q, w));
    if (best === 0) return 0; // every query word must match something
    total += best;
  }
  const coverage = total / qWords.length; // 0..1
  const tightness = qWords.length / Math.max(pWords.length, qWords.length); // prefers short phrases
  let score = 40 + coverage * 40 + tightness * 10;
  if (np.startsWith(nq)) score += 3;
  // The last word is usually what the thing is: "box" means a box, not a box spring.
  if (qWords[qWords.length - 1] === pWords[pWords.length - 1]) score += 6;
  return Math.min(score, 94);
}

export function scoreItem(query, item) {
  let best = phraseScore(query, item.name);
  for (const alt of item.aka) best = Math.max(best, phraseScore(query, alt) - 2);
  return best;
}

// Is the best match clearly the one the person meant?
export function isConfident(hits) {
  if (!hits.length) return false;
  const [a, b] = hits;
  if (a.score >= 95) return true;
  if (a.score < 70) return false;
  return !b || a.score - b.score >= 6;
}

export function search(query, items, limit = 8) {
  if (!normalize(query)) return [];
  return items
    .map((item) => ({ item, score: scoreItem(query, item) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, limit);
}
