const { ST } = require('./sim.js'), { Stomach, D } = ST, assert = require('assert');
function run(o) {
  const s = new Stomach(o.seed || 11); s.exit = o.exit || 'mid'; const old = D.jackpot; if (o.jack !== undefined) D.jackpot = o.jack;
  for (const i in o.set) assert.equal(s.tapSlot(+i, o.set[i]), 'on'); for (let i = 0; i < o.food; i++) s.eat();
  const fires = {}, r = { dbl: 0, jack: 0, grow: 0, vomit: 0, maxFill: 0, maxP: 0, minGap: {} }, val = { out: 0 }; let t0 = Date.now(), prev = new Map();
  while (s.t < (o.T || 90) && (s.q || s.p.length) && Date.now() - t0 < 45000) {
    const before = s.b.map(b => b ? b.cd : 0); s.step(1 / 60);
    s.b.forEach((b, i) => { if (b && b.cd > before[i]) { const k = b.kind; if (fires[i] !== undefined) r.minGap[k] = Math.min(r.minGap[k] || 1e9, s.t - fires[i]); fires[i] = s.t; } });
    for (const e of s.ev) { if (r[e.e] !== undefined) r[e.e]++; if (e.e === 'out') val.out += D.val[e.p.tier]; } s.ev.length = 0;
    r.maxFill = Math.max(r.maxFill, s.fill); r.maxP = Math.max(r.maxP, s.p.length);
    for (const p of s.p) { assert(isFinite(p.x) && isFinite(p.y)); assert(p.tier >= 0 && p.tier <= 2); assert(s.inTube(p) || Math.hypot(p.x - D.cx, p.y - D.cy) < D.R + 6, 'вылетел ' + p.x + ',' + p.y); }
  }
  assert.equal(s.st.eaten + s.st.born, s.st.out + s.st.lost + s.p.length, 'счёт кусков');
  if (!s.st.lost) assert.equal(s.st.food + s.st.added, val.out + s.p.reduce((a, p) => a + D.val[p.tier], 0), 'счёт еды');
  D.jackpot = old; r.gap = JSON.stringify(r.minGap); delete r.minGap;
  console.log(o.name, '| x' + s.mult.toFixed(2), 't' + s.t.toFixed(0), 'ост', s.p.length, 'вышло', s.st.out, 'вырвало', s.st.lost, JSON.stringify(r), Date.now() - t0 + 'мс'); return { s, r };
}
const dbl3 = { 0: 'dbl', 2: 'dbl', 4: 'dbl' };
run({ name: 'пусто x3', food: 3, set: {} });
run({ name: '3 удв x3 узкий', food: 3, set: dbl3, exit: 'narrow' });
run({ name: '3 удв x3 средний', food: 3, set: dbl3 });
run({ name: '3 удв+4 отб x3 средний', food: 3, set: { ...dbl3, 1: 'bounce', 3: 'bounce', 5: 'bounce', 9: 'bounce' } });
run({ name: '3 удв+2 увел x3 средний', food: 3, set: { ...dbl3, 1: 'grow', 3: 'grow' } });
const j = run({ name: 'джекпот всегда', food: 2, set: dbl3, jack: 1 }); assert(j.r.jack > 0 && j.r.dbl === 0 && j.s.st.born === j.r.jack * 3);
run({ name: 'обжорство x14 узкий', food: 14, set: { ...dbl3, 1: 'grow', 3: 'grow' }, exit: 'narrow', T: 80 });
// снять и поставить бампер - кулдаун остаётся
{ const s = new Stomach(3); s.tapSlot(2, 'dbl'); s.b[2].cd = 4; s.tapSlot(2, 'dbl'); s.tapSlot(5, 'dbl'); assert(s.b[5].cd === 4); s.tapSlot(5, 'bounce'); s.step(0.5); s.tapSlot(6, 'dbl'); assert(s.b[6].cd > 3 && s.b[6].cd < 4); console.log('кулдаун не сбросить: ок'); }
// увеличитель не тратится на большой кусок
{ const s = new Stomach(3); s.tapSlot(2, 'grow'); const b = s.b[2], p = s.piece(b.x + 20, b.y, -60, 0, 2); p.y = b.y; s.p.push(p); s.st.eaten = 1; for (let i = 0; i < 60; i++) s.step(1 / 60); assert(b.cd === 0 && p.tier === 2);
  const q = s.piece(b.x + 20, b.y, -60, 0, 0); s.p = [q]; for (let i = 0; i < 60; i++) s.step(1 / 60); assert(q.tier === 1 && b.cd > 18); console.log('увеличитель: ок'); }
