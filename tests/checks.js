// Checks for index.html. run.py puts this file inside the page's own script, so it can
// use the page's functions and data (NETS, load, next, S, ...) directly.
// Each check calls fail('what went wrong') as often as it likes; no call means it passed.

const results = [];
function check(name, run) {
  const problems = new Set();
  let note = '';
  try { note = run(text => problems.add(text)) || ''; } catch (error) { problems.add('crashed: ' + error.message); }
  results.push({ name, note, problems: [...problems].slice(0, 5) });
}

// ---------- helpers
const near = (a, b, gap = 1e-6) => Math.abs(a - b) < gap;
const dotp = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];                    // the eight ways to turn and flip a shape
const count = (table, key) => { table[key] = (table[key] || 0) + 1; };
const all$ = q => [...document.querySelectorAll(q)];
const click = q => { const e = document.querySelector(q); if (!e) throw Error('nothing to click: ' + q); e.click(); };
const reset = () => { S.box = S.bw = S.qbox = false; S.kind = 1; S.quiz = S.bquiz = S.which = S.back = S.hit = null; load(0); };
const oneQuestion = q => ({ list: [q], at: 0, ans: null, right: 0, miss: [] });

// Do pairs with the same number, and only those, end up opposite each other?
function numbersAreRight(cells, numbers) {
  const n = facing(cells), marked = Object.keys(numbers).map(Number);
  return marked.every(a => marked.every(b => a >= b || (numbers[a] === numbers[b]) === (dotp(n[a], n[b]) === -1)));
}

// Fold rectangles [x, y, w, h] along the edges where they touch, without using the page's own folding code.
// A closed box has exactly 12 edges, each shared by exactly 2 faces.
function closes(rects) {
  const plus = (a, b, k) => a.map((v, i) => v + b[i] * k), minus = a => a.map(v => -v);
  const place = [{ at: rects[0].slice(0, 2), o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }], order = [0];
  const to3d = (m, x, y) => plus(plus(m.o, m.u, x - m.at[0]), m.v, y - m.at[1]);
  for (const i of order) rects.forEach((b, j) => {
    if (place[j]) return;
    const a = rects[i], m = place[i];
    const sharedX = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1e-6;
    const sharedY = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1e-6;
    let p;
    if (sharedY && near(a[0] + a[2], b[0])) p = { at: [b[0], b[1]], u: m.n, n: minus(m.u), v: m.v };
    else if (sharedY && near(b[0] + b[2], a[0])) p = { at: [a[0], b[1]], u: minus(m.n), n: m.u, v: m.v };
    else if (sharedX && near(a[1] + a[3], b[1])) p = { at: [b[0], b[1]], v: m.n, n: minus(m.v), u: m.u };
    else if (sharedX && near(b[1] + b[3], a[1])) p = { at: [b[0], a[1]], v: minus(m.n), n: m.v, u: m.u };
    if (p) { p.o = to3d(m, ...p.at); place[j] = p; order.push(j); }
  });
  if (order.length !== 6) return false;
  const edges = {};
  rects.forEach(([x, y, w, h], j) => {
    const corner = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(p => to3d(place[j], ...p).map(v => Math.round(v * 100)).join());
    corner.forEach((c, i) => count(edges, [c, corner[(i + 1) % 4]].sort().join('|')));
  });
  return Object.keys(edges).length === 12 && Object.values(edges).every(n => n === 2);
}
const sameSize = (a, b) => near(Math.min(a[2], a[3]), Math.min(b[2], b[3])) && near(Math.max(a[2], a[3]), Math.max(b[2], b[3]));
const pairsMatch = q => q.c.every((a, i) => q.c.every((b, j) => q.m[i] !== q.m[j] || sameSize(a, b)));

// ---------- 1. Fold
for (const box of [false, true]) check(`fold: all 11 ${box ? 'box' : 'cube'} nets, one face at a time`, fail => {
  NETS.forEach((_, i) => {
    const bad = text => fail(`net ${i}: ${text}`);
    reset(); S.box = box; load(i);
    if (!T.F[lid()].leaf) bad('another face hangs on the lid');
    const centres = new Set();
    for (let step = 0; step < 5; step++) {
      const face = turn()[step], opposite = T.F[face].opp;
      if (!placed(opposite)) {
        tap(T.F[face].ring[0]); if (isFound(face)) bad('a neighbour was accepted as the opposite face');
        tap(opposite); if (!isFound(face)) bad('the opposite face was not accepted');
      }
      next();
      const P = pose(), height = P.map(p => rot(UP, p.P)[1]);
      if (Math.max(...height) - height[T.base] > 1) bad('a face is below the floor');
      if (placed(opposite) && dotp(rot(P[face].Q, [0, 0, 1]), rot(P[opposite].Q, [0, 0, 1])) > -.99) bad('a pair does not face each other');
      centres.add(PN[0].m.map(Math.round).join());
    }
    if (centres.size > 1) bad('the picture moves between steps');
    if (S.found.length !== 3) bad('not three pairs');
    const c = pose().map(p => p.P), size = [0, 1, 2].map(k => Math.round(Math.max(...c.map(p => p[k])) - Math.min(...c.map(p => p[k])))).sort((a, b) => a - b).join();
    if (size !== (box ? '75,100,150' : '100,100,100')) bad('folded size is ' + size);
    next();
    if (S.step !== 2) bad('turning does not follow folding');
    PN.forEach((p, k) => {
      const ring = T.F[S.anchor].ring, visible = p.R.map((_, f) => f).filter(f => p.R[f].n[2] > .12).sort().join();
      if (visible !== [S.anchor, ring[(2 + k) % 4], ring[(3 + k) % 4]].sort().join()) bad('wrong faces visible after turn ' + k);
    });
    for (let k = 0; k < 6; k++) prev();
    if (S.n || S.found.length) bad('stepping back does not reach the start');
    load(i); go(2); if (S.found.length !== 3) bad('skipping to turning loses pairs');
  });
});

// ---------- 2. Rules
check('rules: numbers and crosses on every card', fail => {
  for (const q of RULES) if (!numbersAreRight(q.c, q.m)) fail('wrong numbers: ' + q.t);
  NETS.forEach((_, i) => { const g = goodNet(i); if (!numbersAreRight(g.c, g.m)) fail('wrong numbers: net ' + i); });
  for (const q of BAD) {
    if (q.c.length !== 6) fail('not six squares: ' + q.t);
    if (q.r === 'block') continue;                          // a 2 x 2 block cannot fold at all
    const n = facing(q.c).map(String), overlapping = n.map((_, i) => i).filter(i => n.indexOf(n[i]) !== n.lastIndexOf(n[i]));
    if (overlapping.join() !== q.x.join()) fail('wrong crosses: ' + q.t);
  }
  NETS.forEach((_, i) => { const b = boxNet(i); if (!closes(b.c) || !pairsMatch(b)) fail('box net does not close: ' + i); });
  for (const q of [SIZE[0], PRISM]) if (!closes(q.c)) fail('should close: ' + q.t);
  for (const q of [SIZE[1], ...BOXBAD]) if (closes(q.c)) fail('should not close: ' + q.t);
});
check('rules: a card opens its own net', fail => {
  reset(); go(3); click('#rules [data-b][data-n="6"]'); if (!S.box || S.net !== 6 || S.step !== 1) fail('box card');
  go(3); click('#rules [data-n="2"]:not([data-b])'); if (S.box || S.net !== 2 || S.step !== 1) fail('cube card');
});

// ---------- 3. Practise: does it fold?
check('cube shapes: all 35, marked correctly in every direction', fail => {
  const name = c => EIGHT.map(k => spin(c, k).map(String).sort().join(' ')).sort()[0];
  const different = new Set([...NOFOLD, ...NETS.map((_, i) => goodNet(i).c)].map(name)).size;
  if (different !== 35) fail(different + ' different shapes');
  for (const k of EIGHT) {
    NOFOLD.forEach((c, i) => {
      const s = spin(c, k), { x } = reason(s), n = facing(s).map(String);
      if (ruleOf({ ok: false, i }) === 'block') {
        const wide = j => Math.max(...x.map(f => s[f][j])) - Math.min(...x.map(f => s[f][j]));
        if (x.length !== 4 || wide(0) !== 1 || wide(1) !== 1) fail(`shape ${i}: crosses are not a 2 x 2 block`);
      } else if (!x.length || n.some((v, a) => x.includes(a) !== n.some((w, b) => a !== b && v === w))) fail(`shape ${i}: crosses are not the overlapping faces`);
    });
    NETS.forEach((_, i) => { const c = shape({ ok: true, i, k }); if (new Set(facing(c).map(String)).size !== 6 || !numbersAreRight(c, goodNet(i).m)) fail(`net ${i}, direction ${k}`); });
  }
});
check('box nets: all 54 close, and "see it fold" shows the same box', fail => {
  const name = c => EIGHT.map(k => spinBox({ c, k }).c.map(r => r.map(v => Math.round(v * 100)).join()).sort().join(' ')).sort()[0], seen = new Set;
  reset();
  for (let n = 0; n < 66; n++) {
    const g = boxGood(n); seen.add(name(g.c));
    if (!clean(g.c, g.t)) fail(`box ${n}: faces touch where they are not joined`);
    if (!pairsMatch(g) || EIGHT.some(k => !closes(spinBox({ c: g.c, k }).c))) fail(`box ${n}: does not close`);
    S.box = true; load(g.i, g.dim.map(v => v * 85));
    const flat = pose(new Set()).map((p, f) => { const [w, h] = T.F[f].s; return [(p.P[0] - w / 2) / 85, (-p.P[1] - h / 2) / 85, w / 85, h / 85]; });
    if (name(flat) !== name(g.c)) fail(`box ${n}: the fold page shows another net`);
  }
  if (seen.size !== 54) fail(seen.size + ' different nets');
});
check('wrong boxes: 2100 random ones never close, and are marked correctly', fail => {
  const kinds = {}, length = l => Math.hypot(l[2] - l[0], l[3] - l[1]); let closest = 9;
  for (const kind of ['size', 'edge', 'place']) for (let n = 0; n < 700; n++) {
    const q = { ...boxBad(kind), k: n % 8 }, b = spinBox(q); count(kinds, q.kind);
    if (q.c.length !== 6 || clash(b.c)) fail(q.kind + ': faces overlap on the page');
    if (closes(b.c)) fail(q.kind + ': this one does fold');
    if (q.kind === 'size' && sameSize(b.c[q.x[0]], b.c[q.x[1]])) fail('size: the marked faces are equal');
    if (q.kind !== 'edge' && q.kind !== 'turn') continue;
    const [u, v] = b.e.slice(1), ratio = length(u) / length(v); closest = Math.min(closest, Math.max(ratio, 1 / ratio));
    if (!near(u[0], v[0]) || !near(u[1], v[1])) fail(q.kind + ': the yellow lines do not start at one corner');
    const isEdge = l => b.c.some(([x, y, w, h]) => [[x, y, x + w, y], [x, y + h, x + w, y + h], [x, y, x, y + h], [x + w, y, x + w, y + h]].some(m => [m, [m[2], m[3], m[0], m[1]]].some(e => e.every((t, i) => near(t, l[i])))));
    if (!isEdge(u) || !isEdge(v)) fail(q.kind + ': a yellow line is not a whole edge');
  }
  if (closest < 1.4) fail('edges too similar to tell apart: ' + closest.toFixed(2));
  return JSON.stringify(kinds);
});
for (const box of [false, true]) check(`rounds: 150 ${box ? 'box' : 'cube'} rounds with random mistakes`, fail => {
  reset(); S.qbox = box; go(4); let yes = 0; const seen = new Set;
  for (let n = 0; n < 150; n++) {
    quizTap('round'); const Z = round(), first = Z.list.slice(), good = first.filter(q => q.ok).length; yes += good;
    if (first.length !== ROUND) fail('round length ' + first.length);
    if (good < 4 || good > 6) fail('unbalanced: ' + good + ' of ' + ROUND + ' fold');
    if (!box) { first.forEach(q => seen.add(q.ok + '-' + q.i)); if (new Set(first.map(q => q.ok + '-' + q.i)).size !== ROUND) fail('the same shape twice'); }
    let wrong = 0, asked = 0;
    while (Z.list[Z.at] && asked++ < 40) {
      const q = Z.list[Z.at], mistake = !q.again && Math.random() < .4; if (mistake) wrong++;
      quizTap(q.ok !== mistake ? 'yes' : 'no'); const length = Z.list.length;
      quizTap('yes'); if (Z.list.length !== length) fail('a second tap counted as an answer');
      quizTap('next');
    }
    if (Z.right !== ROUND - wrong || Z.miss.length !== wrong) fail('wrong score');
    if (asked !== ROUND + Math.min(REPEATS, wrong)) fail('wrong number of repeats');
  }
  if (!box && seen.size !== 35) fail('only ' + seen.size + ' of 35 shapes were asked');
  return 'folds: ' + Math.round(yes / 1.5 / ROUND) + '%';
});

// ---------- 3. Practise: which net?
check('which net: colours are outside and the net folds backwards', fail => {
  // By hand: a square with one neighbour on its right and one above shows them on the right and on top.
  NETS.forEach((_, i) => EIGHT.forEach(k => {
    const c = spin(goodNet(i).c, k), views = corners(c).map(String), at = (x, y) => c.findIndex(p => p[0] === x && p[1] === y);
    if (views.length !== 24) fail(`net ${i}: ${views.length} views`);
    c.forEach(([x, y], f) => {
      const top = at(x, y - 1), right = at(x + 1, y), left = at(x - 1, y);
      if (top >= 0 && right >= 0 && (!views.includes([top, f, right] + '') || views.includes([top, right, f] + ''))) fail(`net ${i}: mirrored`);
      if (top >= 0 && left >= 0 && !views.includes([top, left, f] + '')) fail(`net ${i}: mirrored`);
    });
  }));
});
check('which net: 300 rounds with exactly one right answer each time', fail => {
  reset(); S.kind = 2; go(4); const position = [0, 0, 0], nets = new Set;
  for (let n = 0; n < 300; n++) {
    quizTap('round'); const Z = S.which; let first = 0;
    if (Z.list.length !== ROUND) fail('round length ' + Z.list.length);
    for (const q of Z.list.slice()) {
      const normal = facing(q.c), on = (o, colour) => normal[o.p.indexOf(colour)], right = q.opts.filter(o => !o.bad); nets.add(q.i);
      if (right.length !== 1) { fail(right.length + ' right answers'); return; }
      position[q.opts.indexOf(right[0])]++;
      const [top, l, r] = q.v.map(c => on(right[0], c));
      if (dotp(top, l) || dotp(top, r) || dotp(l, r) || det(l, r, top) !== -1) fail('the right net does not make the cube');
      for (const o of q.opts) if (o.bad && (dotp(on(o, o.bad[0]), on(o, o.bad[1])) !== -1 || !o.bad.every(c => q.v.includes(c)))) fail('a wrong net could be right');
      if (all$('#quiz .cube polygon').map(p => p.getAttribute('fill')).join() !== q.v.map(c => COL[c][1]).join()) fail('the cube has other colours');
      const order = shuffle([0, 1, 2]); if (!q.opts[order[0]].bad) first++;
      for (const j of order) { const b = all$('.picks button')[j]; if (!b.disabled) b.click(); }
      if (!document.querySelector('.picks .yes')) fail('the right answer is not shown');
      click('[data-q=next]');
    }
    if (Z.right !== first || Z.miss.length !== ROUND - first) fail('wrong score');
  }
  if (nets.size !== 11) fail('only ' + nets.size + ' nets were used');
  return 'right answer in place 1/2/3: ' + position.join('/');
});

// ---------- links between the sections
const questions = () => JSON.stringify([S.quiz, S.bquiz, S.which]);
// Open the rule for the question on screen, check that the right card is marked, and come back.
function detour(fail, id) {
  const before = questions(), kind = S.kind, box = S.qbox, marked = () => all$('#rules .hit').map(e => e.id).join();
  click('[data-j=why]');
  if ($('rules').hidden || $('back').hidden) fail(id + ': no rules page or no way back');
  if (id === 'box' ? marked() || !$('r-box') : marked() !== 'r-' + id) fail(id + ': the wrong card is marked');
  click('[data-j=back]');
  if (questions() !== before || S.step !== 4 || S.kind !== kind || S.qbox !== box || !$('back').hidden) fail(id + ': coming back changed the question');
}
check('links: every wrong answer leads to its rule and back', fail => {
  const rules = {}; reset(); go(4);
  for (const ok of [true, false]) for (let i = 0; i < (ok ? NETS : NOFOLD).length; i++) {
    const q = { ok, i, k: i % 8 }; S.quiz = oneQuestion(q); go(4); answer(!ok);
    const id = ruleOf(q); if (!ok) count(rules, id); detour(fail, id);
    if (id !== 'corner' && id !== 'bend') continue;         // these cards say: one face has two opposites
    const n = facing(NOFOLD[i]), x = reason(NOFOLD[i]).x;
    if (n.filter(v => x.every(f => dotp(v, n[f]) === -1)).length !== 1) fail(`shape ${i}: not a face with two opposites`);
  }
  // How many of the 24 shapes belong to each card. Update this if the cards are regrouped.
  const expected = { five: 4, block: 8, cup: 5, side: 1, corner: 4, bend: 2 };
  for (const id in expected) if (rules[id] !== expected[id]) fail(`${rules[id] || 0} shapes lead to the card "${id}", not ${expected[id]}`);
  S.qbox = true;
  for (let n = 0; n < 160; n++) { const q = dealBox(['ok', 'size', 'edge', 'place'][n % 4]); S.bquiz = oneQuestion(q); go(4); answer(!q.ok); detour(fail, ruleOf(q)); }
  S.kind = 2;
  for (let n = 0; n < 40; n++) {
    newWhich(); go(4); const q = S.which.list[0];
    q.opts.forEach((o, j) => { if (o.bad) { choose(j); detour(fail, pairRule(q, o)); } });
    choose(q.opts.findIndex(o => !o.bad)); if (!document.querySelector('.picks .yes')) fail('cannot be solved after a detour');
  }
  reset(); S.quiz = oneQuestion({ ok: true, i: 4, k: 0 }); go(4); answer(true);
  if (document.querySelector('[data-j=why]')) fail('the link also shows after a right answer');
  const before = questions(); click('[data-q=fold]'); if (S.step !== 1 || S.net !== 4 || $('back').hidden) fail('see it fold');
  next(); click('[data-j=back]'); if (questions() !== before || S.step !== 4) fail('back from see it fold');
  return JSON.stringify(rules);
});
check('links: turning, tabs and practice buttons keep your place', fail => {
  const picture = () => PN.map(p => p.m.map(Math.round).join()).join();
  NETS.forEach((_, i) => {
    reset(); S.box = i % 2 === 1; load(i); go(2); tap(2); const top = S.anchor, before = picture();
    click('[data-j=rule]'); click('[data-j=back]');
    if (S.step !== 2 || S.anchor !== top || S.net !== i || picture() !== before) fail('turning changed after a look at the rules');
  });
  click('[data-j=rule]'); click('#rules [data-n="5"]'); if (S.net !== 5 || !$('back').hidden) fail('an old way back is still shown');
  reset(); load(3); next(); next(); for (const s of [3, 4, 1]) click(`[data-s="${s}"]`);
  if (S.step !== 1 || S.n !== 2 || S.net !== 3) fail('the tabs lose the fold');
  click('[data-j=skip]'); click('[data-s="3"]'); click('[data-s="1"]'); if (S.step !== 2) fail('the tabs lose the turning step');
  if (all$('#steps button').length !== 3 || all$('#steps [aria-current]').length !== 1) fail('three tabs, one of them current');
  for (const [button, kind, box] of [['which', 2, false], ['cube', 1, false], ['box', 1, true]]) {
    const press = () => { go(3); click(`[data-j=${button}]`); }, Z = () => kind === 2 ? S.which : round(); press();
    if (S.step !== 4 || S.kind !== kind || kind === 1 && S.qbox !== box) fail(button + ': opens another practice');
    Z().at = 1; press(); if (Z().at !== 1) fail(button + ': restarts an unfinished round');
    Z().at = Z().list.length; press(); if (Z().at !== 0) fail(button + ': does not start a new round');
  }
  reset(); go(4); click('[data-z="1"]'); if (!S.qbox) fail('box switch'); click('[data-k="2"]'); if (S.kind !== 2 || document.querySelector('[data-z]')) fail('question type switch');
});

// ---------- languages: go through the whole site and look for Chinese that was not translated
for (const lang of ['en', 'de']) check('language: ' + lang, fail => {
  let screens = 0; const wrong = /.{0,20}([\u3000-\u9fff\uff00-\uffef]|undefined|\{\w\}).{0,20}/;
  const look = () => {
    const page = document.body.cloneNode(true); page.querySelectorAll('script,option[value=zh]').forEach(e => e.remove());
    page.querySelectorAll('*').forEach(e => { e.removeAttribute('data-t'); e.removeAttribute('data-a'); });
    screens++; const found = page.innerHTML.match(wrong); if (found) fail(found[0]);
  };
  reset(); $('lang').value = lang; $('lang').dispatchEvent(new Event('change'));
  for (const bw of [false, true]) for (const box of [false, true]) for (const n of [0, 4, 9]) {
    S.bw = bw; S.box = box; load(n); look();
    for (let i = 0; i < 5; i++) { const f = turn()[i]; tap(T.F[f].ring[0]); look(); tap(T.F[f].opp); look(); next(); look(); }
    next(); look(); click('[data-j=rule]'); look();
  }
  const answerAndLook = (q, say) => { go(4); look(); say(); look(); const why = document.querySelector('[data-j=why]'); if (why) { why.click(); look(); click('[data-j=back]'); } quizTap('next'); look(); };
  reset(); for (const right of [true, false]) {
    for (const ok of [true, false]) (ok ? NETS : NOFOLD).forEach((_, i) => { S.quiz = oneQuestion({ ok, i, k: 0 }); answerAndLook(S.quiz, () => answer(ok === right)); });
    S.qbox = true; for (let n = 0; n < 40; n++) { const q = dealBox(['ok', 'size', 'edge', 'place'][n % 4]); S.bquiz = oneQuestion(q); answerAndLook(q, () => answer(q.ok === right)); }
    S.qbox = false;
  }
  S.quiz = oneQuestion({ ok: true, i: 3, k: 1 }); go(4); answer(true); click('[data-q=fold]'); look();
  reset(); S.kind = 2; go(4); while (S.which.list[S.which.at]) { for (const j of shuffle([0, 1, 2])) { choose(j); look(); } quizTap('next'); look(); }
  return screens + ' screens';
});

document.body.innerHTML = '<pre id="results"></pre>';
$('results').textContent = JSON.stringify(results);
