import { BINS, BIN_ORDER } from './bins.js?v=2';
import { ITEMS } from './items.js?v=2';
import { search, normalize, isConfident } from './search.js?v=2';
import { pickRound, grade, misses } from './quiz.js?v=2';
import { lastSevenDays, summarize, streak, perDay, startOfDay } from './tracker.js?v=2';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const LOG_KEY = 'binwise.log.v1';
const BEST_KEY = 'binwise.best.v1';
const RECENT_KEY = 'binwise.recent.v1';
const POPULAR = ['Pizza box', 'Plastic bag', 'Coffee cup', 'Batteries', 'Juice box', 'Takeout container', 'Paper towel', 'Chip bag'];
const MYTHS = [
  { myth: 'Greasy pizza boxes can’t be recycled.', fact: 'In NYC they go in the green bin. Just take out the liner and leftover food.' },
  { myth: 'Juice boxes and milk cartons are paper.', fact: 'Cartons go in the blue bin with metal, glass and plastic, not with paper.' },
  { myth: 'Plastic bags are fine in recycling.', fact: 'Never. They wrap around sorting machines. Bring them to a store drop-off bin.' },
  { myth: 'Meat and bones can’t be composted.', fact: 'NYC’s curbside compost takes meat, bones and dairy. Put them in the brown bin.' },
  { myth: 'Any glass goes in the blue bin.', fact: 'Only bottles and jars. Drinking glasses, mirrors and Pyrex are trash.' },
  { myth: 'Old phones can go in the trash.', fact: 'It’s illegal in New York. Electronics and rechargeable batteries go to a drop-off.' },
];

// ---------- helpers ----------
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const icon = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const slug = (name) => normalize(name).replace(/ /g, '-');

function binIcon(binId, cls = '') {
  if (binId === 'special') {
    return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M32 6C21.5 6 13.5 14 13.5 24.2 13.5 37.6 32 58 32 58s18.5-20.4 18.5-33.8C50.5 14 42.5 6 32 6zm0 25.5a7.3 7.3 0 1 1 0-14.6 7.3 7.3 0 0 1 0 14.6z"/></svg>`;
  }
  const mark = {
    mgpc: '<path d="M25.5 36.5 32 28l6.5 8.5M32 28.5V45" fill="none" stroke="var(--bin)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
    paper: '<path d="M25 30h14M25 36h14M25 42h9" fill="none" stroke="var(--bin)" stroke-width="3.6" stroke-linecap="round"/>',
    compost: '<path d="M32 45c0-9 4.5-14 11-15-1 7.5-5.5 13-11 15zm0 0c0-6.5-3.5-10.5-9-11.5 1 5.5 4.5 9.5 9 11.5z" fill="var(--bin)"/>',
    trash: '<path d="M27 30l10 12m0-12L27 42" fill="none" stroke="var(--bin)" stroke-width="3.6" stroke-linecap="round"/>',
  }[binId];
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="11" y="13" width="42" height="7" rx="3.5" fill="currentColor"/>
    <rect x="25.5" y="7.5" width="13" height="6.5" rx="2.5" fill="currentColor"/>
    <path d="M14.5 22.5h35l-3.3 32.8a4.2 4.2 0 0 1-4.2 3.7H22a4.2 4.2 0 0 1-4.2-3.7z" fill="currentColor"/>
    ${mark}
  </svg>`;
}

function toast(msg) {
  const el = $('#toast');
  el.innerHTML = `${icon('check')}<span>${esc(msg)}</span>`;
  el.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (el.hidden = true), 2400);
}

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the app still works, it just won't remember */
  }
}

function ring(pct, size = 150, label = `${pct}%`) {
  const r = 58;
  const c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 140 140" width="${size}" height="${size}" role="img" aria-label="${esc(label)}">
    <circle class="track" cx="70" cy="70" r="${r}" fill="none" stroke-width="12"/>
    <circle class="val" cx="70" cy="70" r="${r}" fill="none" stroke-width="12" stroke-linecap="round" transform="rotate(-90 70 70)"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(1)}"/>
    <text x="70" y="80" text-anchor="middle">${esc(label)}</text>
  </svg>`;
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
  const [tab, param] = location.hash.slice(1).split('/');
  if (tab === 'item' && param) {
    showTab('find');
    const item = ITEMS.find((x) => slug(x.name) === decodeURIComponent(param));
    if (item) {
      $('#q').value = item.name;
      $('#clear').hidden = false;
      showAnswer(item, related(item));
    }
    return;
  }
  showTab(tab || 'find');
}

// ---------- find ----------
let selected = -1;

function renderStatic() {
  $('#popular').innerHTML = POPULAR.map((p) => `<button type="button" class="chip">${esc(p)}</button>`).join('');
  $('#popular').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    $('#q').value = b.textContent;
    runSearch(true);
  });
  $('#glance').innerHTML = BIN_ORDER.map((id) => {
    const b = BINS[id];
    return `<li data-bin="${id}"><span class="bin-badge">${binIcon(id)}</span><div><b>${esc(b.name)}</b><span>${esc(b.full)}</span></div></li>`;
  }).join('');
  $('#myths').innerHTML = MYTHS.map(
    (m) => `<article class="myth"><span class="tag no">Myth</span><h3>${esc(m.myth)}</h3><span class="tag yes">Fact</span><p>${esc(m.fact)}</p></article>`,
  ).join('');
  $('#item-count').textContent = `${Math.floor(ITEMS.length / 10) * 10}+`;
  renderRecent();
}

function related(item) {
  return search(item.name, ITEMS, 7)
    .map((r) => r.item)
    .filter((x) => x !== item)
    .slice(0, 4);
}

function runSearch(commit = false) {
  const q = $('#q').value;
  $('#clear').hidden = !q;
  selected = -1;
  const hits = search(q, ITEMS, 8);
  $('#noresult').hidden = true;
  if (!q.trim()) {
    $('#answer').innerHTML = '';
    renderResults([]);
    renderRecent();
    return;
  }
  $('#recent').innerHTML = '';
  if (!hits.length) {
    $('#answer').innerHTML = '';
    renderResults([]);
    const nr = $('#noresult');
    nr.hidden = false;
    nr.innerHTML = `<div class="empty-state">
      <h2>BinWise doesn't know “${esc(q)}” yet</h2>
      <p>Try a simpler word, like “bottle”, “box” or “bag”. Or check the <a href="https://www.nyc.gov/site/dsny/index.page" target="_blank" rel="noopener">DSNY website</a> or call 311.</p>
      <p><b>Rule of thumb:</b> bottles, cans, jars, cartons and hard plastic go blue. Clean paper and cardboard go green. Food and yard waste go brown. Almost everything else is trash.</p>
    </div>`;
    return;
  }
  if (commit || isConfident(hits)) {
    showAnswer(hits[0].item, hits.slice(1, 5).map((h) => h.item));
    if (commit) remember(hits[0].item.name);
  } else {
    $('#answer').innerHTML = '';
    renderResults(hits.map((h) => h.item), hits.length > 1 ? 'A few things match. Pick one' : 'Did you mean');
  }
}

function renderResults(items, heading = 'Related items') {
  const list = $('#results');
  const head = $('.results-head');
  if (head) head.remove();
  list.innerHTML = items
    .map(
      (it, k) => `<li role="none"><button type="button" role="option" aria-selected="false" class="result" id="opt-${k}" data-name="${esc(it.name)}" data-bin="${it.bin}">
        <span class="emoji" aria-hidden="true">${it.emoji}</span>
        <span class="name">${esc(it.name)}<small>${esc(BINS[it.bin].name)}</small></span>
        ${icon('arrow')}
      </button></li>`,
    )
    .join('');
  if (items.length) list.insertAdjacentHTML('beforebegin', `<p class="results-head">${esc(heading)}</p>`);
}

function aka(item) {
  const others = item.aka.filter((a) => normalize(a) !== normalize(item.name)).slice(0, 3);
  return others.length ? `Also called: ${esc(others.join(', '))}` : esc(BINS[item.bin].full);
}

function showAnswer(item, others) {
  const bin = BINS[item.bin];
  $('#answer').innerHTML = `
    <article class="answer" data-bin="${item.bin}" aria-label="${esc(item.name)} goes in: ${esc(bin.full)}">
      <div class="answer-side">
        <div><small>It goes in the</small><strong>${esc(bin.name)}</strong><span>${esc(bin.full)}</span></div>
        ${binIcon(item.bin, 'big-bin')}
      </div>
      <div class="answer-main">
        <div class="answer-item"><span class="emoji" aria-hidden="true">${item.emoji}</span>
          <div><h2>${esc(item.name)}</h2><p>${aka(item)}</p></div></div>
        <p class="tip">${icon('info')}<span>${esc(item.tip)}</span></p>
        <p class="rule">${icon('check')}<span>${esc(bin.short)}</span></p>
        <div class="actions">
          <button type="button" class="btn primary" id="sorted">${icon('check')}I sorted it</button>
          <button type="button" class="btn secondary" id="share">${icon('share')}Share</button>
        </div>
      </div>
    </article>`;
  renderResults(others, 'Related items');
  $('#sorted').addEventListener('click', () => logItem(item));
  $('#share').addEventListener('click', () => shareItem(item));
}

function remember(name) {
  const list = readJSON(RECENT_KEY, []).filter((n) => n !== name);
  list.unshift(name);
  writeJSON(RECENT_KEY, list.slice(0, 6));
}

function renderRecent() {
  const list = readJSON(RECENT_KEY, []).map((n) => ITEMS.find((x) => x.name === n)).filter(Boolean);
  $('#recent').innerHTML = list.length
    ? `<div class="recent"><span class="label">${icon('clock')}Recent</span>${list
        .map((it) => `<a class="chip" data-bin="${it.bin}" href="#item/${slug(it.name)}"><span class="dotc"></span>${esc(it.name)}</a>`)
        .join('')}</div>`
    : '';
}

function logItem(item) {
  const log = readJSON(LOG_KEY, []);
  log.push({ name: item.name, bin: item.bin, kg: item.kg, at: Date.now() });
  writeJSON(LOG_KEY, log.slice(-1000));
  remember(item.name);
  const s = summarize(lastSevenDays(log));
  toast(item.bin === 'trash' ? 'Logged. Every item counts.' : `Nice! ${s.rate}% kept out of landfill this week`);
  const b = $('#sorted');
  if (b) {
    b.disabled = true;
    b.classList.replace('primary', 'done');
    b.innerHTML = `${icon('check')}Logged`;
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
    /* cancelled */
  }
}

function moveSelection(delta) {
  const opts = $$('#results .result');
  if (!opts.length) return;
  selected = (selected + delta + opts.length) % opts.length;
  opts.forEach((o, k) => o.setAttribute('aria-selected', String(k === selected)));
  opts[selected].scrollIntoView({ block: 'nearest' });
  $('#q').setAttribute('aria-activedescendant', opts[selected].id);
}

function pick(name) {
  const item = ITEMS.find((x) => x.name === name);
  if (!item) return;
  $('#q').value = item.name;
  $('#clear').hidden = false;
  remember(item.name);
  showAnswer(item, related(item));
  $('#answer .answer').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function setupSearch() {
  const input = $('#q');
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => runSearch(false), 80);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveSelection(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveSelection(-1);
    } else if (e.key === 'Enter' && selected >= 0) {
      e.preventDefault();
      pick($$('#results .result')[selected].dataset.name);
    } else if (e.key === 'Escape') {
      input.value = '';
      runSearch();
    }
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
    if (b) pick(b.dataset.name);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      if (shownTab !== 'find') location.hash = 'find';
      input.focus();
    }
  });
  setupVoice();
}

// Voice search, where the browser supports it (Chrome, Edge, Safari).
function setupVoice() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return;
  const mic = $('#mic');
  mic.hidden = false;
  let rec = null;
  mic.addEventListener('click', () => {
    if (rec) {
      rec.stop();
      return;
    }
    rec = new Rec();
    rec.lang = 'en-US';
    rec.interimResults = true;
    mic.classList.add('listening');
    mic.setAttribute('aria-label', 'Stop listening');
    rec.onresult = (e) => {
      const said = [...e.results].map((r) => r[0].transcript).join(' ');
      $('#q').value = said;
      runSearch(e.results[e.results.length - 1].isFinal);
    };
    rec.onend = rec.onerror = () => {
      mic.classList.remove('listening');
      mic.setAttribute('aria-label', 'Search by voice');
      rec = null;
    };
    rec.start();
  });
}

// ---------- game ----------
let game = null;

function newGame() {
  game = { items: pickRound(ITEMS, 10), i: 0, answers: [], locked: false, streak: 0, bestStreak: 0 };
  renderGame();
}

function renderGame() {
  const root = $('#game-root');
  if (game.i >= game.items.length) return renderGameOver();
  const item = game.items[game.i];
  const score = game.answers.filter((a) => a.guess === a.item.bin).length;
  root.innerHTML = `
    <div class="card game">
      <div class="game-top">
        <span class="count">Item ${game.i + 1} of ${game.items.length}</span>
        <span class="badges">
          ${game.streak >= 2 ? `<span class="badge hot">${icon('flame')}${game.streak} in a row</span>` : ''}
          <span class="badge">${icon('trophy')}${score} correct</span>
        </span>
      </div>
      <div class="progress" aria-hidden="true"><i></i></div>
      <div class="game-item"><span class="emoji" aria-hidden="true">${item.emoji}</span><h2>${esc(item.name)}</h2></div>
      <div class="bin-grid" role="group" aria-label="Choose a bin">
        ${BIN_ORDER.map(
          (id) => `<button type="button" class="bin-btn" data-bin="${id}"><span class="bin-badge">${binIcon(id)}</span><b>${esc(BINS[id].name)}</b><small>${esc(BINS[id].full)}</small></button>`,
        ).join('')}
      </div>
      <div id="fb" aria-live="polite"></div>
    </div>`;
  requestAnimationFrame(() => (root.querySelector('.progress i').style.width = `${(game.i / game.items.length) * 100}%`));
  root.querySelector('.bin-grid').addEventListener('click', onGuess);
}

function onGuess(e) {
  const b = e.target.closest('.bin-btn');
  if (!b || game.locked) return;
  game.locked = true;
  const item = game.items[game.i];
  const guess = b.dataset.bin;
  game.answers.push({ item, guess });
  const ok = guess === item.bin;
  game.streak = ok ? game.streak + 1 : 0;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  for (const btn of $$('.bin-btn')) {
    if (btn.dataset.bin === item.bin) btn.classList.add('right');
    else if (btn === b) btn.classList.add('wrong');
    else btn.classList.add('dim');
    btn.setAttribute('aria-disabled', 'true');
  }
  const last = game.i + 1 >= game.items.length;
  $('#fb').innerHTML = `<div class="feedback ${ok ? 'good' : 'bad'}">
    <p><b>${ok ? 'Correct!' : `Not quite. It’s the ${esc(BINS[item.bin].name.toLowerCase())}.`}</b>${esc(item.tip)}</p>
    <button type="button" class="btn primary" id="next">${last ? 'See my score' : 'Next item'}${icon('arrow')}</button></div>`;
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
  const prevBest = readJSON(BEST_KEY, 0);
  const best = Math.max(prevBest, g.pct);
  writeJSON(BEST_KEY, best);
  const missed = misses(game.answers);
  $('#game-root').innerHTML = `
    <div class="card result-card">
      ${ring(g.pct, 150, `${g.right}/${g.total}`)}
      <h2>${esc(g.title)}</h2>
      <p class="sub">${g.pct > prevBest && prevBest > 0 ? 'New personal best! ' : ''}Best score: ${best}% · Longest streak this round: ${game.bestStreak}</p>
      ${
        missed.length
          ? `<ul class="miss-list">${missed
              .map(
                (m) => `<li data-bin="${m.item.bin}"><span class="emoji" aria-hidden="true">${m.item.emoji}</span><div><b>${esc(m.item.name)}</b> <span class="pill">${esc(BINS[m.item.bin].name)}</span><p>${esc(m.item.tip)}</p></div></li>`,
              )
              .join('')}</ul>`
          : '<p class="sub">A perfect round. You could teach this!</p>'
      }
      <div class="center">
        <button type="button" class="btn primary" id="again">${icon('retry')}Play again</button>
        <a class="btn secondary" href="#find">${icon('search')}Look something up</a>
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
  const root = $('#week-root');
  const best = readJSON(BEST_KEY, null);
  if (!log.length) {
    root.innerHTML = `<div class="card empty-week"><div class="big" aria-hidden="true">🌱</div><h2>Your week starts here</h2>
      <p>Look up something you're about to throw away and tap <b>I sorted it</b>. Your stats will show up here.</p>
      <a class="btn primary" href="#find">${icon('search')}Look something up</a></div>`;
    return;
  }
  const days = perDay(log);
  const max = Math.max(1, ...days.map((d) => d.total));
  const today = startOfDay(Date.now());
  const dayName = (ts) => (ts === today ? 'Today' : new Date(ts).toLocaleDateString(undefined, { weekday: 'short' }));
  const mixTotal = Math.max(1, s.count);
  const st = streak(log);
  root.innerHTML = `
    <div class="week-grid">
      <div class="card rate-card">${ring(s.rate, 170)}<p><b>kept out of the landfill</b></p><p class="note">Share of your items that went to blue, green, brown or a drop-off this week.</p></div>
      <div class="kpis">
        <div class="card kpi"><span class="ico">${icon('check')}</span><div><b>${s.count}</b><span>items sorted in 7 days</span></div></div>
        <div class="card kpi"><span class="ico blue">${icon('scale')}</span><div><b>${s.divertedKg} kg</b><span>recycled, composted or dropped off</span></div></div>
        <div class="card kpi"><span class="ico orange">${icon('flame')}</span><div><b>${st} day${st === 1 ? '' : 's'}</b><span>sorting streak</span></div></div>
        <div class="card kpi"><span class="ico purple">${icon('trophy')}</span><div><b>${best === null ? '–' : `${best}%`}</b><span>best Sort it! score</span></div></div>
      </div>
    </div>
    <div class="card panel">
      <h2>Last 7 days</h2>
      <div class="chart" role="img" aria-label="Items sorted each day for the last 7 days">
        ${days
          .map(
            (d) => `<div class="bar${d.day === today ? ' today' : ''}" title="${d.total} items, ${d.trash} trash">
              <i class="div" data-h="${(d.diverted / max) * 100}"></i><i class="tr" data-h="${(d.trash / max) * 100}"></i>
              <label>${dayName(d.day)}</label></div>`,
          )
          .join('')}
      </div>
      <div class="legend"><span><i class="lg-div"></i>Kept out of landfill</span><span><i class="lg-tr"></i>Trash</span></div>
    </div>
    <div class="card panel">
      <h2>Where it went</h2>
      <div class="mix">${BIN_ORDER.filter((id) => s.byBin[id]).map((id) => `<span data-bin="${id}" data-w="${(s.byBin[id] / mixTotal) * 100}"></span>`).join('')}</div>
      <div class="mix-legend">${BIN_ORDER.filter((id) => s.byBin[id]).map((id) => `<span data-bin="${id}">${esc(BINS[id].name)}: ${s.byBin[id]}</span>`).join('')}</div>
    </div>
    <div class="card panel">
      <h2>Recent</h2>
      <ul class="log">${log
        .slice()
        .sort((a, b) => b.at - a.at)
        .slice(0, 8)
        .map((e) => {
          const it = ITEMS.find((x) => x.name === e.name);
          return `<li data-bin="${e.bin}"><span class="emoji" aria-hidden="true">${it ? it.emoji : '•'}</span><span class="name">${esc(e.name)}</span><span class="pill">${esc(BINS[e.bin].name)}</span>
            <span class="when">${new Date(e.at).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span></li>`;
        })
        .join('')}</ul>
      <p class="note">Weights are rough averages for one typical item, so kilograms are an estimate. NYC measures its own progress the same way: the share of waste kept out of landfills.</p>
      <button type="button" class="btn ghost" id="reset">Clear my log</button>
    </div>`;
  requestAnimationFrame(() => {
    for (const el of $$('.bar i', root)) el.style.height = `${el.dataset.h}%`;
    for (const el of $$('.mix span', root)) el.style.width = `${el.dataset.w}%`;
  });
  $('#reset').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (b.dataset.armed) {
      writeJSON(LOG_KEY, []);
      renderWeek();
      toast('Log cleared');
    } else {
      b.dataset.armed = '1';
      b.textContent = 'Tap again to clear';
    }
  });
}

// ---------- guide ----------
let guideDone = false;
function renderGuide() {
  if (guideDone) return;
  guideDone = true;
  $('#guide-root').innerHTML = `<div class="guide">${BIN_ORDER.map((id) => {
    const bin = BINS[id];
    const items = ITEMS.filter((x) => x.bin === id).sort((a, b) => a.name.localeCompare(b.name));
    return `<section class="guide-bin" data-bin="${id}">
      <div class="guide-head"><span class="bin-badge">${binIcon(id)}</span><div><h2>${esc(bin.name)}</h2><p>${esc(bin.full)}</p></div><span class="count">${items.length}</span></div>
      <div class="guide-items">${items
        .map((it) => `<a class="chip" href="#item/${slug(it.name)}" data-k="${esc(normalize([it.name, ...it.aka].join(' ')))}">${it.emoji} ${esc(it.name)}</a>`)
        .join('')}</div>
    </section>`;
  }).join('')}</div>`;
  $('#guide-filter').addEventListener('input', (e) => {
    const q = normalize(e.target.value);
    for (const sec of $$('.guide-bin')) {
      let shown = 0;
      for (const chip of $$('.chip', sec)) {
        const hit = !q || chip.dataset.k.includes(q);
        chip.hidden = !hit;
        if (hit) shown += 1;
      }
      sec.hidden = shown === 0;
    }
  });
  $('#print').addEventListener('click', () => window.print());
}

// ---------- start ----------
renderStatic();
setupSearch();
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
