const { ST } = require('./sim.js'), { Stomach, D } = ST;
const sets = { 'пусто': {}, '3 удв': { 0: 'dbl', 2: 'dbl', 4: 'dbl' }, '3 удв+4 отб': { 0: 'dbl', 2: 'dbl', 4: 'dbl', 1: 'bounce', 3: 'bounce', 5: 'bounce', 9: 'bounce' } };
console.log('точки', D.slots.map((s, i) => i + ':' + s.map(Math.round)).join(' '));
for (const food of [1, 4, 10]) for (const k in sets) for (const ex of ['narrow', 'mid', 'wide']) {
  const s = new Stomach(11); s.exit = ex; for (const i in sets[k]) if (s.tapSlot(+i, sets[k][i]) !== 'on') throw Error('точка');
  for (let i = 0; i < food; i++) s.eat(); let max = 0, mf = 0, v = [], skipped = 0, t0 = Date.now(), first = 0;
  while (s.t < 150 && (s.q || s.p.length)) {
    s.step(1 / 60); max = Math.max(max, s.p.length); mf = Math.max(mf, s.fill);
    for (const e of s.ev) { if (e.e === 'out' && !first) first = s.t; if (e.e === 'vomit') { skipped += e.skipped; v.push(`t${s.t.toFixed(0)} полон ${(s.fill * 100).toFixed(0)}% кусков ${s.p.length}`); } if (e.e === 'vomitEnd') v.push('вышло ' + e.n); } s.ev.length = 0;
    for (const p of s.p) if (!isFinite(p.x) || (!s.inTube(p) && Math.hypot(p.x - D.cx, p.y - D.cy) > D.R + 4)) throw Error('кусок вылетел ' + p.x + ',' + p.y);
  }
  if (s.st.eaten + s.st.doubled !== s.st.out + s.st.lost + s.p.length) throw Error('не сходится счёт');
  console.log(`еда x${food} | ${k} | ${ex} | x${s.mult.toFixed(2)} | вышло ${s.st.out} первый на ${first.toFixed(0)}с | макс ${max} (${(mf * 100).toFixed(0)}%) | ${s.t.toFixed(0)}с, осталось ${s.p.length} | рвота ${s.st.lost} [${v.slice(0, 6).join('; ')}] | ${Date.now() - t0}мс`);
}
