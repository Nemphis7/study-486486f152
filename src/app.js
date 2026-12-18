/* CFA Level I study program: app logic. All progress is stored in this browser (localStorage). */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TOP = window.TOPICS, PLAN = window.PLAN, LIB = window.LIBRARY || [], FLASH = window.FLASH || [], GENS = window.GENS || [], BANK = window.QBANK || [];
const ORDER = ['ETH', 'QM', 'EC', 'FSA', 'CF', 'EQ', 'FI', 'DER', 'ALT', 'PM'];
const KEY = 'cfa1-study-program-v1';
/* iPad app: the Library is imported once from a pack file and stored on the device (see src/libstore.js) */
const pdfPtr = (t, m) => window.PWA_BUILD ? `<span class="pdfptr">Add your Library (Progress tab) to open the full module here</span>` : '';
const BOX_DAYS = [0, 1, 2, 4, 8, 16, 32];

/* ---------- state ---------- */
let S = load();
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
  return Object.assign({ start: '2026-12-18', done: {}, los: {}, q: {}, g: {}, cards: {}, hist: [], err: [], mocks: {} }, s);
}
const PARTS = { main: ['start', 'done', 'los', 'mocks', 'mig1', 'mig2'], q: ['q', 'g'], cards: ['cards'], hist: ['hist'], err: ['err'] };
const SNAP = {}, DIRTY = new Set();
const partJSON = k => JSON.stringify(PARTS[k].reduce((o, f) => (o[f] = S[f], o), {}));
function initSnap() { S.at = S.at || {}; Object.keys(PARTS).forEach(k => { SNAP[k] = partJSON(k); S.at[k] = S.at[k] || 0; }); }
function save() {
  S.at = S.at || {};
  Object.keys(PARTS).forEach(k => { const j = partJSON(k); if (j !== SNAP[k]) { SNAP[k] = j; S.at[k] = Date.now(); DIRTY.add(k); } });
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { if (!SYNC.db) alertBox('Could not save progress in this browser.'); }
  if (SYNC.db) { clearTimeout(SYNC.t); SYNC.t = setTimeout(pushSync, 1500); }
}
/* cloud sync (only in the online version): one private document per part, newest wins */
const SYNC = { db: null, base: null, t: null, state: 'local' };
initSnap();
if (!S.mig1) { if (S.start < '2026-12-12') S.start = '2026-12-12'; S.mig1 = true; }
/* he finished Day 1 on Fri 18 Dec 2026: Day 1 moves to 18 Dec, Day 2 is Sat 19 Dec, the plan ends Thu 21 Jan 2027 */
if (!S.mig2) { if (S.start === '2026-12-12') S.start = '2026-12-18'; S.mig2 = true; }
try { save(); } catch (e) { /* storage blocked */ }
function syncBadge(txt) { const el = $('#sync'); if (el) el.textContent = txt; }
async function pullSync(first) {
  if (!SYNC.db) return;
  let changed = false;
  for (const k of Object.keys(PARTS)) {
    try {
      const snap = await SYNC.db.doc(SYNC.base + k).get();
      const cached = snap.metadata && snap.metadata.fromCache;
      if (snap.exists) {
        const d = snap.data();
        if ((d.at || 0) > (S.at[k] || 0)) { Object.assign(S, JSON.parse(d.v)); S.at[k] = d.at; SNAP[k] = partJSON(k); changed = true; }
        else if ((S.at[k] || 0) > (d.at || 0)) DIRTY.add(k);
      } else if (!cached && (S.at[k] || 0) > 0) DIRTY.add(k);
    } catch (e) { syncBadge('Sync paused (offline?)'); return; }
  }
  if (changed) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } if (!QZ) rerender(); }
  if (DIRTY.size) await pushSync(); else syncBadge('Progress synced ✓');
}
async function pushSync() {
  if (!SYNC.db || !DIRTY.size) return;
  const ks = [...DIRTY]; DIRTY.clear();
  try { for (const k of ks) await SYNC.db.doc(SYNC.base + k).set({ v: SNAP[k], at: S.at[k] }); syncBadge('Progress synced ✓'); }
  catch (e) { ks.forEach(k => DIRTY.add(k)); syncBadge('Not synced yet (offline?)'); }
}
function rerender() { const v = document.querySelector('nav button.on'); if (v && v.dataset.v) show(v.dataset.v); }
/* home-server sync: when opened through serve_ipad.py, progress lives in a file on the PC */
function homeDB() {
  return { doc: p => ({
    get: async () => { const r = await fetch('/api/progress/' + p, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); const j = await r.json(); return { exists: j.exists, data: () => j.data, metadata: {} }; },
    set: async d => { const r = await fetch('/api/progress/' + p, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); if (!r.ok) throw new Error(r.status); }
  }) };
}
async function startSync() {
  if (window.PWA_BUILD) return;
  if (/^https?:$/.test(location.protocol) && !(window.claude && window.claude.use)) {
    try {
      const r = await fetch('/api/ping', { cache: 'no-store' });
      if (r.ok) {
        SYNC.db = homeDB(); SYNC.base = ''; SYNC.home = true;
        syncBadge('Syncing with PC…'); await pullSync(true);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !QZ) pullSync(); });
        setInterval(() => { if (document.visibilityState === 'visible' && !QZ) pullSync(); }, 60000);
      }
    } catch (e) { }
    return;
  }
  if (!window.claude || !window.claude.use) return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) { syncBadge('Saved on this device only'); return; }
    const id = await user.id(); if (!id) { syncBadge('Saved on this device only'); return; }
    SYNC.db = db; SYNC.base = 'data/users/' + id + '/';
    syncBadge('Syncing…'); await pullSync(true);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !QZ) pullSync(); });
  } catch (e) { syncBadge('Saved on this device only'); }
}
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function today() { return iso(new Date()); }
function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
function nextMonday() { const d = new Date(); const k = (8 - d.getDay()) % 7; d.setDate(d.getDate() + (k === 0 ? 0 : k)); return iso(d); }
function dayDate(n) { return addDays(S.start, n - 1); }
function currentDay() { return Math.min(35, Math.max(1, diffDays(S.start, today()) + 1)); }
function fmtDate(s) { return parse(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); }
function alertBox(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 3500); }

/* ---------- helpers ---------- */
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function seeded(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const modTitle = (t, m) => { const x = LIB.find(z => z.t === t && z.m === m); return x ? x.title : 'Module ' + m; };
const studiedBefore = day => { const set = new Set(); PLAN.filter(p => p.d < day).forEach(p => p.mods.forEach(([t, ms]) => ms.forEach(m => set.add(t + ':' + m)))); return set; };
const isDue = st => !st || !st.due || st.due <= today();

function makeItem(src, x) {
  // x: bank {id,t,m,q,a,w,e} or generated {q,o,e} with gen meta
  if (src === 'bank') {
    const opts = shuffle([{ s: x.a, ok: 1 }, { s: x.w[0], ok: 0 }, { s: x.w[1], ok: 0 }]);
    return { src, id: x.id, t: x.t, m: x.m, q: x.q, o: opts.map(o => o.s), c: opts.findIndex(o => o.ok), e: x.e };
  }
  let r; try { r = x.f(); } catch (err) { return null; }
  const opts = shuffle(r.o.map((s, i) => ({ s, ok: i === 0 })));
  return { src: 'gen', id: x.id, t: x.t, m: x.m, q: r.q, o: opts.map(o => o.s), c: opts.findIndex(o => o.ok), e: r.e, name: x.name };
}
function bankFor(t, ms) { return BANK.filter(b => b.t === t && (!ms || ms.includes(b.m))); }
function gensFor(t, ms) { return GENS.filter(g => g.t === t && (!ms || ms.includes(g.m))); }

/* ---------- question set builders ---------- */
function setToday(day) {
  const p = PLAN[day - 1]; let items = [];
  p.mods.forEach(([t, ms]) => {
    bankFor(t, ms).forEach(b => items.push(makeItem('bank', b)));
    gensFor(t, ms).forEach(g => { for (let i = 0; i < 4; i++) items.push(makeItem('gen', g)); });
  });
  return shuffle(items.filter(Boolean));
}
function setReview(day, n = 20) {
  const st = studiedBefore(day); if (!st.size) return [];
  const bank = BANK.filter(b => st.has(b.t + ':' + b.m));
  const scored = bank.map(b => { const s = S.q[b.id]; const pr = (isDue(s) ? 0 : 10) + (s ? s.box : 0.5) + Math.random() * 1.5; return { b, pr }; }).sort((a, b) => a.pr - b.pr);
  const nb = Math.min(scored.length, Math.round(n * 0.7));
  const items = scored.slice(0, nb).map(x => makeItem('bank', x.b));
  const gens = GENS.filter(g => st.has(g.t + ':' + g.m));
  const gw = gens.map(g => { const s = S.g[g.id]; const acc = s && s.n ? s.c / s.n : 0.5; return { g, pr: acc + Math.random() * 0.6 }; }).sort((a, b) => a.pr - b.pr);
  for (let i = 0; items.length < n && gw.length; i++) items.push(makeItem('gen', gw[i % gw.length].g));
  return shuffle(items.filter(Boolean));
}
function setTopics(topics, n, kind = 'both', seed) {
  const rnd = seed ? seeded(seed) : Math.random;
  const w = topics.map(t => (TOP[t].w[0] + TOP[t].w[1]) / 2), tot = w.reduce((a, b) => a + b, 0);
  let counts = topics.map((t, i) => Math.round(n * w[i] / tot));
  let diff = n - counts.reduce((a, b) => a + b, 0); for (let i = 0; diff !== 0; i = (i + 1) % counts.length) { counts[i] += Math.sign(diff); diff -= Math.sign(diff); }
  const items = [];
  topics.forEach((t, i) => {
    const k = counts[i]; if (k <= 0) return;
    const bank = bankFor(t), gens = gensFor(t);
    let nb = kind === 'calc' ? 0 : kind === 'concept' ? k : Math.round(k * (gens.length ? 0.55 : 1));
    nb = Math.min(nb, bank.length); const ng = k - nb;
    const bsorted = bank.map(b => ({ b, r: ((S.q[b.id] && S.q[b.id].n) || 0) + rnd() * 1.5 })).sort((a, b) => a.r - b.r);
    bsorted.slice(0, nb).forEach(x => items.push(makeItem('bank', x.b)));
    if (gens.length) for (let j = 0; j < ng; j++) items.push(makeItem('gen', gens[Math.floor(rnd() * gens.length)]));
    else bank.slice(nb, nb + ng).forEach(b => items.push(makeItem('bank', b)));
  });
  return shuffle(items.filter(Boolean));
}
function setWeak(n = 40) {
  const weakBank = BANK.filter(b => { const s = S.q[b.id]; return s && s.n && (s.box <= 1 || s.c / s.n < 0.7); });
  const weakGen = GENS.filter(g => { const s = S.g[g.id]; return s && s.n >= 2 && s.c / s.n < 0.75; });
  let items = shuffle(weakBank).slice(0, Math.round(n * 0.6)).map(b => makeItem('bank', b));
  const gl = weakGen.length ? weakGen : [];
  for (let i = 0; items.length < n && gl.length; i++) items.push(makeItem('gen', gl[i % gl.length]));
  return shuffle(items.filter(Boolean));
}
const MOCK = { s1: { ETH: 20, QM: 22, EC: 13, FSA: 22, CF: 13 }, s2: { EQ: 22, FI: 22, DER: 13, ALT: 13, PM: 20 } };
function setMockSession(k, sess) {
  const rnd = seeded(1000 * k + sess * 7 + 13), items = [];
  Object.entries(MOCK['s' + sess]).forEach(([t, cnt]) => {
    const bank = bankFor(t), gens = gensFor(t);
    // each mock takes a different half of the bank first
    const pref = bank.filter((b, i) => (i + k) % 2 === 0), rest = bank.filter((b, i) => (i + k) % 2 === 1);
    const order = pref.map(b => ({ b, r: rnd() })).sort((a, b) => a.r - b.r).concat(rest.map(b => ({ b, r: rnd() })).sort((a, b) => a.r - b.r)).map(x => x.b);
    const nb = Math.min(order.length, Math.round(cnt * (gens.length ? 0.55 : 1)));
    order.slice(0, nb).forEach(b => items.push(makeItem('bank', b)));
    for (let j = nb; j < cnt; j++) items.push(gens.length ? makeItem('gen', gens[Math.floor(rnd() * gens.length)]) : makeItem('bank', order[j % order.length]));
  });
  const r = items.filter(Boolean).map(x => ({ x, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.x);
  return r;
}

/* ---------- recording ---------- */
function record(it, ok) {
  const st = it.src === 'bank' ? (S.q[it.id] = S.q[it.id] || { n: 0, c: 0, box: 0 }) : (S.g[it.id] = S.g[it.id] || { n: 0, c: 0 });
  st.n++; if (ok) st.c++;
  if (it.src === 'bank') { st.box = ok ? Math.min(6, (st.box || 0) + 1) : 1; st.due = addDays(today(), BOX_DAYS[st.box]); }
  st.last = today();
  if (!ok) { S.err.unshift({ d: today(), t: it.t, m: it.m, q: it.q, a: it.o[it.c], your: it.o[it.pick], e: it.e, src: it.src }); if (S.err.length > 400) S.err.length = 400; }
}

/* ---------- quiz engine ---------- */
let QZ = null, timerH = null;
function startQuiz(opt) {
  // opt: {title, items, feedback, minutes, sections:[{title, items, minutes}], kind, onDone}
  const sections = opt.sections || [{ title: opt.title, items: opt.items, minutes: opt.minutes }];
  if (!sections[0].items.length) { alertBox('No questions available for this selection yet.'); return; }
  QZ = { opt, sections, si: 0, i: 0, feedback: !!opt.feedback, answers: [], started: Date.now() };
  beginSection();
}
function beginSection() {
  const sec = QZ.sections[QZ.si];
  QZ.items = sec.items; QZ.i = 0; QZ.items.forEach(x => { x.pick = undefined; x.flag = false; });
  QZ.deadline = sec.minutes ? Date.now() + sec.minutes * 60000 : null;
  clearInterval(timerH); if (QZ.deadline) timerH = setInterval(tick, 1000);
  show('quiz'); renderQ();
}
function tick() {
  if (!QZ || !QZ.deadline) return;
  const left = Math.max(0, QZ.deadline - Date.now());
  const el = $('#qtimer'); if (el) { const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60; el.textContent = m + ':' + String(s).padStart(2, '0'); el.classList.toggle('low', left < 300000); }
  if (left <= 0) { clearInterval(timerH); finishSection(true); }
}
function renderQ() {
  const it = QZ.items[QZ.i], sec = QZ.sections[QZ.si], n = QZ.items.length;
  const answered = QZ.items.filter(x => x.pick !== undefined).length;
  const revealed = QZ.feedback && it.pick !== undefined;
  let h = `<div class="qhead"><div><b>${esc(sec.title || QZ.opt.title)}</b><span class="muted"> · Question ${QZ.i + 1} of ${n} · answered ${answered}</span></div>
    <div>${QZ.deadline ? '<span id="qtimer" class="timer">--:--</span>' : ''} <button class="ghost" id="qquit">Exit</button></div></div>
    <div class="bar"><i style="width:${100 * answered / n}%"></i></div>
    <div class="qcard"><div class="tag t-${it.t}">${esc(TOP[it.t].name)} · M${it.m}${it.src === 'gen' ? ' · calculation' : ''}</div>
    <p class="qtext">${esc(it.q)}</p><div class="opts">`;
  it.o.forEach((o, k) => {
    let cls = 'opt';
    if (revealed) { if (k === it.c) cls += ' right'; else if (k === it.pick) cls += ' wrong'; }
    else if (k === it.pick) cls += ' picked';
    h += `<button class="${cls}" data-k="${k}"><span class="L">${'ABC'[k]}</span>${esc(o)}</button>`;
  });
  h += `</div>`;
  if (revealed) h += `<div class="expl ${it.pick === it.c ? 'ok' : 'no'}"><b>${it.pick === it.c ? 'Correct.' : 'Not quite. Answer: ' + 'ABC'[it.c] + '.'}</b> ${esc(it.e)}</div>`;
  h += `</div><div class="qnav">`;
  if (!QZ.feedback) h += `<button class="ghost" id="qprev" ${QZ.i ? '' : 'disabled'}>← Previous</button><label class="flag"><input type="checkbox" id="qflag" ${it.flag ? 'checked' : ''}> Flag</label>`;
  h += `<span class="spacer"></span>`;
  if (QZ.i < n - 1) h += `<button id="qnext" ${QZ.feedback && !revealed ? 'disabled' : ''}>Next →</button>`;
  h += `<button class="${QZ.i === n - 1 ? '' : 'ghost'}" id="qfinish">${QZ.feedback ? 'Finish' : 'Submit section'}</button></div>`;
  if (!QZ.feedback) { h += '<div class="grid-nav">' + QZ.items.map((x, k) => `<button data-j="${k}" class="${k === QZ.i ? 'cur ' : ''}${x.pick !== undefined ? 'ans ' : ''}${x.flag ? 'flg' : ''}">${k + 1}</button>`).join('') + '</div>'; }
  $('#v-quiz').innerHTML = h; tick();
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(+b.dataset.k));
  document.querySelectorAll('.grid-nav button').forEach(b => b.onclick = () => { QZ.i = +b.dataset.j; renderQ(); });
  $('#qquit').onclick = () => ask('Exit this session? Answers so far are saved for practice sessions, not for timed tests.', () => { if (QZ.feedback) finishSection(false, true); else { clearInterval(timerH); QZ = null; show('today'); } });
  const nx = $('#qnext'); if (nx) nx.onclick = () => { QZ.i++; renderQ(); };
  const pv = $('#qprev'); if (pv) pv.onclick = () => { QZ.i--; renderQ(); };
  const fl = $('#qflag'); if (fl) fl.onchange = () => { it.flag = fl.checked; renderQ(); };
  $('#qfinish').onclick = () => { const un = QZ.items.filter(x => x.pick === undefined).length; if (!QZ.feedback && un) return ask(un + ' questions unanswered. Submit anyway?', () => finishSection()); finishSection(); };
}
function ask(msg, yes) {
  const d = $('#dlg'); d.innerHTML = `<div class="dlgbox"><p>${esc(msg)}</p><div class="row center"><button class="ghost" id="dno">Cancel</button><button id="dyes">OK</button></div></div>`; d.classList.add('on');
  $('#dno').onclick = () => d.classList.remove('on'); $('#dyes').onclick = () => { d.classList.remove('on'); yes(); };
}
function choose(k) {
  const it = QZ.items[QZ.i];
  if (QZ.feedback) { if (it.pick !== undefined) return; it.pick = k; record(it, k === it.c); save(); }
  else it.pick = k;
  renderQ();
}
function finishSection(timeUp, quit) {
  clearInterval(timerH);
  const sec = QZ.sections[QZ.si];
  // timed sections: score unanswered as wrong, but keep them out of the stats and error log
  if (!QZ.feedback) QZ.items.forEach(it => { if (it.pick !== undefined) record(it, it.pick === it.c); else it.pick = -1; });
  QZ.answers.push({ title: sec.title, items: QZ.items });
  save();
  if (timeUp) alertBox('Time is up for this section.');
  if (!quit && QZ.si < QZ.sections.length - 1) {
    QZ.si++;
    $('#v-quiz').innerHTML = `<div class="qcard center"><h2>Break</h2><p>${esc(sec.title)} submitted. Take your break (the real exam has an optional break of about 30 minutes).</p><button id="nextsec">Start ${esc(QZ.sections[QZ.si].title)}</button></div>`;
    $('#nextsec').onclick = beginSection; return;
  }
  results();
}
function results() {
  const all = QZ.answers.flatMap(a => a.items).filter(it => it.pick !== undefined);
  const c = all.filter(it => it.pick === it.c).length, n = all.length;
  const byT = {}; all.forEach(it => { byT[it.t] = byT[it.t] || { n: 0, c: 0 }; byT[it.t].n++; if (it.pick === it.c) byT[it.t].c++; });
  S.hist.unshift({ d: today(), title: QZ.opt.title, kind: QZ.opt.kind || 'practice', n, c, byT, min: Math.round((Date.now() - QZ.started) / 60000) });
  if (S.hist.length > 300) S.hist.length = 300;
  if (QZ.opt.kind === 'mock') S.mocks[QZ.opt.mock] = { d: today(), n, c, byT };
  if (QZ.opt.doneKey) S.done[QZ.opt.doneKey] = true;
  save();
  const pct = n ? Math.round(100 * c / n) : 0;
  let h = `<div class="qcard"><h2>${esc(QZ.opt.title)}: ${c} / ${n} (${pct}%)</h2>
    <p class="muted">${pct >= 70 ? 'Good: at or above the 70% level that usually signals readiness.' : 'Below 70%: re-read the explanations below and the matching curriculum sections, then redo these topics in a few days (spacing).'}</p>
    <table class="tbl"><tr><th>Topic</th><th>Score</th><th></th></tr>` +
    ORDER.filter(t => byT[t]).map(t => { const r = byT[t], p = Math.round(100 * r.c / r.n); return `<tr><td>${esc(TOP[t].name)}</td><td>${r.c}/${r.n} (${p}%)</td><td><div class="mini"><i class="${p >= 70 ? 'g' : p >= 50 ? 'y' : 'r'}" style="width:${p}%"></i></div></td></tr>`; }).join('') +
    `</table><div class="row"><button id="rback">Back to today</button><button class="ghost" id="rerr">Review mistakes below ↓</button></div></div>`;
  h += '<h3>Answer review</h3>' + QZ.answers.flatMap(a => a.items).map((it, k) => `<div class="rev ${it.pick === it.c ? 'ok' : 'no'}"><div class="tag t-${it.t}">${esc(TOP[it.t].name)} · M${it.m}</div><p><b>${k + 1}.</b> ${esc(it.q)}</p>
     <p>Your answer: <b>${it.pick >= 0 && it.pick !== undefined ? esc(it.o[it.pick]) : '—'}</b> · Correct: <b>${esc(it.o[it.c])}</b></p><p class="muted">${esc(it.e)}</p></div>`).join('');
  $('#v-quiz').innerHTML = h;
  $('#rback').onclick = () => show('today');
  $('#rerr').onclick = () => document.querySelector('.rev.no') && document.querySelector('.rev.no').scrollIntoView({ behavior: 'smooth' });
  QZ = null;
}
document.addEventListener('keydown', e => {
  if (!QZ || $('#v-quiz').classList.contains('hide')) return;
  const k = { '1': 0, '2': 1, '3': 2, a: 0, b: 1, c: 2 }[e.key.toLowerCase()];
  if (k !== undefined && QZ.items[QZ.i]) { choose(k); e.preventDefault(); }
  if (e.key === 'Enter' || e.key === 'ArrowRight') { const nx = $('#qnext'); if (nx && !nx.disabled) nx.click(); }
  if (e.key === 'ArrowLeft') { const pv = $('#qprev'); if (pv && !pv.disabled) pv.click(); }
});

/* ---------- views ---------- */
let curDay = null;
function show(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.add('hide'));
  $('#v-' + v).classList.remove('hide');
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (v !== 'quiz') { clearInterval(timerH); }
  ({ lecture: renderLecture, overview: renderOverview, today: renderToday, plan: renderPlan, practice: renderPractice, cards: renderCards, mocks: renderMocks, progress: renderProgress, method: () => { }, quiz: () => { } })[v]();
  window.scrollTo(0, 0);
}
function dueCards(topics) { return FLASH.filter(c => (!topics || topics.includes(c.t)) && S.cards[c.t + '|' + c.term] && isDue(S.cards[c.t + '|' + c.term])); }
function buildTasks(d) {
  const p = PLAN[d - 1];
  const tasks = [];
  const nDue = dueCards().length;
  /* first step of every study day: talk the concepts through with Claude before reading (asked 2026-12-18) */
  if (p.kind !== 'mock') tasks.push({ k: 'talk', txt: `<b>Discuss today's concepts with Claude first (≈ 20–30 min).</b> Before you read anything, open the CFA project in the Claude app and let Claude quiz you on today's topics, one question at a time, with visuals. Explain each idea in your own words; Claude corrects you and fills the gaps. Then read the lecture to confirm and go deeper on your own.`, btn: ['Copy the prompt for Claude', 'talk'] });
  if (d > 1 && p.kind !== 'mock') tasks.push({ k: 'rev', txt: `<b>Spaced review (30 min).</b> Due flashcards (${nDue} due) + a 20-question mixed review of earlier topics. Retrieval + spacing + interleaving.`, btn: ['Start review quiz', 'review'], btn2: nDue ? ['Due flashcards', 'cardsdue'] : null });
  const LZ = lectureFor(d);
  if (LZ.main.length || LZ.recap.length || LZ.formulas || LZ.mix.length) tasks.push({ k: 'lec', txt: `<b>Today's lecture (≈ ${LZ.mins} min).</b> ${esc(lectureSummary(LZ))}. Read it in the app, then close it and recall the key points. Tick each section when done.`, btn: ['Open today\'s lecture', 'lecture'] });
  const RP = repeatFor(d);
  if (RP.length) tasks.push({ k: 'rep', txt: `<b>Repeat earlier lectures (10–15 min).</b> Skim and recall: ${RP.map(([t, m, dd]) => `${t} M${m} (Day ${dd})`).join(', ')}. Spaced repetition: 1, 3 and 7 days later.`, btn: ['Open repeat lectures', 'repeat'] });
  if (p.kind === 'learn') {
    const nToday = setTodayCount(d);
    tasks.push({ k: 'pre', txt: `<b>Pretest (10 min).</b> Before reading, try 8 of today's questions cold. Getting them wrong is fine: it primes what to look for.`, btn: ['Pretest', 'pretest'] });
    p.mods.forEach(([t, ms]) => ms.forEach(m => {
      const L = LIB.find(x => x.t === t && x.m === m);
      const mins = L ? Math.round(L.words / 220 / 5) * 5 : null;
      const los = L ? L.los : [];
      tasks.push({ k: `${t}-${m}`, txt: `<b>Deepen in the Library: ${esc(TOP[t].name)} · Module ${m}: ${esc(modTitle(t, m))}</b>${mins ? ` <span class="muted">(full text ≈ ${mins} min at reading pace; skim what you already know)</span>` : ''}
        <div class="small">After the lecture: read the LOS → read actively the parts that were new or unclear (close the page after each section and explain it to yourself in 2–3 sentences; ask "why is this true?") → do the curriculum examples yourself before looking at the solution.</div>` +
        (L && L.href ? ` <a href="${encodeURI(L.href)}" target="_blank">Open module</a>` : (window.PWA_BUILD ? ' ' + pdfPtr(t, m) : window.WEB_BUILD ? ' <span class="muted">(Library link only in the offline version on your PC)</span>' : ' <span class="muted">(run build_data.py to link the library)</span>')) +
        (los.length ? `<details><summary>${los.length} learning outcome statements: tick each one you can explain without notes</summary>` + los.map((l, i) => { const key = `${t}-${m}-${i}`; return `<label class="los"><input type="checkbox" data-los="${key}" ${S.los[key] ? 'checked' : ''}> ${esc(l)}</label>`; }).join('') + '</details>' : '') });
    }));
    tasks.push({ k: 'prac', txt: `<b>Practice set (60–90 min): ${nToday} questions</b> on today's modules (concept questions + randomised calculation drills, with explanations). Aim for ≥ 70%; if below, run it again later (calculations get new numbers each time).`, btn: ['Start practice', 'today'] });
    tasks.push(window.WEB_BUILD && !FLASH.length ? { k: 'cardsT', txt: `<b>Flashcards (15 min)</b> for today's topic${p.mods.length > 1 ? 's' : ''} in your StudySmarter set.` } : { k: 'cardsT', txt: `<b>Flashcards (15 min)</b> for today's topic${p.mods.length > 1 ? 's' : ''}: first pass through new glossary terms.`, btn: ['Flashcards', 'cardstoday'] });
  }
  if (p.test) tasks.push({ k: 'test', txt: `<b>Timed test: ${p.test.n} questions in ${p.test.min} minutes</b> (${p.test.topics.map(t => TOP[t].name).join(', ')}). No notes. Results feed your weak-spot list.`, btn: ['Start timed test', 'test'] });
  if (p.mock) tasks.push({ k: 'mock', txt: `<b>Mock exam ${p.mock}</b>: Session 1 (90 Q, 135 min) → break → Session 2 (90 Q, 135 min).${S.mocks[p.mock] ? ` Last result: ${S.mocks[p.mock].c}/${S.mocks[p.mock].n}.` : ''}`, btn: ['Start mock ' + p.mock, 'mock'] });
  if (p.kind === 'review' && !p.test) tasks.push({ k: 'weak', txt: `<b>Weak-spot drills.</b> Questions you missed and calculation types below 75%.`, btn: ['My weak spots', 'weak'], btn2: ['100-question calc marathon', 'marathon'] });
  if (p.kind === 'review' && p.mods.length) p.mods.forEach(([t, ms]) => tasks.push({ k: 'rr-' + t, txt: `<b>Redo ${esc(TOP[t].name)} questions</b> (modules ${ms.join(', ')}).`, btn: ['Start', 'redo-' + t] }));
  tasks.push({ k: 'err', txt: `<b>Error log (15 min).</b> For each miss today, write down why: concept gap, calculation slip or misread. Re-read the source section for concept gaps.`, btn: ['Open error log', 'errlog'] });
  tasks.push({ k: 'dump', txt: `<b>Brain dump (10 min).</b> Blank page, no notes: write today's key formulas, definitions and rules from memory. Then check and fix them. Sleep 7–9 hours: memory consolidates overnight.` });
  const rank = { talk: -1, rev: 0, rep: 1, pre: 2, lec: 3 };
  return tasks.map((t, i) => [t, i]).sort((a, b) => ((rank[a[0].k] ?? 9) - (rank[b[0].k] ?? 9)) || a[1] - b[1]).map(x => x[0]);
}
function renderToday() {
  const d = curDay || currentDay(), p = PLAN[d - 1], date = dayDate(d), wk = Math.ceil(d / 7);
  const tasks = buildTasks(d);
  const doneN = tasks.filter(t => S.done[`d${d}-${t.k}`]).length;
  let h = `<div class="dayhead"><button class="ghost" id="dprev" ${d > 1 ? '' : 'disabled'}>←</button>
    <div><div class="muted">Week ${wk} · Day ${d} of 35 · ${fmtDate(date)}${d === currentDay() ? ' · today' : ''}</div><h2>${esc(p.title)}</h2></div>
    <button class="ghost" id="dnext" ${d < 35 ? '' : 'disabled'}>→</button></div>
    <div class="focus"><b>Focus:</b> ${esc(p.focus)} <span class="muted">· planned ≈ ${p.h} h · ${doneN}/${tasks.length} steps done</span></div><ol class="tasks">`;
  tasks.forEach(t => {
    const key = `d${d}-${t.k}`;
    h += `<li class="${S.done[key] ? 'done' : ''}"><label class="chk"><input type="checkbox" data-done="${key}" ${S.done[key] ? 'checked' : ''}></label><div>${t.txt}
      ${t.btn ? `<div class="row"><button data-act="${t.btn[1]}" data-key="${key}">${t.btn[0]}</button>${t.btn2 ? `<button class="ghost" data-act="${t.btn2[1]}">${t.btn2[0]}</button>` : ''}</div>` : ''}</div></li>`;
  });
  h += '</ol>';
  if (d !== currentDay()) h += `<p><button class="ghost" id="dtoday">Back to today (Day ${currentDay()})</button></p>`;
  $('#v-today').innerHTML = h;
  $('#dprev').onclick = () => { curDay = d - 1; renderToday(); };
  $('#dnext').onclick = () => { curDay = d + 1; renderToday(); };
  const dt = $('#dtoday'); if (dt) dt.onclick = () => { curDay = null; renderToday(); };
  document.querySelectorAll('[data-done]').forEach(c => c.onchange = () => { S.done[c.dataset.done] = c.checked; save(); renderToday(); });
  document.querySelectorAll('[data-los]').forEach(c => c.onchange = () => { S.los[c.dataset.los] = c.checked; save(); });
  document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => act(b.dataset.act, d, b.dataset.key));
}
function setTodayCount(d) { const p = PLAN[d - 1]; let n = 0; p.mods.forEach(([t, ms]) => { n += bankFor(t, ms).length + 4 * gensFor(t, ms).length; }); return n; }
function act(a, d, key) {
  const p = PLAN[d - 1];
  if (a === 'review') { const it = setReview(d, 20); if (!it.length) return alertBox('Nothing to review yet: this starts from Day 2.'); startQuiz({ title: `Day ${d} spaced review`, items: it, feedback: true, doneKey: key }); }
  if (a === 'talk') {
    const LZ = lectureFor(d), txt = `Day ${d} of my CFA Level I plan (${fmtDate(dayDate(d))}): ${p.title}. Today's material: ${lectureSummary(LZ) || p.title}. Before I read anything, discuss these concepts with me: quiz me one question at a time, use visuals where they help, let me explain in my own words, and correct what I get wrong.`;
    const show = () => ask('Copy this and paste it into the CFA project chat in the Claude app:\n\n' + txt, () => {});
    try { navigator.clipboard.writeText(txt).then(() => alertBox('Prompt copied. Paste it into the CFA project chat in the Claude app.'), show); } catch (e) { show(); }
    return;
  }
  if (a === 'lecture') { LECDAY = { d, mode: 'main' }; show('lecture'); return; }
  if (a === 'repeat') { LECDAY = { d, mode: 'repeat' }; show('lecture'); return; }
  if (a === 'pretest') startQuiz({ title: `Day ${d} pretest`, items: setToday(d).slice(0, 8), feedback: true, doneKey: key });
  if (a === 'today') startQuiz({ title: `Day ${d} practice: ${p.title}`, items: setToday(d), feedback: true, doneKey: key });
  if (a === 'test') startQuiz({ title: `Day ${d} timed test`, items: setTopics(p.test.topics, p.test.n), feedback: false, minutes: p.test.min, kind: 'test', doneKey: key });
  if (a === 'mock') startMock(p.mock, key);
  if (a === 'weak') { const it = setWeak(40); if (!it.length) return alertBox('No weak spots recorded yet. Do some practice first.'); startQuiz({ title: 'My weak spots', items: it, feedback: true, doneKey: key }); }
  if (a === 'marathon') startQuiz({ title: 'Calculation marathon', items: setTopics(ORDER, 100, 'calc'), feedback: true });
  if (a.startsWith('redo-')) { const t = a.slice(5); const ms = p.mods.find(x => x[0] === t)[1]; startQuiz({ title: `Redo: ${TOP[t].name}`, items: shuffle(bankFor(t, ms).map(b => makeItem('bank', b)).concat(gensFor(t, ms).map(g => makeItem('gen', g)))), feedback: true, doneKey: key }); }
  if (a === 'cardsdue') { CARDF = { topics: null, due: true }; show('cards'); }
  if (a === 'cardstoday') { CARDF = { topics: p.mods.map(x => x[0]), due: false }; show('cards'); }
  if (a === 'errlog') { show('progress'); setTimeout(() => { const el = $('#errlog'); if (el) el.scrollIntoView(); }, 50); }
}
function startMock(k, key) {
  startQuiz({ title: `Mock exam ${k}`, kind: 'mock', mock: k, feedback: false, doneKey: key,
    sections: [{ title: `Mock ${k} · Session 1`, items: setMockSession(k, 1), minutes: 135 }, { title: `Mock ${k} · Session 2`, items: setMockSession(k, 2), minutes: 135 }] });
}
function renderPlan() {
  const cur = currentDay();
  let tot = PLAN.reduce((a, p) => a + p.h, 0);
  let h = `<h2>5-week plan</h2><p>Start date (Day 1): <input type="date" id="startd" value="${S.start}"> <span class="muted">Change it any time to shift the whole plan, e.g. move it one day later if you lose a day. Total planned ≈ ${Math.round(tot)} hours.</span></p>
  <table class="tbl plan"><tr><th>Day</th><th>Date</th><th>What</th><th>Topics</th><th>h</th><th>Done</th></tr>`;
  PLAN.forEach(p => {
    if ((p.d - 1) % 7 === 0) h += `<tr class="wk"><td colspan="6">Week ${Math.ceil(p.d / 7)}</td></tr>`;
    const keys = Object.keys(S.done).filter(k => k.startsWith('d' + p.d + '-') && S.done[k]).length;
    h += `<tr class="${p.d === cur ? 'cur' : ''} k-${p.kind}"><td>${p.d}</td><td>${fmtDate(dayDate(p.d))}</td><td><a href="#" data-day="${p.d}">${esc(p.title)}</a></td><td>${p.mods.map(([t, ms]) => `<span class="tag t-${t}">${t} ${ms.length > 2 ? ms[0] + '–' + ms[ms.length - 1] : ms.join(',')}</span>`).join(' ')}</td><td>${p.h}</td><td>${keys ? '✓ ' + keys : ''}</td></tr>`;
  });
  h += '</table>';
  $('#v-plan').innerHTML = h;
  $('#startd').onchange = e => { if (e.target.value) { S.start = e.target.value; save(); curDay = null; renderPlan(); } };
  document.querySelectorAll('[data-day]').forEach(a => a.onclick = e => { e.preventDefault(); curDay = +a.dataset.day; show('today'); });
}
function renderPractice() {
  let h = `<h2>Practice</h2><div class="cards3">
   <div class="box"><h3>Quick sets</h3><div class="row wrap">
     <button data-q="weak">My weak spots (40)</button><button data-q="due">Due for review (30)</button>
     <button data-q="marathon">Calculation marathon (100)</button><button data-q="mixed">Mixed exam-weighted (60, timed 90 min)</button></div></div>
   <div class="box"><h3>Build your own</h3><div class="topics">${ORDER.map(t => `<label><input type="checkbox" value="${t}" checked> ${esc(TOP[t].name)}</label>`).join('')}</div>
     <div class="row wrap"><label>Questions <input type="number" id="pn" value="30" min="5" max="180"></label>
     <label>Type <select id="pk"><option value="both">Concept + calculation</option><option value="concept">Concept only</option><option value="calc">Calculation only</option></select></label>
     <label>Mode <select id="pm"><option value="fb">Instant feedback</option><option value="timed">Timed (90 s / question)</option></select></label></div>
     <div class="row"><button id="pgo">Start</button><button class="ghost" id="pall">All</button><button class="ghost" id="pnone">None</button></div></div></div>
   <h3>By module</h3><p class="muted">Every concept question for a module plus 3 fresh instances of each calculation drill.</p><div class="modlist">`;
  ORDER.forEach(t => {
    const ms = [...new Set(BANK.filter(b => b.t === t).map(b => b.m).concat(GENS.filter(g => g.t === t).map(g => g.m)))].sort((a, b) => a - b);
    h += `<div><b>${esc(TOP[t].name)}</b><div class="row wrap">` + ms.map(m => { const nb = bankFor(t, [m]).length, ng = gensFor(t, [m]).length; return `<button class="ghost sm" data-mod="${t}:${m}" title="${esc(modTitle(t, m))}">M${m} · ${nb + 3 * ng}</button>`; }).join('') + '</div></div>';
  });
  h += `</div><p class="muted">Bank: ${BANK.length} concept questions and ${GENS.length} calculation drills that generate new numbers every time.</p>`;
  $('#v-practice').innerHTML = h;
  const sel = () => [...document.querySelectorAll('.topics input:checked')].map(x => x.value);
  $('#pall').onclick = () => document.querySelectorAll('.topics input').forEach(x => x.checked = true);
  $('#pnone').onclick = () => document.querySelectorAll('.topics input').forEach(x => x.checked = false);
  $('#pgo').onclick = () => { const ts = sel(); if (!ts.length) return alertBox('Pick at least one topic.'); const n = Math.max(5, Math.min(180, +$('#pn').value || 30)); const timed = $('#pm').value === 'timed';
    startQuiz({ title: 'Custom practice', items: setTopics(ts, n, $('#pk').value), feedback: !timed, minutes: timed ? Math.round(n * 1.5) : null, kind: timed ? 'test' : 'practice' }); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    const q = b.dataset.q;
    if (q === 'weak') { const it = setWeak(40); if (!it.length) return alertBox('No weak spots recorded yet.'); startQuiz({ title: 'My weak spots', items: it, feedback: true }); }
    if (q === 'due') { const it = shuffle(BANK.filter(x => S.q[x.id] && isDue(S.q[x.id]))).slice(0, 30).map(x => makeItem('bank', x)); if (!it.length) return alertBox('Nothing is due yet.'); startQuiz({ title: 'Due for review', items: it, feedback: true }); }
    if (q === 'marathon') startQuiz({ title: 'Calculation marathon', items: setTopics(ORDER, 100, 'calc'), feedback: true });
    if (q === 'mixed') startQuiz({ title: 'Mixed exam-weighted test', items: setTopics(ORDER, 60), feedback: false, minutes: 90, kind: 'test' });
  });
  document.querySelectorAll('[data-mod]').forEach(b => b.onclick = () => { const [t, m] = b.dataset.mod.split(':'); const mm = [+m]; const it = bankFor(t, mm).map(x => makeItem('bank', x)); gensFor(t, mm).forEach(g => { for (let i = 0; i < 3; i++) it.push(makeItem('gen', g)); }); startQuiz({ title: `${TOP[t].name} · Module ${m}`, items: shuffle(it.filter(Boolean)), feedback: true }); });
}
let CARDF = { topics: null, due: false }, CQ = [], CI = 0, CFLIP = false;
function renderCards() {
  if (!FLASH.length) { $('#v-cards').innerHTML = window.WEB_BUILD ? '<h2>Flashcards</h2><p>On the iPad, use your <b>StudySmarter</b> set for flashcards (1,099 cards from the study guide plus the practice questions). The glossary flashcards built from your Library stay in the offline version on your PC, because Library content is never uploaded.</p>' : '<h2>Flashcards</h2><p>The flashcard file is missing. Run <code>build_data.py</code> in the Study Program folder (see README).</p>'; return; }
  const cnt = t => FLASH.filter(c => c.t === t).length;
  let h = `<h2>Flashcards <span class="muted">(${FLASH.length} glossary terms from your library)</span></h2>
   <div class="row wrap"><select id="ct"><option value="">All topics</option>${ORDER.map(t => `<option value="${t}" ${CARDF.topics && CARDF.topics.length === 1 && CARDF.topics[0] === t ? 'selected' : ''}>${esc(TOP[t].name)} (${cnt(t)})</option>`).join('')}</select>
   <label><input type="checkbox" id="cdue" ${CARDF.due ? 'checked' : ''}> Due only (${dueCards(CARDF.topics).length})</label>
   <input id="csearch" placeholder="Search terms…"><button id="cgo">Start / reshuffle</button></div><div id="cbox"></div>`;
  $('#v-cards').innerHTML = h;
  $('#ct').onchange = () => { CARDF.topics = $('#ct').value ? [$('#ct').value] : null; buildCQ(); };
  $('#cdue').onchange = () => { CARDF.due = $('#cdue').checked; buildCQ(); };
  $('#cgo').onclick = buildCQ;
  $('#csearch').oninput = () => { const s = $('#csearch').value.toLowerCase(); if (s.length < 2) return; const r = FLASH.filter(c => c.term.toLowerCase().includes(s)).slice(0, 30); $('#cbox').innerHTML = r.map(c => `<div class="rev"><span class="tag t-${c.t}">${c.t}</span> <b>${esc(c.term)}</b><p>${esc(c.def)}</p></div>`).join('') || '<p class="muted">No match.</p>'; };
  buildCQ();
}
function buildCQ() {
  let pool = FLASH.filter(c => !CARDF.topics || CARDF.topics.includes(c.t));
  if (CARDF.due) pool = pool.filter(c => { const s = S.cards[c.t + '|' + c.term]; return s && isDue(s); });
  else { // new cards and due cards first, then the rest
    pool = shuffle(pool).sort((a, b) => { const sa = S.cards[a.t + '|' + a.term], sb = S.cards[b.t + '|' + b.term]; const ra = !sa ? 1 : isDue(sa) ? 0 : 2, rb = !sb ? 1 : isDue(sb) ? 0 : 2; return ra - rb; });
  }
  CQ = pool.slice(0, 200); CI = 0; CFLIP = false; drawCard();
}
function drawCard() {
  const box = $('#cbox'); if (!box) return;
  if (!CQ.length) { box.innerHTML = '<p class="muted">No cards in this selection. Untick "Due only" or pick another topic.</p>'; return; }
  if (CI >= CQ.length) { box.innerHTML = `<p>Done: ${CQ.length} cards. <button id="cagain">Another round</button></p>`; $('#cagain').onclick = buildCQ; return; }
  const c = CQ[CI], st = S.cards[c.t + '|' + c.term];
  box.innerHTML = `<div class="flash ${CFLIP ? 'flip' : ''}" id="fc"><div class="tag t-${c.t}">${esc(TOP[c.t].name)} · card ${CI + 1}/${CQ.length}${st ? ' · box ' + st.box : ' · new'}</div>
    <div class="term">${esc(c.term)}</div>${CFLIP ? `<div class="def">${esc(c.def)}</div>` : '<div class="muted">Say the definition out loud (or write it), then click / press space to check.</div>'}</div>
    <div class="row center">${CFLIP ? '<button class="bad" id="cno">Didn\'t know (1)</button><button class="good" id="cyes">Knew it (2)</button>' : '<button id="cflip">Show answer (space)</button>'}</div>`;
  $('#fc').onclick = () => { if (!CFLIP) { CFLIP = true; drawCard(); } };
  const f = $('#cflip'); if (f) f.onclick = () => { CFLIP = true; drawCard(); };
  const y = $('#cyes'); if (y) y.onclick = () => gradeCard(true);
  const n = $('#cno'); if (n) n.onclick = () => gradeCard(false);
}
function gradeCard(ok) {
  const c = CQ[CI], k = c.t + '|' + c.term, st = S.cards[k] || { box: 0 };
  st.box = ok ? Math.min(6, st.box + 1) : 1; st.due = addDays(today(), BOX_DAYS[st.box]); S.cards[k] = st; save();
  if (!ok) CQ.splice(Math.min(CQ.length, CI + 6), 0, c); // see it again shortly
  CI++; CFLIP = false; drawCard();
}
document.addEventListener('keydown', e => {
  if ($('#v-cards').classList.contains('hide') || e.target.tagName === 'INPUT') return;
  if (e.key === ' ') { e.preventDefault(); if (!CFLIP) { CFLIP = true; drawCard(); } }
  else if (CFLIP && e.key === '1') gradeCard(false); else if (CFLIP && e.key === '2') gradeCard(true);
});
function renderMocks() {
  let h = `<h2>Mock exams</h2><p>Each mock mirrors the 2027 exam structure: 180 questions in two sessions of 90 (135 minutes each), topic counts set at the midpoint of the official weights. About 55% are concept questions from the bank and 45% freshly generated calculations. Take them on Days 30 and 33 under exam conditions.</p>
  <table class="tbl"><tr><th>Session 1</th>${Object.entries(MOCK.s1).map(([t, n]) => `<td>${t} ${n}</td>`).join('')}</tr><tr><th>Session 2</th>${Object.entries(MOCK.s2).map(([t, n]) => `<td>${t} ${n}</td>`).join('')}</tr></table><div class="cards3">`;
  [1, 2, 3].forEach(k => { const r = S.mocks[k]; h += `<div class="box"><h3>Mock ${k}${k === 3 ? ' (extra, for a later exam date)' : ''}</h3>${r ? `<p>Last: <b>${r.c}/${r.n} (${Math.round(100 * r.c / r.n)}%)</b> on ${r.d}</p>` : '<p class="muted">Not taken yet.</p>'}<button data-mock="${k}">Start mock ${k}</button></div>`; });
  h += `</div><p class="muted">Bank questions reappear across mocks and practice (the bank has ${BANK.length} questions), so treat repeated items as recall checks. Calculations always get new numbers. For an independent check, also take the official CFA Institute mock exams in the Learning Ecosystem.</p>`;
  $('#v-mocks').innerHTML = h;
  document.querySelectorAll('[data-mock]').forEach(b => b.onclick = () => ask('Start a full mock now? It runs 2 × 135 minutes with a timer.', () => startMock(+b.dataset.mock)));
}
function renderProgress() {
  const agg = {}; ORDER.forEach(t => agg[t] = { n: 0, c: 0, seen: 0 });
  BANK.forEach(b => { const s = S.q[b.id]; if (s) { agg[b.t].n += s.n; agg[b.t].c += s.c; agg[b.t].seen++; } });
  GENS.forEach(g => { const s = S.g[g.id]; if (s) { agg[g.t].n += s.n; agg[g.t].c += s.c; } });
  const totN = ORDER.reduce((a, t) => a + agg[t].n, 0), totC = ORDER.reduce((a, t) => a + agg[t].c, 0);
  const losT = Object.keys(S.los).filter(k => S.los[k]).length, losAll = LIB.reduce((a, m) => a + m.los.length, 0);
  const cardsK = Object.values(S.cards).filter(c => c.box >= 3).length;
  let h = `<h2>Progress</h2><div class="stats"><div><b>${totN}</b><span>questions answered</span></div><div><b>${totN ? Math.round(100 * totC / totN) : 0}%</b><span>overall accuracy</span></div>
   <div><b>${losT}/${losAll}</b><span>LOS ticked</span></div><div><b>${cardsK}</b><span>flashcards in box ≥ 3</span></div><div><b>${Object.keys(S.cards).length}/${FLASH.length}</b><span>cards seen</span></div></div>
   <h3>By topic</h3><table class="tbl"><tr><th>Topic</th><th>Exam weight</th><th>Answered</th><th>Accuracy</th><th></th><th>Bank seen</th></tr>` +
    ORDER.map(t => { const a = agg[t], p = a.n ? Math.round(100 * a.c / a.n) : null; const nb = bankFor(t).length; return `<tr><td>${esc(TOP[t].name)}</td><td>${TOP[t].w[0]}–${TOP[t].w[1]}%</td><td>${a.n}</td><td>${p === null ? '—' : p + '%'}</td><td><div class="mini"><i class="${p >= 70 ? 'g' : p >= 50 ? 'y' : 'r'}" style="width:${p || 0}%"></i></div></td><td>${a.seen}/${nb}</td></tr>`; }).join('') + '</table>';
  const calc = GENS.filter(g => S.g[g.id] && S.g[g.id].n).map(g => ({ g, s: S.g[g.id] })).sort((a, b) => a.s.c / a.s.n - b.s.c / b.s.n).slice(0, 8);
  if (calc.length) h += '<h3>Weakest calculation types</h3><table class="tbl">' + calc.map(x => `<tr><td><span class="tag t-${x.g.t}">${x.g.t}</span> ${esc(x.g.name)}</td><td>${x.s.c}/${x.s.n}</td><td><button class="ghost sm" data-gen="${x.g.id}">Drill 10</button></td></tr>`).join('') + '</table>';
  h += '<h3>Recent sessions</h3>' + (S.hist.length ? '<table class="tbl"><tr><th>Date</th><th>Session</th><th>Score</th><th>Minutes</th></tr>' + S.hist.slice(0, 25).map(x => `<tr><td>${x.d}</td><td>${esc(x.title)}</td><td>${x.c}/${x.n} (${x.n ? Math.round(100 * x.c / x.n) : 0}%)</td><td>${x.min}</td></tr>`).join('') + '</table>' : '<p class="muted">None yet.</p>');
  h += `<h3 id="errlog">Error log <span class="muted">(${S.err.length} misses, newest first)</span></h3>` + (S.err.length ? S.err.slice(0, 60).map(x => `<div class="rev no"><span class="tag t-${x.t}">${esc(TOP[x.t].name)} · M${x.m}</span> <span class="muted">${x.d}</span><p>${esc(x.q)}</p><p>Your answer: <b>${esc(x.your || '—')}</b> · Correct: <b>${esc(x.a)}</b></p><p class="muted">${esc(x.e)}</p></div>`).join('') : '<p class="muted">No misses recorded yet.</p>');
  if (window.PWA_BUILD) h += `<h3>Your Library on this iPad</h3><div id="libbox"></div>`;
  h += `<h3>Backup and moving progress</h3><p class="muted">${window.PWA_BUILD ? 'Progress is saved inside this app on this device. Copy the progress code now and then and keep it somewhere safe (for example in Notes): if the app is deleted, the code brings everything back. To move progress between PC and iPad, copy the code on one and paste it on the other.' : window.WEB_BUILD ? 'This online version syncs your progress between your iPad and computer automatically when you are signed in. To bring over progress from the offline version on your PC, use "Copy progress code" there and "Paste progress code" here.' : 'Progress in this offline file lives in this browser only. To move it to the online (iPad) version: "Copy progress code" here, then "Paste progress code" there.'}</p>
   <div class="row wrap"><button class="ghost" id="cpy">Copy progress code</button><button class="ghost" id="pst">Paste progress code</button><button class="ghost ${window.WEB_BUILD ? 'hide' : ''}" id="exp">Export progress file</button><label class="ghost btnlike">Import progress <input type="file" id="imp" accept=".json" hidden></label><button class="ghost bad" id="rst">Reset everything</button></div><textarea id="codebox" class="hide" rows="4"></textarea>`;
  $('#v-progress').innerHTML = h;
  if (window.PWA_BUILD && window.renderLibBox) window.renderLibBox($('#libbox'));
  document.querySelectorAll('[data-gen]').forEach(b => b.onclick = () => { const g = GENS.find(x => x.id === b.dataset.gen); startQuiz({ title: 'Drill: ' + g.name, items: Array.from({ length: 10 }, () => makeItem('gen', g)).filter(Boolean), feedback: true }); });
  $('#cpy').onclick = () => { const t = $('#codebox'); t.value = JSON.stringify(S); t.classList.remove('hide'); t.select(); try { navigator.clipboard.writeText(t.value).then(() => alertBox('Progress code copied. Paste it into the other version: Progress → Paste progress code.'), () => alertBox('Select all the text in the box and copy it.')); } catch (e) { alertBox('Select all the text in the box and copy it.'); } };
  $('#pst').onclick = () => { const t = $('#codebox'); if (t.classList.contains('hide') || !t.value.trim()) { t.value = ''; t.classList.remove('hide'); t.placeholder = 'Paste the progress code here, then tap "Paste progress code" again.'; t.focus(); return; }
    try { const inc = JSON.parse(t.value); ask('Replace the progress here with the pasted progress?', () => { S = Object.assign(load(), inc); S.at = {}; Object.keys(PARTS).forEach(k => SNAP[k] = ''); save(); alertBox('Progress imported.'); renderProgress(); }); } catch (e) { alertBox('That text is not a valid progress code.'); } };
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'cfa1-progress-' + today() + '.json'; a.click(); };
  $('#imp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { S = Object.assign(load(), JSON.parse(t)); save(); alertBox('Progress imported.'); renderProgress(); } catch (err) { alertBox('That file could not be read.'); } }); };
  $('#rst').onclick = () => ask('Delete ALL progress' + (SYNC.db ? ' (on every device)' : ' in this browser') + '? Copy a backup first if unsure.', () => { try { localStorage.removeItem(KEY); } catch (e) { } const keep = S.at; S = load(); S.mig1 = true; S.mig2 = true; S.at = {}; Object.keys(PARTS).forEach(k => { SNAP[k] = ''; }); save(); renderProgress(); });
}



/* ---------- daily lectures (condensed study guide, split by module) ---------- */
const LEC = window.LECTURES || {};
let LECDAY = { d: 1, mode: 'main' };
const lecKey = (t, m) => `lec-${t}-${m}`;
const lecWords = (t, m) => (LEC[t + '-' + m] || {}).words || 0;
function lectureFor(d) {
  const p = PLAN[d - 1], main = [], recap = [];
  p.mods.forEach(([t, ms]) => ms.forEach(m => { if (LEC[t + '-' + m]) main.push([t, m]); }));
  if (p.kind === 'review' && d <= 28) PLAN.filter(q => q.d >= d - 6 && q.d < d && q.kind === 'learn').forEach(q => q.mods.forEach(([t, ms]) => ms.forEach(m => { if (LEC[t + '-' + m]) recap.push([t, m]); })));
  const formulas = d >= 28;
  const mix = main.length ? [] : mixedExamples(d, recap, 12);
  const mins = Math.max(5, Math.round((main.reduce((a, [t, m]) => a + lecWords(t, m), 0) / 90 + recap.length * 2 + (formulas ? 15 : 0) + mix.length * 2) / 5) * 5);
  return { main, recap, formulas, mix, mins };
}
/* worked examples: every module section in the guide has a box of them; review, mock and final days get a mixed set to redo */
function exPool(list) {
  const out = [];
  list.forEach(([t, m]) => { const L = LEC[t + '-' + m]; const ex = L && L.html.match(/<div class="ex">[\s\S]*?<\/div>/); if (ex) (ex[0].match(/<p>[\s\S]*?<\/p>/g) || []).forEach(p => out.push([t, m, p])); });
  return out;
}
function mixedExamples(d, recap, n) {
  const src = recap.length ? recap : PLAN.filter(q => q.kind === 'learn' && q.d < Math.max(d, 29)).flatMap(q => q.mods.flatMap(([t, ms]) => ms.map(m => [t, m])));
  const pool = exPool(src.filter(([t, m]) => LEC[t + '-' + m])), rnd = seeded(d * 7919 + 17), by = {};
  pool.forEach(x => (by[x[0]] = by[x[0]] || []).push(x));
  Object.values(by).forEach(a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } });
  const out = [], ts = ORDER.filter(t => by[t]);
  for (let r = 0; out.length < n && ts.some(t => by[t].length > r); r++) ts.forEach(t => { if (out.length < n && by[t][r]) out.push(by[t][r]); });
  return out;
}
function exRedo(list) {
  return list.map(([t, m, p]) => { const i = p.indexOf('→'); const qq = i > 0 ? p.slice(3, i) : p.slice(3, -4), aa = i > 0 ? p.slice(i + 1, -4) : ''; return `<details class="exq"><summary><span class="tag t-${t}">${t} M${m}</span> ${qq}</summary><div class="exa">→ ${aa}</div></details>`; }).join('');
}
function lectureSummary(LZ) {
  const grp = list => { const by = {}; list.forEach(([t, m]) => (by[t] = by[t] || []).push(m)); return Object.entries(by).map(([t, ms]) => `${TOP[t].name} M${ms.length > 2 ? ms[0] + '–' + ms[ms.length - 1] : ms.join(', ')}`).join('; '); };
  const parts = [];
  if (LZ.main.length) parts.push(grp(LZ.main));
  if (LZ.recap.length) parts.push('recap of the week: ' + grp(LZ.recap));
  if (LZ.mix && LZ.mix.length) parts.push(LZ.mix.length + ' mixed worked examples to redo');
  if (LZ.formulas) parts.push('the one-page formula sheet');
  return parts.join(' + ');
}
function repeatFor(d) {
  if (PLAN[d - 1].kind === 'mock') return [];
  const out = [];
  [1, 3, 7].forEach(k => { const q = PLAN[d - 1 - k]; if (q && q.kind === 'learn') q.mods.forEach(([t, ms]) => ms.forEach(m => { if (LEC[t + '-' + m]) out.push([t, m, q.d]); })); });
  return out;
}
function lecSection(t, m, open) {
  const L = LEC[t + '-' + m]; if (!L) return '';
  const lib = LIB.find(x => x.t === t && x.m === m), k = lecKey(t, m);
  return `<details class="lec" ${open ? 'open' : ''}><summary><span class="tag t-${t}">${t} M${m}</span> <b>${esc(L.title)}</b> <span class="muted">≈ ${Math.max(3, Math.round(L.words / 90))} min</span>${S.done[k] ? ' <span class="cg">✓ read</span>' : ''}</summary>
    <div class="lecbody">${L.html}</div>
    <div class="row wrap lecfoot"><label class="chk2"><input type="checkbox" data-lec="${k}" ${S.done[k] ? 'checked' : ''}> I read this section and can recall its key points without looking</label>
    ${lib && lib.href ? `<a href="${encodeURI(lib.href)}" target="_blank">Full module in the Library</a>` : pdfPtr(t, m)}<button class="ghost sm" data-lprac="${t}:${m}">Practise this module</button></div></details>`;
}
function renderLecture() {
  const d = LECDAY.d, p = PLAN[d - 1], LZ = lectureFor(d);
  let h = `<div class="dayhead"><button class="ghost" id="lback">← Day ${d}</button><div><div class="muted">Day ${d} · ${fmtDate(dayDate(d))}</div><h2>${LECDAY.mode === 'repeat' ? 'Repeat: earlier lectures' : 'Lecture: ' + esc(p.title)}</h2></div></div>`;
  if (LECDAY.mode === 'repeat') {
    const RP = repeatFor(d);
    h += `<div class="focus">Spaced repetition. For each section: first try to say out loud what you remember (30–60 seconds), then open it and check what you missed. Do not re-read every word.</div>` + RP.map(([t, m]) => lecSection(t, m, false)).join('');
  } else {
    const intros = [...new Set(LZ.main.map(x => x[0]))];
    h += `<div class="focus"><b>How to read:</b> one section at a time. After each one, look away and recall the main points and formulas, then check. Work the green example boxes yourself before reading their solutions. ≈ ${LZ.mins} min.</div>`;
    intros.forEach(t => { if (LEC[t + '-intro'] && LZ.main.some(([tt, m]) => tt === t && m === 1)) h += `<div class="lecintro"><b>${esc(TOP[t].name)}: overview.</b> ${LEC[t + '-intro']}</div>`; });
    h += LZ.main.map(([t, m]) => lecSection(t, m, true)).join('');
    if (LZ.recap.length) h += `<h3>Recap of this week's lectures</h3><p class="muted">Recall each heading first, then open it to check.</p>` + LZ.recap.map(([t, m]) => lecSection(t, m, false)).join('');
    if (LZ.mix.length) h += `<h3>Worked examples to redo</h3><p class="muted">Solve each one on paper or with your calculator first, then tap it to check the worked answer.</p><div class="lecbody">${exRedo(LZ.mix)}</div><label class="chk2"><input type="checkbox" data-lec="lec-mix-d${d}" ${S.done['lec-mix-d' + d] ? 'checked' : ''}> I worked through all ${LZ.mix.length} examples</label>`;
    if (LZ.formulas) h += `<h3>One-page formula sheet</h3><div class="lecbody">${LEC._formulas || ''}</div>`;
  }
  h += `<div class="row"><button id="lback2">Back to Day ${d}</button></div>`;
  $('#v-lecture').innerHTML = h;
  const back = () => { curDay = d; show('today'); };
  $('#lback').onclick = back; $('#lback2').onclick = back;
  document.querySelectorAll('[data-lec]').forEach(c => c.onchange = () => {
    S.done[c.dataset.lec] = c.checked;
    const need = LECDAY.mode === 'repeat' ? repeatFor(d) : LZ.main;
    const ok = need.length ? need.every(([t, m]) => S.done[lecKey(t, m)]) && (LECDAY.mode === 'repeat' || !LZ.mix.length || S.done['lec-mix-d' + d]) : (LECDAY.mode !== 'repeat' && LZ.mix.length && S.done['lec-mix-d' + d]);
    if (ok) S.done[`d${d}-${LECDAY.mode === 'repeat' ? 'rep' : 'lec'}`] = true;
    save();
  });
  document.querySelectorAll('[data-lprac]').forEach(b => b.onclick = () => { const [t, m] = b.dataset.lprac.split(':'); const mm = [+m]; const it = bankFor(t, mm).map(x => makeItem('bank', x)); gensFor(t, mm).forEach(g => { for (let i = 0; i < 3; i++) it.push(makeItem('gen', g)); }); startQuiz({ title: `${TOP[t].name} · Module ${m}`, items: shuffle(it.filter(Boolean)), feedback: true }); });
}

/* ---------- overview: everything at a glance ---------- */
const EXTRAS = window.EXTRAS || [];
function planDayOf(t, m) { const p = PLAN.find(x => x.mods.some(([tt, ms]) => tt === t && ms.includes(m))); return p ? p.d : null; }
function modKey(t, m) { const d = planDayOf(t, m); return d ? `d${d}-${t}-${m}` : `mod-${t}-${m}`; }
const modDone = (t, m) => !!S.done[modKey(t, m)];
function bar(pct, cls) { pct = Math.max(0, Math.min(100, Math.round(pct || 0))); return `<div class="pbar ${cls || ''}"><i style="width:${pct}%"></i><span>${pct}%</span></div>`; }
function progressModel() {
  const mods = LIB.filter(x => x.m > 0);
  const steps = PLAN.flatMap(p => buildTasks(p.d).map(t => `d${p.d}-${t.k}`));
  const losAll = mods.flatMap(x => x.los.map((_, i) => `${x.t}-${x.m}-${i}`));
  const tests = PLAN.filter(p => p.test).map(p => `d${p.d}-test`);
  const per = {};
  ORDER.forEach(t => {
    const ms = mods.filter(x => x.t === t), bank = bankFor(t), gens = gensFor(t), cards = FLASH.filter(c => c.t === t);
    let n = 0, c = 0; bank.forEach(b => { const st = S.q[b.id]; if (st) { n += st.n; c += st.c; } }); gens.forEach(g => { const st = S.g[g.id]; if (st) { n += st.n; c += st.c; } });
    const r = {
      mods: [ms.filter(x => modDone(t, x.m)).length, ms.length],
      lec: [ms.filter(x => LEC[t + '-' + x.m] && S.done[lecKey(t, x.m)]).length, ms.filter(x => LEC[t + '-' + x.m]).length],
      los: [ms.reduce((a, x) => a + x.los.filter((_, i) => S.los[`${t}-${x.m}-${i}`]).length, 0), ms.reduce((a, x) => a + x.los.length, 0)],
      qs: [bank.filter(b => S.q[b.id] && S.q[b.id].n).length, bank.length],
      mastered: bank.filter(b => S.q[b.id] && S.q[b.id].box >= 3).length,
      calc: [gens.filter(g => { const st = S.g[g.id]; return st && st.n >= 3 && st.c / st.n >= 0.7; }).length, gens.length],
      cards: [cards.filter(k => (S.cards[k.t + '|' + k.term] || {}).box >= 3).length, cards.length],
      acc: n ? c / n : null, answered: n
    };
    const f = x => x[1] ? x[0] / x[1] : 0;
    const W = [[0.15, r.lec], [0.15, r.mods], [0.2, r.los], [0.2, r.qs], [0.15, r.calc], [0.15, r.cards]].filter(x => x[1][1] > 0);
    r.pct = 100 * W.reduce((a, x) => a + x[0] * f(x[1]), 0) / (W.reduce((a, x) => a + x[0], 0) || 1);
    per[t] = r;
  });
  const sum = k => ORDER.reduce((a, t) => [a[0] + per[t][k][0], a[1] + per[t][k][1]], [0, 0]);
  const parts = [
    { name: 'Daily plan steps (all 35 days)', v: [steps.filter(k => S.done[k]).length, steps.length], w: 15, go: 'plan' },
    { name: 'Daily lectures read (one section per module)', v: sum('lec'), w: 10, go: 'ov-topics' },
    { name: 'Modules studied in the Library', v: sum('mods'), w: 15, go: 'ov-topics' },
    { name: 'Learning outcomes (LOS) you can explain', v: sum('los'), w: 15, go: 'ov-topics' },
    { name: 'Concept questions attempted', v: sum('qs'), w: 15, go: 'practice' },
    { name: 'Calculation drill types mastered (≥ 3 tries, ≥ 70%)', v: sum('calc'), w: 10, go: 'practice' },
    { name: 'Flashcards learned (box ≥ 3)', v: sum('cards'), w: 10, go: 'cards' },
    { name: 'Weekly tests and mock exams taken', v: [tests.filter(k => S.done[k]).length + [1, 2].filter(k => S.mocks[k]).length, tests.length + 2], w: 10, go: 'mocks' }
  ];
  const live = parts.filter(p => p.v[1] > 0);
  const overall = live.reduce((a, p) => a + p.w * p.v[0] / p.v[1], 0) / (live.reduce((a, p) => a + p.w, 0) || 1) * 100;
  const exItems = EXTRAS.flatMap(e => e.items);
  return { per, parts, overall, extras: [exItems.filter(i => S.done['x:' + i.href]).length, exItems.length] };
}
function renderOverview() {
  const M = progressModel(), d = currentDay(), p = PLAN[d - 1];
  const daysLeft = 35 - d, elapsed = Math.max(0, diffDays(S.start, today()) + 1);
  const expected = Math.min(100, 100 * Math.max(0, elapsed) / 35);
  let h = `<div class="ovtop"><div><h2>Everything at a glance</h2><div class="muted">${elapsed > 0 ? `Day ${d} of 35 · ${fmtDate(today())} · ${daysLeft} days left` : `Starts ${fmtDate(S.start)}`} · plan ends ${fmtDate(dayDate(35))}</div></div>
    <button id="ovtoday">${elapsed > 0 ? 'Continue: Day ' + d + ' →' : 'Preview Day 1 →'}</button></div>
    <div class="big"><div class="lbl"><b>Overall progress</b><span class="muted">${elapsed > 0 ? `on schedule would be about ${Math.round(expected)}% by today` : 'not started yet'}</span></div>${bar(M.overall, 'xl')}</div>
    <div class="parts">` + M.parts.filter(x => x.v[1] > 0).map(x => `<div class="part" data-go="${x.go}"><div class="lbl"><span>${esc(x.name)}</span><span class="muted">${x.v[0]} / ${x.v[1]}</span></div>${bar(x.v[1] ? 100 * x.v[0] / x.v[1] : 0)}</div>`).join('') + `</div>`;
  // calendar strip
  h += `<h3>5-week calendar</h3><div class="cal">` + PLAN.map(q => { const ks = buildTasks(q.d).map(t => `d${q.d}-${t.k}`); const dn = ks.filter(k => S.done[k]).length; const pc = 100 * dn / ks.length;
    return `<button class="calday k-${q.kind} ${q.d === d && elapsed > 0 ? 'cur' : ''}" data-day="${q.d}" title="Day ${q.d} · ${esc(q.title)} · ${dn}/${ks.length} steps"><b>${q.d}</b><small>${q.kind === 'mock' ? 'MOCK' : q.mods.length ? q.mods.map(m => m[0]).join('/') : 'REVIEW'}</small><i style="height:${pc}%"></i></button>`; }).join('') + `</div>`;
  // topics
  h += `<h3 id="ov-topics">By topic <span class="muted">(click a topic to see and tick every module, its LOS and files)</span></h3><table class="tbl ovt"><tr><th>Topic</th><th>Weight</th><th>Progress</th><th>Lectures</th><th>Modules</th><th>LOS</th><th>Questions</th><th>Accuracy</th><th>Calc</th><th>Cards</th></tr>`;
  ORDER.forEach(t => { const r = M.per[t];
    h += `<tr class="tr" data-t="${t}"><td><span class="tag t-${t}">${t}</span> ${esc(TOP[t].name)}</td><td>${TOP[t].w[0]}–${TOP[t].w[1]}%</td><td>${bar(r.pct)}</td><td>${r.lec[0]}/${r.lec[1]}</td><td>${r.mods[0]}/${r.mods[1]}</td><td>${r.los[0]}/${r.los[1]}</td><td>${r.qs[0]}/${r.qs[1]}</td><td>${r.acc === null ? '—' : `<b class="${r.acc >= 0.7 ? 'cg' : r.acc >= 0.5 ? 'cy' : 'cr'}">${Math.round(100 * r.acc)}%</b>`}</td><td>${r.calc[0]}/${r.calc[1]}</td><td>${r.cards[0]}/${r.cards[1]}</td></tr>
      <tr class="det hide" id="det-${t}"><td colspan="10">${topicDetail(t)}</td></tr>`; });
  h += `</table>`;
  // extras
  h += `<h3>Other library material <span class="muted">(optional, not counted in the overall bar · ${M.extras[0]}/${M.extras[1]} done)</span></h3>${bar(M.extras[1] ? 100 * M.extras[0] / M.extras[1] : 0)}<div class="extras">`;
  EXTRAS.forEach(e => { const dn = e.items.filter(i => S.done['x:' + i.href]).length;
    h += `<details><summary><b>${esc(e.folder.replace(/^\d+[ab]? /, ''))}</b> <span class="muted">${esc(e.group)} · ${dn}/${e.items.length}</span></summary>` + e.items.map(i => `<label class="los"><input type="checkbox" data-x="${esc(i.href)}" ${S.done['x:' + i.href] ? 'checked' : ''}> <a href="${encodeURI(i.href)}" target="_blank">${esc(i.name)}</a> <span class="muted">${i.kind === 'file' ? 'file' : ''}</span></label>`).join('') + `</details>`; });
  h += `</div><p class="muted small">Library home: <a href="${encodeURI('../Library/index.html')}" target="_blank">Library/index.html</a>. Bars update as you tick steps, modules and LOS, answer questions and learn flashcards.</p>`;
  if (window.PWA_BUILD && !window.LIB_IMPORTED) h = `<div class="focus"><b>Add your Library</b> to get every module page, the LOS checklists, 1,528 glossary flashcards and the topic files inside this app, offline. <button id="golib">Add Library</button></div>` + h;
  $('#v-overview').innerHTML = h;
  if ($('#golib')) $('#golib').onclick = () => { show('progress'); setTimeout(() => { const b = $('#libbox'); if (b) b.scrollIntoView(); }, 50); };
  $('#ovtoday').onclick = () => { curDay = elapsed > 0 ? null : 1; show('today'); };
  document.querySelectorAll('.part').forEach(x => x.onclick = () => { const g = x.dataset.go; if (g === 'ov-topics') $('#ov-topics').scrollIntoView({ behavior: 'smooth' }); else show(g); });
  document.querySelectorAll('.calday').forEach(b => b.onclick = () => { curDay = +b.dataset.day; show('today'); });
  document.querySelectorAll('tr.tr').forEach(r => r.onclick = () => $('#det-' + r.dataset.t).classList.toggle('hide'));
  bindOverviewChecks();
}
function topicDetail(t) {
  const ms = LIB.filter(x => x.t === t && x.m > 0).sort((a, b) => a.m - b.m);
  let h = '<div class="mods">' + ms.map(x => { const qs = bankFor(t, [x.m]), seen = qs.filter(b => S.q[b.id] && S.q[b.id].n).length, gs = gensFor(t, [x.m]).length, lt = x.los.filter((_, i) => S.los[`${t}-${x.m}-${i}`]).length, pd = planDayOf(t, x.m);
    return `<div class="mrow"><b>M${x.m}</b> ${esc(x.title)} ${LEC[t + '-' + x.m] ? `<label class="small"><input type="checkbox" data-lec2="${lecKey(t, x.m)}" ${S.done[lecKey(t, x.m)] ? 'checked' : ''}> lecture read</label>` : ''} <label class="small"><input type="checkbox" data-mod="${modKey(t, x.m)}" ${modDone(t, x.m) ? 'checked' : ''}> module studied</label>
      <span class="muted">${pd ? 'Day ' + pd : 'not in plan'} · LOS ${lt}/${x.los.length} · questions ${seen}/${qs.length}${gs ? ' + ' + gs + ' drills' : ''}</span>
      ${x.href ? `<a href="${encodeURI(x.href)}" target="_blank">open</a>` : ''}${x.los.length ? `<details><summary>LOS</summary>${x.los.map((l, i) => `<label class="los"><input type="checkbox" data-los="${t}-${x.m}-${i}" ${S.los[`${t}-${x.m}-${i}`] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</details>` : ''}</div>`; }).join('') + '</div>';
  const m0 = LIB.find(x => x.t === t && x.m === 0); if (m0 && m0.href) h += `<p class="small"><a href="${encodeURI(m0.href)}" target="_blank">Module 0: LOS list, glossary, flashcards</a></p>`;
  return h;
}
function bindOverviewChecks() {
  document.querySelectorAll('#v-overview [data-mod]').forEach(c => { c.onclick = e => e.stopPropagation(); c.onchange = () => { S.done[c.dataset.mod] = c.checked; save(); refreshOverview(); }; });
  document.querySelectorAll('#v-overview [data-los]').forEach(c => { c.onchange = () => { S.los[c.dataset.los] = c.checked; save(); refreshOverview(); }; });
  document.querySelectorAll('#v-overview [data-lec2]').forEach(c => { c.onclick = e => e.stopPropagation(); c.onchange = () => { S.done[c.dataset.lec2] = c.checked; save(); refreshOverview(); }; });
  document.querySelectorAll('#v-overview [data-x]').forEach(c => { c.onchange = () => { S.done['x:' + c.dataset.x] = c.checked; save(); refreshOverview(); }; });
}
function refreshOverview() { // keep open panels open
  const open = [...document.querySelectorAll('#v-overview tr.det:not(.hide)')].map(x => x.id), y = window.scrollY;
  const dets = [...document.querySelectorAll('#v-overview details')].map(x => x.open);
  renderOverview(); open.forEach(id => $('#' + id).classList.remove('hide'));
  document.querySelectorAll('#v-overview details').forEach((x, i) => { if (dets[i]) x.open = true; });
  window.scrollTo(0, y);
}

/* ---------- boot ---------- */
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { if (b.dataset.v === 'today') curDay = null; show(b.dataset.v); });
const warn = [];
if (!window.WEB_BUILD && !LIB.length) warn.push('Library links are missing: run build_data.py.');
if (!window.WEB_BUILD && !FLASH.length) warn.push('Flashcards are missing: run build_data.py.');
if (warn.length) $('#warn').innerHTML = warn.map(esc).join(' ');
$('#counts').textContent = `${BANK.length} concept questions · ${GENS.length} calculation drills` + (FLASH.length ? ` · ${FLASH.length} flashcards` : '');
show('overview');
setTimeout(startSync, 0);
})();
