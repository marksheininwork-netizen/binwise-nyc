// "Sort it!": a quick game that teaches the bins.
import { BIN_ORDER } from './bins.js?v=2';

// Pick `n` items, spread across every bin, in a shuffled order.
export function pickRound(items, n = 10, rand = Math.random) {
  const byBin = {};
  for (const id of BIN_ORDER) byBin[id] = shuffle(items.filter((x) => x.bin === id), rand);
  const picked = [];
  let k = 0;
  while (picked.length < n && BIN_ORDER.some((id) => byBin[id].length)) {
    const id = BIN_ORDER[k % BIN_ORDER.length];
    if (byBin[id].length) picked.push(byBin[id].pop());
    k += 1;
  }
  return shuffle(picked, rand);
}

export function shuffle(list, rand = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function grade(answers) {
  const right = answers.filter((a) => a.guess === a.item.bin).length;
  const pct = answers.length ? Math.round((right / answers.length) * 100) : 0;
  let title = 'Keep practicing';
  if (pct === 100) title = 'Sorting legend';
  else if (pct >= 80) title = 'Bin boss';
  else if (pct >= 60) title = 'Getting there';
  return { right, total: answers.length, pct, title };
}

// The trickiest items: the ones players miss most, for the "you missed" review.
export function misses(answers) {
  return answers.filter((a) => a.guess !== a.item.bin);
}
