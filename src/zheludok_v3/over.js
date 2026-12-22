const { ST } = require('./sim.js'), { Stomach, D } = ST;
const cases = [[10, {}, 'narrow', 60], [10, {}, 'wide', 50], [7, { 0: 'dbl', 2: 'dbl', 4: 'dbl' }, 'mid', 60]];
const [food, set, ex, T] = cases[+process.argv[2]];
const s = new Stomach(11); s.exit = ex; for (const i in set) s.tapSlot(+i, set[i]); for (let i = 0; i < food; i++) s.eat();
let next = 0, t0 = Date.now(); const say = m => console.log(`t${s.t.toFixed(1)} ${m} | внутри ${s.p.length} полон ${(s.fill * 100).toFixed(0)}% | в очереди ${s.q} | тошнота ${s.sick.toFixed(1)} | вышло ${s.st.out} вырвало ${s.st.lost}`);
while (s.t < T && (s.q || s.p.length) && Date.now() - t0 < 100000) {
  s.step(1 / 60);
  for (const e of s.ev) if (e.e === 'vomit') say('РВОТА, не доела ' + e.skipped); else if (e.e === 'vomitEnd') say('конец рвоты, вышло ' + e.n);
  s.ev.length = 0; if (s.t > next) { say(''); next += 5; }
  for (const p of s.p) if (!isFinite(p.x) || (!s.inTube(p) && Math.hypot(p.x - D.cx, p.y - D.cy) > D.R + 4)) throw Error('кусок вылетел ' + p.x + ',' + p.y);
}
if (s.st.eaten + s.st.doubled !== s.st.out + s.st.lost + s.p.length) throw Error('не сходится счёт');
say('итог'); console.log('счёт сошёлся,', Date.now() - t0, 'мс');
