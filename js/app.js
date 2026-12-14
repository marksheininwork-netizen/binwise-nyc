import { BINS, BIN_ORDER } from './bins.js';
import { ITEMS } from './items.js';
import { search, normalize, isConfident } from './search.js';
import { pickRound, grade, misses } from './quiz.js';
import { lastSevenDays, summarize, streak, perDay } from './tracker.js';

const $ = (sel, root = document) => root.querySelector(sel);
const LOG_KEY = 'binwise.log.v1';
const BEST_KEY = 'binwise.best.v1';
const POPULAR = ['Pizza box', 'Plastic bag', 'Coffee cup', 'Batteries', 'Chip bag', 'Juice box', 'Takeout container', 'Paper towel'];

// ---------- helpers ----------
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function slug(name) {
  return normalize(name).replace(/ /g, '-');
}

function binIcon(binId) {
  // A simple bin drawing; the drop-off bin gets a map pin instead.
  if (binId === 'special') {
    return `<svg class="bin-icon" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M32 4C21 4 13 12.4 13 23c0 14 19 37 19 37s19-23 19-37C51 12.4 43 4 32 4zm0 26a7 7 0 1 1 0-14 7 7 0 0 1 0 14z"/></svg>`;
  }
  const mark = {
    mgpc: '<path d="M26 34l6-8 6 8m-6-8v14" fill="none" stroke="var(--bin)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    paper: '<path d="M25 28h14M25 34h14M25 40h9" fill="none" stroke="var(--bin)" stroke-width="3.5" stroke-linecap="round"/>',
    compost: '<path d="M32 42c0-8 4-13 10-14-1 7-5 12-10 14zm0 0c0-6-3-10-8-11 1 5 4 9 8 11z" fill="var(--bin)"/>',
    trash: '<path d="M27 28l10 12m0-12L27 40" fill="none" stroke="var(--bin)" stroke-width="3.5" stroke-linecap="round"/>',
  }[binId];
  return `<svg class="bin-icon" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="12" y="12" width="40" height="7" rx="3" fill="currentColor"/>
    <rect x="26" y="7" width="12" height="6" rx="2" fill="currentColor"/>
    <path d="M15 21h34l-3.2 34a4 4 0 0 1-4 3.6H22.2a4 4 0 0 1-4-3.6z" fill="currentColor"/>
    ${mark}
  </svg>`;
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.hidden = true), 2200);
}

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or storage full: the app still works, it just won't remember */
  }
}

// ---------- tabs ----------
const TABS = ['find', 'game', 'week', 'guide'];

let shownTab = null;
function showTab(name) {
  if (!TABS.includes(name)) name = 'find';
  if (shownTab && shownTab !== name) window.scrollTo(0, 0);
  shownTab = name;
  for (const t of TABS) {
    $(`#tab-${t}`).hidden = t !== name;
    const link = $(`.tabs a[data-tab="${t}"]`);
    if (t === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (name === 'week') renderWeek();
  if (name === 'game' && !game) newGame();
  if (name === 'guide') renderGuide();
}

function route() {
  const hash = location.hash.slice(1);
  const [tab, param] = hash.split('/');
  if (tab === 'item' && param) {
    showTab('find');
    const item = ITEMS.find((x) => slug(x.name) === decodeURIComponent(param));
    if (item) {
      $('#q').value = item.name;
      $('#clear').hidden = false;
      showAnswer(item, []);
    }
    return;
  }
  showTab(tab || 'find');
}

// ---------- find ----------
let current = null;

function renderPopular() {
  $('#popular').innerHTML = POPULAR.map((p) => `<button type="button" class="chip">${esc(p)}</button>`).join('');
  $('#popular').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    $('#q').value = b.textContent;
    runSearch(true);
    $('#q').focus();
  });
}

function runSearch(commit = false) {
  const q = $('#q').value;
  $('#clear').hidden = !q;
  const hits = search(q, ITEMS, 7);
  $('#noresult').hidden = true;
  if (!q.trim()) {
    $('#answer').innerHTML = '';
    $('#results').innerHTML = '';
    current = null;
    return;
  }
  if (!hits.length) {
    $('#answer').innerHTML = '';
    $('#results').innerHTML = '';
    current = null;
    $('#noresult').hidden = false;
    $('#noresult').innerHTML = `<p><b>BinWise doesn't know “${esc(q)}” yet.</b></p>
      <p>Try a simpler word, like “bottle” or “box”. You can also check the
      <a href="https://www.nyc.gov/site/dsny/index.page" target="_blank" rel="noopener">DSNY website</a> or call 311.</p>
      <p class="rule">Quick rule: if it's not a bottle, can, jar, carton, hard plastic, clean paper, cardboard or food, it's usually trash.</p>`;
    return;
  }
  const [top, ...rest] = hits;
  const confident = commit || isConfident(hits);
  if (confident) {
    showAnswer(top.item, rest.map((r) => r.item));
  } else {
    $('#answer').innerHTML = `<p class="hint" style="margin-top:18px">${hits.length > 1 ? 'A few things match. Pick one:' : 'Did you mean…'}</p>`;
    current = null;
    renderResults(hits.map((h) => h.item));
  }
}

function renderResults(items) {
  $('#results').innerHTML = items
    .map(
      (it) => `<li><button type="button" class="result" data-name="${esc(it.name)}" data-bin="${it.bin}">
        <span class="emoji" aria-hidden="true">${it.emoji}</span>
        <span class="name">${esc(it.name)}</span>
        <span class="pill">${esc(BINS[it.bin].name)}</span>
      </button></li>`,
    )
    .join('');
}

function showAnswer(item, others) {
  current = item;
  const bin = BINS[item.bin];
  $('#answer').innerHTML = `
    <article class="answer" data-bin="${item.bin}" aria-label="${esc(item.name)} goes in: ${esc(bin.full)}">
      <div class="answer-band">
        ${binIcon(item.bin)}
        <div>
          <small>It goes in</small>
          <strong>${esc(bin.name)}</strong>
          <span class="full">${esc(bin.full)}</span>
        </div>
      </div>
      <div class="answer-body">
        <p class="answer-item"><span class="emoji" aria-hidden="true">${item.emoji}</span>${esc(item.name)}</p>
        <p class="tip">${esc(item.tip)}</p>
        <p class="rule">${esc(bin.short)}</p>
        <div class="actions">
          <button type="button" class="btn" id="sorted">✓ I sorted it</button>
          <button type="button" class="btn ghost" id="share">Share</button>
        </div>
      </div>
    </article>`;
  renderResults(others);
  $('#sorted').addEventListener('click', () => logItem(item));
  $('#share').addEventListener('click', () => shareItem(item));
}

function logItem(item) {
  const log = readJSON(LOG_KEY, []);
  log.push({ name: item.name, bin: item.bin, kg: item.kg, at: Date.now() });
  writeJSON(LOG_KEY, log.slice(-1000));
  const s = summarize(lastSevenDays(log));
  toast(item.bin === 'trash' ? 'Logged. Every item counts!' : `Nice! ${s.rate}% kept out of landfill this week`);
  const b = $('#sorted');
  if (b) {
    b.disabled = true;
    b.textContent = '✓ Logged';
  }
}

async function shareItem(item) {
  const url = `${location.origin}${location.pathname}#item/${slug(item.name)}`;
  const text = `${item.name} goes in the NYC ${BINS[item.bin].name.toLowerCase()} (${BINS[item.bin].full}). ${item.tip}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'BinWise NYC', text, url });
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast('Link copied');
  } catch {
    /* user cancelled */
  }
}

function setupSearch() {
  const input = $('#q');
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => runSearch(false), 90);
  });
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    runSearch(true);
  });
  $('#clear').addEventListener('click', () => {
    input.value = '';
    runSearch();
    input.focus();
  });
  $('#results').addEventListener('click', (e) => {
    const b = e.target.closest('.result');
    if (!b) return;
    const item = ITEMS.find((x) => x.name === b.dataset.name);
    input.value = item.name;
    const others = search(item.name, ITEMS, 7).map((r) => r.item).filter((x) => x !== item);
    showAnswer(item, others.slice(0, 4));
    $('#answer').scrollIntoView({ block: 'nearest' });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      location.hash = 'find';
      input.focus();
    }
  });
}

// ---------- game ----------
let game = null;

function newGame() {
  game = { items: pickRound(ITEMS, 10), i: 0, answers: [], locked: false };
  renderGame();
}

function renderGame() {
  const el = $('#game-root');
  if (game.i >= game.items.length) return renderGameOver();
  const item = game.items[game.i];
  const score = game.answers.filter((a) => a.guess === a.item.bin).length;
  el.innerHTML = `
    <div class="game-card">
      <div class="game-meta"><span>Item ${game.i + 1} of ${game.items.length}</span><span>Score: ${score}</span></div>
      <div class="progress" aria-hidden="true"><i style="width:${(game.i / game.items.length) * 100}%"></i></div>
      <div class="game-item" aria-hidden="true">${item.emoji}</div>
      <p class="game-name">${esc(item.name)}</p>
      <div class="bin-grid" role="group" aria-label="Choose a bin">
        ${BIN_ORDER.map(
          (id) => `<button type="button" class="bin-btn" data-bin="${id}">${binIcon(id)}${esc(BINS[id].name)}<small>${esc(BINS[id].full)}</small></button>`,
        ).join('')}
      </div>
      <div class="feedback" aria-live="polite"></div>
    </div>`;
  el.querySelector('.bin-grid').addEventListener('click', onGuess);
}

function onGuess(e) {
  const b = e.target.closest('.bin-btn');
  if (!b || game.locked) return;
  game.locked = true;
  const item = game.items[game.i];
  const guess = b.dataset.bin;
  game.answers.push({ item, guess });
  const ok = guess === item.bin;
  for (const btn of document.querySelectorAll('.bin-btn')) {
    if (btn.dataset.bin === item.bin) btn.classList.add('right');
    else btn.classList.add('dim');
    btn.setAttribute('aria-disabled', 'true');
  }
  const fb = $('.feedback');
  fb.className = `feedback ${ok ? 'good' : 'bad'}`;
  fb.innerHTML = `<p><b>${ok ? 'Correct!' : `Not quite. It's the ${esc(BINS[item.bin].name.toLowerCase())}.`}</b> ${esc(item.tip)}</p>
    <button type="button" class="btn" id="next">${game.i + 1 < game.items.length ? 'Next item →' : 'See my score'}</button>`;
  const next = $('#next');
  next.focus();
  next.addEventListener('click', () => {
    game.i += 1;
    game.locked = false;
    renderGame();
  });
}

function renderGameOver() {
  const g = grade(game.answers);
  const best = Math.max(readJSON(BEST_KEY, 0), g.pct);
  writeJSON(BEST_KEY, best);
  const missed = misses(game.answers);
  $('#game-root').innerHTML = `
    <div class="game-card">
      <p class="hint">${esc(g.title)}</p>
      <p class="score-big">${g.right} / ${g.total}</p>
      <p>Your best: <b>${best}%</b></p>
      ${
        missed.length
          ? `<h2>Worth remembering</h2><ul class="miss-list">${missed
              .map(
                (m) =>
                  `<li data-bin="${m.item.bin}"><b>${m.item.emoji} ${esc(m.item.name)}</b> → <span class="pill">${esc(BINS[m.item.bin].name)}</span><br><span class="rule">${esc(m.item.tip)}</span></li>`,
              )
              .join('')}</ul>`
          : '<p>Perfect round. You could teach this!</p>'
      }
      <div class="actions" style="justify-content:center">
        <button type="button" class="btn" id="again">Play again</button>
        <a class="btn ghost" href="#find" style="text-decoration:none">Look something up</a>
      </div>
    </div>`;
  $('#again').addEventListener('click', newGame);
  $('#again').focus();
}

// ---------- week ----------
function renderWeek() {
  const log = readJSON(LOG_KEY, []);
  const week = lastSevenDays(log);
  const s = summarize(week);
  const days = perDay(log);
  const max = Math.max(1, ...days.map((d) => d.total));
  const dayName = (ts) => new Date(ts).toLocaleDateString(undefined, { weekday: 'short' });
  const best = readJSON(BEST_KEY, null);
  $('#week-root').innerHTML = `
    <div class="stats">
      <div class="stat"><b>${s.count}</b><span>items sorted in 7 days</span></div>
      <div class="stat"><b>${s.rate}%</b><span>kept out of the landfill</span></div>
      <div class="stat"><b>${s.divertedKg} kg</b><span>recycled, composted or dropped off (estimate)</span></div>
      <div class="stat"><b>${streak(log)}🔥</b><span>day streak</span></div>
      ${best !== null ? `<div class="stat"><b>${best}%</b><span>best Sort it! score</span></div>` : ''}
    </div>
    <h2>Last 7 days</h2>
    <div class="chart" role="img" aria-label="Items sorted each day for the last 7 days">
      ${days
        .map(
          (d) => `<div class="bar" title="${d.total} items">
            <i class="div" style="height:${(d.diverted / max) * 100}%"></i>
            <i class="tr" style="height:${(d.trash / max) * 100}%"></i>
            <label>${dayName(d.day)}</label></div>`,
        )
        .join('')}
    </div>
    <div class="legend"><span><i style="background:var(--brand-2)"></i>Kept out of landfill</span><span><i style="background:var(--trash)"></i>Trash</span></div>
    <h2>Recent</h2>
    ${
      log.length
        ? `<ul class="log">${log
            .slice()
            .sort((a, b) => b.at - a.at)
            .slice(0, 8)
            .map(
              (e) => `<li data-bin="${e.bin}"><span>${esc(e.name)}</span><span class="pill">${esc(BINS[e.bin].name)}</span>
              <span class="when">${new Date(e.at).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span></li>`,
            )
            .join('')}</ul>
          <p><button type="button" class="btn ghost" id="reset">Clear my log</button></p>`
        : `<div class="empty">Nothing logged yet. Look up an item on the <a href="#find">Find</a> tab and tap <b>✓ I sorted it</b>.</div>`
    }
    <p class="rule">Weights are rough averages for one typical item, so the kilograms are an estimate. NYC measures its own progress the same way: the share of waste kept out of landfills.</p>`;
  const reset = $('#reset');
  if (reset) {
    reset.addEventListener('click', () => {
      if (reset.dataset.armed) {
        writeJSON(LOG_KEY, []);
        renderWeek();
        toast('Log cleared');
      } else {
        reset.dataset.armed = '1';
        reset.textContent = 'Tap again to clear';
      }
    });
  }
}

// ---------- guide ----------
let guideDone = false;
function renderGuide() {
  if (guideDone) return;
  guideDone = true;
  $('#guide-root').innerHTML = BIN_ORDER.map((id) => {
    const bin = BINS[id];
    const items = ITEMS.filter((x) => x.bin === id).sort((a, b) => a.name.localeCompare(b.name));
    return `<section class="guide-bin" data-bin="${id}">
      <div class="guide-head">${binIcon(id)}<div><h2>${esc(bin.name)}: ${esc(bin.full)}</h2><p>${esc(bin.short)}</p></div></div>
      <div class="guide-items">${items
        .map((it) => `<a class="chip" href="#item/${slug(it.name)}" style="text-decoration:none">${it.emoji} ${esc(it.name)}</a>`)
        .join('')}</div>
    </section>`;
  }).join('');
}

// ---------- start ----------
renderPopular();
setupSearch();
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
