const { IA } = require('./sim.js'), D = require('./data.json'), assert = require('assert');
const line = (a, b) => [[a.x, a.y], [b.x, b.y]];
const run = (s, t) => { for (let i = 0; i < t * 30; i++) s.step(1 / 30); };
const vil = (s, k) => s.nodes.find(n => n.kind === 'villus' && n.sub === k);
const link = (s, a, b) => { const c = s.connect(a, b, line(a, b)); assert(c.ok, a.kind + '>' + b.kind + ': ' + c.why); return c.vein; };
function branch(s, v, to, prio) { const r = s.split(v, v.len / 2); assert(r.ok, r.why); r.node.prio = prio === undefined ? -1 : prio; link(s, r.node, to); return r.node; }

// 1. Правила
{
  const s = new IA.Sim(D, 5), p = vil(s, 'protein'), c = vil(s, 'calcium');
  assert(!s.canConnect(p, s.heart).ok); assert(!s.canConnect(s.heart, s.brain).ok);
  assert(!s.place('workshop', 150, 200).ok, 'закрыто до ступени');
  link(s, p, s.brain); link(s, c, s.brain); assert(!s.canConnect(p, s.skin).ok, 'второй выход только через разветвитель');
  run(s, 60); assert.equal(s.stage, 1, 'первая ступень со стартового желудка, got ' + JSON.stringify(s.got));
  const pv = s.outs(p)[0], sp = branch(s, pv, s.skin, 0);
  assert.equal(s.outs(sp).length, 2); s.remove(sp); assert.equal(s.outs(p).length, 1); assert.equal(s.outs(p)[0].to, s.brain);
  const w = s.place('weapon', 34, 372); assert(w.ok); s.remove(w.node); assert(s.place('weapon', 34, 372).ok);
  console.log('правила ok');
}
// 1б. Ничего не сгорает при перестройке
{
  const s = new IA.Sim(D, 5), c = vil(s, 'calcium'), all = () => s.stomach.length + s.gut.length + s.stats.waste + s.nodes.reduce((a, n) => a + n.out.length + (n.ammo || []).length + (n.hold ? 1 : 0), 0) + s.veins.reduce((a, v) => a + v.items.length, 0);
  const w = s.place('weapon', 34, 372).node, v = link(s, c, w); s.nodes.filter(n => n.sub === 'glucose' || n.sub === 'fat').forEach(n => s.remove(n));
  const n0 = all(); branch(s, v, s.brain); s.D = D; run(s, 8); const got = Object.values(s.got).reduce((a, b) => a + b, 0);
  s.outs(c).forEach(v => s.cutVein(v)); s.remove(w); assert.equal(all() + got, n0, 'потеря веществ ' + (all() + got) + ' из ' + n0); console.log('возврат ok');
}
// 2. Приоритет разветвителя
{
  const s = new IA.Sim(D, 9), c = vil(s, 'calcium'), a = s.place('weapon', 34, 372).node, b = s.place('weapon', 366, 372).node;
  const v = link(s, c, a), sp = branch(s, v, b, 0); let first = null;
  for (let i = 0; i < 1800; i++) { s.step(1 / 30); if (!first && b.ammo.length) first = a.ammo.length; }
  assert.equal(first, 3, 'второй получает только излишек, first=' + first); console.log('приоритет ok');
}
// 3. Боты: сколько волн проживёт
function bot(kind, seed) {
  const s = new IA.Sim(D, seed), log = []; let built = 0;
  if (kind !== 'none') {
    const p = vil(s, 'protein'), c = vil(s, 'calcium'), w = s.place('weapon', 366, 372).node;
    const cv = link(s, c, s.brain); branch(s, cv, w); const pv = link(s, p, s.brain); branch(s, pv, s.skin);
  }
  for (let w = 0; w < 25 && s.mode !== 'dead'; w++) {
    run(s, 25);
    if (kind === 'full' && s.unlocked.includes('workshop') && !built) {
      built = 1; const p = vil(s, 'protein'), c = vil(s, 'calcium');
      [p, c].forEach(n => s.outs(n).forEach(v => s.cutVein(v)));
      const m = s.place('workshop', 150, 330); assert(m.ok, m.why);
      const w1 = s.hands[1].node, w2 = s.place('weapon', 34, 372).node;
      link(s, c, m.node); branch(s, link(s, p, m.node), s.skin);
      const o = link(s, m.node, w1); branch(s, o, w2);
      const v3 = s.place('villus', 200, 536); assert(v3.ok, v3.why); v3.node.sub = 'protein'; link(s, v3.node, s.brain);
    }
    const t0 = s.t; s.startWave(); while (s.mode === 'fight') s.step(1 / 30);
    log.push(Math.round(s.t - t0) + 'с/' + Math.round(s.hp));
    if (s.mode === 'feast') { let f = s.stomachFree(), ids = []; s.corpses.forEach(c => { if (c.size <= f) { f -= c.size; ids.push(c.id); } }); assert(s.eat(ids)); }
  }
  return { w: s.wave, stage: s.stage, log: log.join(' '), st: JSON.stringify(s.stats) };
}
for (const k of ['none', 'simple', 'full']) for (const seed of [3, 77]) { const r = bot(k, seed); console.log(k, seed, 'волна', r.w, 'ступень', r.stage, '|', r.log, '|', r.st); }
