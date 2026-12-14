import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickRound, grade, misses, shuffle } from '../js/quiz.js';
import { summarize, streak, lastSevenDays, perDay, startOfDay, DAY_MS } from '../js/tracker.js';
import { ITEMS } from '../js/items.js';

function seeded(seed = 42) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test('a round has 10 different items from all five bins', () => {
  const round = pickRound(ITEMS, 10, seeded());
  assert.equal(round.length, 10);
  assert.equal(new Set(round.map((x) => x.name)).size, 10);
  assert.equal(new Set(round.map((x) => x.bin)).size, 5);
});

test('shuffle keeps every element', () => {
  const a = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffle(a, seeded()).sort(), a);
});

test('grade and misses', () => {
  const [a, b] = ITEMS;
  const answers = [
    { item: a, guess: a.bin },
    { item: b, guess: 'trash' === b.bin ? 'paper' : 'trash' },
  ];
  const g = grade(answers);
  assert.equal(g.right, 1);
  assert.equal(g.pct, 50);
  assert.equal(misses(answers).length, 1);
  assert.equal(grade([{ item: a, guess: a.bin }]).title, 'Sorting legend');
});

test('summary counts the diversion rate', () => {
  const now = Date.now();
  const s = summarize([
    { bin: 'mgpc', kg: 0.1, at: now },
    { bin: 'compost', kg: 0.3, at: now },
    { bin: 'paper', kg: 0.1, at: now },
    { bin: 'trash', kg: 0.5, at: now },
  ]);
  assert.equal(s.count, 4);
  assert.equal(s.rate, 75);
  assert.equal(s.kg, 1);
  assert.equal(s.divertedKg, 0.5);
  assert.equal(summarize([]).rate, 0);
});

test('only the last seven days count', () => {
  const now = Date.now();
  const kept = lastSevenDays([{ at: now }, { at: now - 3 * DAY_MS }, { at: now - 10 * DAY_MS }], now);
  assert.equal(kept.length, 2);
});

test('streak counts days in a row', () => {
  const today = startOfDay(Date.now()) + 12 * 3600 * 1000;
  const e = (d) => ({ at: today - d * DAY_MS });
  assert.equal(streak([e(0), e(1), e(2), e(4)], today), 3);
  assert.equal(streak([e(1), e(2)], today), 2); // yesterday still counts
  assert.equal(streak([e(3)], today), 0);
});

test('perDay returns seven days, oldest first', () => {
  const now = Date.now();
  const days = perDay([{ at: now, bin: 'trash' }, { at: now, bin: 'paper' }], now);
  assert.equal(days.length, 7);
  assert.equal(days[6].total, 2);
  assert.equal(days[6].trash, 1);
  assert.ok(days[0].day < days[6].day);
});
