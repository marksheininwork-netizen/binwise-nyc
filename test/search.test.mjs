import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search, normalize, stem, editDistance } from '../js/search.js';
import { ITEMS } from '../js/items.js';
import { BINS } from '../js/bins.js';

const top = (q) => search(q, ITEMS, 5)[0]?.item;

test('normalize lowercases, strips accents and punctuation', () => {
  assert.equal(normalize("  Café's   K-Cup! "), 'cafes k cup');
});

test('stem handles common plurals', () => {
  assert.equal(stem('bottles'), 'bottle');
  assert.equal(stem('boxes'), 'box');
  assert.equal(stem('batteries'), 'battery');
  assert.equal(stem('glass'), 'glass');
});

test('editDistance counts swaps as one typo', () => {
  assert.equal(editDistance('pizza', 'pizza'), 0);
  assert.equal(editDistance('piza', 'pizza'), 1);
  assert.equal(editDistance('bxo', 'box'), 1);
});

test('exact names come first', () => {
  assert.equal(top('Pizza box').name, 'Pizza box');
  assert.equal(top('milk carton').bin, 'mgpc');
});

test('other names and plurals are found', () => {
  assert.equal(top('styrofoam').name, 'Foam cup');
  assert.equal(top('batteries').bin, 'special');
  assert.equal(top('tin foil').name, 'Aluminum foil');
  assert.equal(top('amazon box').name, 'Cardboard box');
  assert.equal(top('k-cup').name, 'Coffee pod');
});

test('typos are forgiven', () => {
  assert.equal(top('piza box').name, 'Pizza box');
  assert.equal(top('bananna peel').name, 'Banana peel');
  assert.equal(top('cardbord').name, 'Cardboard box');
});

test('nonsense returns nothing', () => {
  assert.deepEqual(search('zzqx', ITEMS), []);
  assert.deepEqual(search('   ', ITEMS), []);
});

test('the classic mix-ups give the NYC answer', () => {
  assert.equal(top('plastic bag').bin, 'special'); // never in the blue bin
  assert.equal(top('juice box').bin, 'mgpc'); // cartons are blue, not paper
  assert.equal(top('chip bag').bin, 'trash');
  assert.equal(top('paper towel').bin, 'compost');
  assert.equal(top('drinking glass').bin, 'trash'); // only bottles and jars
  assert.equal(top('meat').bin, 'compost'); // NYC takes meat and bones
});

test('every item is well formed', () => {
  const names = new Set();
  for (const it of ITEMS) {
    assert.ok(BINS[it.bin], `${it.name} has a real bin`);
    assert.ok(it.name && it.emoji && it.tip, `${it.name} has name, emoji and tip`);
    assert.ok(Array.isArray(it.aka), `${it.name} has aka list`);
    assert.ok(it.kg > 0, `${it.name} has a weight`);
    assert.ok(!names.has(it.name), `${it.name} is unique`);
    names.add(it.name);
  }
  assert.ok(ITEMS.length >= 120);
});
