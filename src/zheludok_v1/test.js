const { ST } = require('./sim.js'), { Stomach, D } = ST;
const sets = {
  'без бамперов': [], '1 удвоитель': [['dbl', 110, 270]],
  '3 удвоителя': [['dbl', 110, 270], ['dbl', 225, 325], ['dbl', 150, 160]],
  '3 удв + 3 отб': [['dbl', 110, 270], ['dbl', 225, 325], ['dbl', 150, 160], ['bounce', 180, 345], ['bounce', 95, 210], ['bounce', 260, 170]]
};
for (const food of [1, 4]) for (const k in sets) for (const ex of ['narrow', 'mid', 'wide']) {
  const s = new Stomach(11); s.exit = ex; sets[k].forEach(b => { if (!s.addBumper(...b)) throw Error('не встал ' + b); });
  for (let i = 0; i < food; i++) s.eat(); let max = 0, half = 0, t0 = Date.now();
  while (s.t < 180 && (s.q || s.p.length)) { s.step(1 / 60); max = Math.max(max, s.p.length); for (const p of s.p) if (!isFinite(p.x) || (p.inside && Math.hypot(p.x - D.cx, p.y - D.cy) > D.R + 3)) throw Error('кусочек вылетел'); }
  if (s.st.eaten + s.st.doubled !== s.st.out + s.st.lost + s.p.length) throw Error('не сходится счёт');
  console.log(`еда x${food} | ${k} | ${ex} | x${s.mult.toFixed(2)} | вышло ${s.st.out} | рвота ${s.st.lost} | макс ${max} | ${s.t.toFixed(0)} c, осталось ${s.p.length} | счёт ${Date.now() - t0} мс`);
}
