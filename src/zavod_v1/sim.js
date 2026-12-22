// Правила завода и боя. Ни рисования, ни кнопок: этот файл потом переводится в GDScript.
(function (root) {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function pathLen(p) { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; }
  function pointAt(p, d) {
    for (let i = 1; i < p.length; i++) {
      const s = dist(p[i - 1], p[i]);
      if (d <= s || i === p.length - 1) {
        const k = s ? Math.min(1, Math.max(0, d / s)) : 0;
        return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
      }
      d -= s;
    }
    return p[0];
  }
  function nearest(p, x, y) {
    let best = { d: 1e9, at: 0 }, acc = 0;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], s = dist(a, b) || 1e-6;
      let k = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (s * s);
      k = Math.max(0, Math.min(1, k));
      const q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], d = dist(q, [x, y]);
      if (d < best.d) best = { d, at: acc + s * k, x: q[0], y: q[1] };
      acc += s;
    }
    return best;
  }
  function cut(p, d) {
    const m = pointAt(p, d), a = [], b = []; let acc = 0;
    p.forEach((q, i) => { if (i) acc += dist(p[i - 1], q); (acc < d ? a : b).push(q); });
    a.push(m); b.unshift(m.slice());
    return [a, b];
  }

  class Sim {
    constructor(D, seed) {
      this.D = D; this.seed = seed || 1; this.nid = 1; this.t = 0;
      this.nodes = []; this.veins = []; this.gut = []; this.ev = [];
      this.unlocked = D.startUnlocked.slice(); this.stage = 0; this.got = {};
      this.bpm = D.heart.bpmMax; this.phase = 0; this.beats = 0;
      this.hp = D.skin.hp; this.wave = 0; this.mode = 'build';
      this.enemies = []; this.queue = []; this.corpses = []; this.spawnT = 0; this.fistT = 0;
      this.stats = { kills: 0, shots: 0, waste: 0, caught: 0, made: 0 };
      this.gutLen = pathLen(D.gut.pts); this.stT = 0;
      this.brain = this.add('brain', 200, 44, 26); this.heart = this.add('heart', 238, 176, 25);
      this.skin = this.add('skin', 104, 268, 17); this.stomachNode = this.add('stomach', 250, 300, 32);
      this.hands = [{ x: 34, y: 372, r: 27 }, { x: 366, y: 372, r: 27 }];
      this.heart.in.fat = 6; this.brain.in.glucose = 6;
      this.stomach = []; for (const k in D.stomach.start) for (let i = 0; i < D.stomach.start[k]; i++) this.stomach.push(k);
      this.shuffle(this.stomach);
      const v = {};
      [['glucose', 205], ['fat', 135], ['protein', 330], ['calcium', 405]].forEach(([s, at]) => { v[s] = this.addVillus(at, s); });
      this.connect(v.glucose, this.brain, [[v.glucose.x, v.glucose.y], [158, 330], [150, 200], [165, 90], [200, 44]]);
      this.connect(v.fat, this.heart, [[v.fat.x, v.fat.y], [200, 340], [196, 250], [238, 176]]);
    }
    rnd() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
    add(kind, x, y, r) {
      const n = { id: this.nid++, kind, x, y, r, in: {}, out: [], t: 0, state: 'idle' };
      this.nodes.push(n); return n;
    }
    addVillus(at, sub) {
      const p = pointAt(this.D.gut.pts, at), a = pointAt(this.D.gut.pts, Math.max(0, at - 1)), b = pointAt(this.D.gut.pts, Math.min(this.gutLen, at + 1));
      const horiz = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
      const n = this.add('villus', horiz ? p[0] : p[0] + (p[0] > 200 ? -23 : 23), horiz ? p[1] - 24 : p[1], this.D.organs.villus.r);
      n.at = at; n.sub = sub; return n;
    }
    inBody(x, y, r) { return x - r > 78 && x + r < 322 && y - r > 118 && y + r < 384; }
    // Можно ли поставить постройку; возвращает {ok, why, x, y}
    canPlace(kind, x, y) {
      const D = this.D;
      if (kind === 'villus') {
        const q = nearest(D.gut.pts, x, y);
        if (q.d > 40) return { ok: false, why: 'Ворсинка ставится на кишечник' };
        if (q.at < 60 || q.at > this.gutLen - 12) return { ok: false, why: 'Слишком близко к краю кишечника' };
        if (this.nodes.some(n => n.kind === 'villus' && Math.abs(n.at - q.at) < D.villus.minGap)) return { ok: false, why: 'Тут уже есть ворсинка' };
        return { ok: true, at: q.at, x: q.x, y: q.y };
      }
      if (kind === 'weapon') {
        const h = this.hands.find(h => Math.hypot(h.x - x, h.y - y) < 48);
        if (!h) return { ok: false, why: 'Боевой орган ставится в кисть' };
        if (h.node) return { ok: false, why: 'Кисть уже занята' };
        return { ok: true, hand: h, x: h.x, y: h.y };
      }
      const r = D.organs[kind].r;
      if (!this.inBody(x, y, r)) return { ok: false, why: 'Орган должен влезть в туловище' };
      if (this.nodes.some(n => Math.hypot(n.x - x, n.y - y) < n.r + r + 3)) return { ok: false, why: 'Не влезает, мешает соседний орган' };
      if (nearest(this.D.gut.pts, x, y).d < r + 7) return { ok: false, why: 'Тут проходит кишечник' };
      return { ok: true, x, y };
    }
    place(kind, x, y) {
      if (!this.unlocked.includes(kind)) return { ok: false, why: 'Мозг это ещё не придумал' };
      const c = this.canPlace(kind, x, y); if (!c.ok) return c;
      if (kind === 'villus') c.node = this.addVillus(c.at, 'glucose');
      else {
        c.node = this.add(kind, c.x, c.y, this.D.organs[kind].r); c.node.ammo = [];
        if (c.hand) { c.hand.node = c.node; c.node.hand = c.hand; }
      }
      return c;
    }
    outs(n) { return this.veins.filter(v => v.from === n); }
    maxOuts(n) { return n.kind === 'splitter' ? 2 : (n.kind === 'villus' || this.isCrafter(n)) ? 1 : 0; }
    isCrafter(n) { return !!(this.D.organs[n.kind] && this.D.organs[n.kind].recipe); }
    isNew(n) { return n.kind !== 'villus' && !!this.D.organs[n.kind]; }
    source(n) { while (n.kind === 'splitter') { const v = this.veins.find(v => v.to === n); if (!v) return null; n = v.from; } return n; }
    typeOf(n) { const s = this.source(n); return !s ? null : s.kind === 'villus' ? s.sub : this.isCrafter(s) ? this.D.organs[s.kind].makes : null; }
    // Ест ли орган такое вещество вообще (сейчас или на следующих ступенях)
    eats(n, s) {
      if (n.kind === 'brain') return s === 'glucose' || this.D.stages.slice(this.stage).some(g => g.need[s]);
      if (n.kind === 'heart') return s === 'fat';
      if (n.kind === 'skin') return s === 'protein';
      if (n.kind === 'weapon') return !!this.D.ammo[s];
      if (this.isCrafter(n)) return !!this.D.organs[n.kind].recipe[s];
      return false;
    }
    ends(n) { return this.outs(n).reduce((a, v) => a.concat(v.to.kind === 'splitter' ? this.ends(v.to) : [v.to]), []); }
    setSub(n, s) {
      if (n.sub === s) return false; const bad = this.ends(n).some(e => !this.eats(e, s));
      n.out.forEach(k => this.refund(k)); n.sub = s; n.out = []; if (bad) this.outs(n).forEach(v => this.cutVein(v)); return bad;
    }
    canConnect(a, b) {
      if (a === b) return { ok: false };
      const m = this.maxOuts(a); if (!m) return { ok: false, why: 'Из этого органа ничего не выходит' };
      if (this.outs(a).length >= m) return { ok: false, why: a.kind === 'splitter' ? 'У разветвителя два выхода, оба заняты' : 'Отсюда уже идёт жила. Нажми на жилу и поставь разветвитель' };
      if (b.kind === 'splitter') return { ok: false, why: 'У разветвителя один вход, и он занят' };
      const s = this.typeOf(a);
      if (!this.eats(b, s)) return { ok: false, why: 'Сюда не подходит: ' + this.D.subs[s].name.toLowerCase() };
      if (this.veins.some(v => v.to === b && this.source(v.from) === this.source(a))) return { ok: false, why: 'Эта жила сюда уже идёт' };
      return { ok: true };
    }
    connect(a, b, pts) {
      const c = this.canConnect(a, b); if (!c.ok) return c;
      c.vein = { id: this.nid++, from: a, to: b, pts, len: pathLen(pts), items: [], jam: false };
      this.veins.push(c.vein); return c;
    }
    split(v, at) {
      if (v.len < 60) return { ok: false, why: 'Жила слишком короткая для разветвителя' };
      at = Math.max(28, Math.min(v.len - 28, at));
      const [p1, p2] = cut(v.pts, at), q = pointAt(v.pts, at), n = this.add('splitter', q[0], q[1], 10);
      n.prio = -1; n.flip = 0; n.hold = null;
      const v2 = { id: this.nid++, from: n, to: v.to, pts: p2, len: pathLen(p2), items: [], jam: false };
      v2.items = v.items.filter(i => i.d > at).map(i => ({ s: i.s, d: i.d - at }));
      v.items = v.items.filter(i => i.d <= at); v.to = n; v.pts = p1; v.len = pathLen(p1);
      this.veins.push(v2); return { ok: true, node: n };
    }
    // Правило «всё в рот»: содержимое убранных жил и органов возвращается в желудок
    refund(s) {
      const O = Object.values(this.D.organs).find(o => o.makes === s);
      if (O) { for (const k in O.recipe) for (let i = 0; i < O.recipe[k]; i++) this.stomach.push(k); } else this.stomach.push(s);
    }
    cutVein(v) {
      (v.items || []).forEach(i => this.refund(i.s)); v.items = [];
      this.veins = this.veins.filter(x => x !== v);
      if (v.to.kind === 'splitter') this.remove(v.to, true);
      if (v.from.kind === 'splitter' && !this.outs(v.from).length) this.cutVein(this.veins.find(x => x.to === v.from) || { to: {}, from: {} });
    }
    remove(n, hard) {
      if (n.kind === 'splitter' && !hard) { // убрать разветвитель, первую жилу срастить
        const i = this.veins.find(v => v.to === n), o = this.outs(n);
        o.slice(1).forEach(v => this.cutVein(v));
        if (i && o[0]) {
          i.items = o[0].items.map(k => ({ s: k.s, d: k.d + i.len })).concat(i.items);
          i.pts = i.pts.concat(o[0].pts.slice(1)); i.len = pathLen(i.pts); i.to = o[0].to;
          this.veins = this.veins.filter(v => v !== o[0]);
        }
      } else {
        this.veins.filter(v => v.from === n || v.to === n).forEach(v => { if (this.veins.includes(v)) this.cutVein(v); });
      }
      if (n.hand) n.hand.node = null;
      for (const k in n.in) for (let i = 0; i < n.in[k]; i++) this.refund(k);
      n.out.concat(n.ammo || [], n.hold ? [n.hold] : [], n.busy ? [this.D.organs[n.kind].makes] : []).forEach(k => this.refund(k));
      this.nodes = this.nodes.filter(x => x !== n);
    }
    // Принимает ли орган вещество прямо сейчас
    accept(n, s, put) {
      const D = this.D, inn = n.in;
      const buf = (cap) => { if ((inn[s] || 0) >= cap) return false; if (put) inn[s] = (inn[s] || 0) + 1; return true; };
      if (n.kind === 'splitter') { if (n.hold) return false; if (put) n.hold = s; return true; }
      if (n.kind === 'brain') {
        if (s === 'glucose' && buf(D.brain.cap)) return true;
        const g = D.stages[this.stage]; if (!g || !g.need[s] || (this.got[s] || 0) >= g.need[s]) return false;
        if (put) { this.got[s] = (this.got[s] || 0) + 1; this.checkStage(); } return true;
      }
      if (n.kind === 'heart') return s === 'fat' && buf(D.heart.cap);
      if (n.kind === 'skin') return s === 'protein' && buf(D.skin.cap);
      if (n.kind === 'weapon') { if (!D.ammo[s] || n.ammo.length >= D.organs.weapon.ammo) return false; if (put) n.ammo.push(s); return true; }
      if (this.isCrafter(n)) return !!D.organs[n.kind].recipe[s] && buf(D.organs[n.kind].cap);
      return false;
    }
    checkStage() {
      const g = this.D.stages[this.stage]; if (Object.keys(g.need).some(k => (this.got[k] || 0) < g.need[k])) return;
      this.unlocked.push(g.opens); this.stage++; this.got = {}; this.ev.push({ e: 'stage', opens: g.opens });
    }
    room(v) { return !v.items.length || v.items[v.items.length - 1].d >= this.D.vein.gap; }
    startWave() {
      if (this.mode !== 'build') return;
      const W = this.D.waves, i = this.wave++; let q = W[Math.min(i, W.length - 1)].slice();
      for (let k = W.length; k <= i; k++) q.push(['guard', 'soldier', 'tech'][k % 3]);
      this.queue = q; this.spawnT = 0.4; this.mode = 'fight'; this.corpses = [];
    }
    wanted(s) {
      const cap = this.D.villus.cap; let room = 0;
      for (const n of this.nodes) if (n.kind === 'villus' && n.sub === s) room += cap - n.out.length;
      return room > this.gut.filter(g => g.s === s).length;
    }
    stomachFree() { return this.D.stomach.cap - this.stomach.length; }
    eat(ids) {
      if (this.mode !== 'feast') return;
      let add = []; this.corpses.filter(c => ids.includes(c.id)).forEach(c => { for (const k in c.body) for (let i = 0; i < c.body[k]; i++) add.push(k); });
      if (add.length > this.stomachFree()) return false;
      this.stomach = this.stomach.concat(add); this.shuffle(this.stomach); this.corpses = []; this.mode = 'build'; return true;
    }
    step(dt) {
      if (this.mode === 'dead') return;
      const D = this.D; this.t += dt;
      // сердце
      const H = this.heart; H.t += dt;
      if (H.t > D.heart.burn && this.mode === 'fight') { H.t = 0; if (H.in.fat > 0) H.in.fat--; }
      const want = D.heart.bpmMin + (D.heart.bpmMax - D.heart.bpmMin) * Math.min(1, (H.in.fat || 0) / 3);
      this.bpm += (want - this.bpm) * Math.min(1, dt * 0.8); H.state = H.in.fat ? 'work' : 'hungry';
      this.phase += dt * this.bpm / 60; if (this.phase >= 1) { this.phase -= 1; this.beats++; this.ev.push({ e: 'beat' }); }
      const mv = D.vein.speed * (this.bpm / D.heart.bpmMax) * (this.phase < 0.35 ? 2.67 : 0.1) * dt;
      // мозг
      const B = this.brain; B.t += dt; if (B.t > D.brain.burn && this.mode === 'fight') { B.t = 0; if (B.in.glucose > 0) B.in.glucose--; }
      B.state = B.in.glucose ? 'work' : 'hungry';
      // кожа
      const S = this.skin; S.state = 'idle';
      if (S.in.protein && this.hp < D.skin.hp) { S.state = 'work'; S.t += dt; if (S.t > D.skin.time) { S.t = 0; S.in.protein--; this.hp = Math.min(D.skin.hp, this.hp + D.skin.heal); this.ev.push({ e: 'heal' }); } }
      // желудок и кишечник
      this.stT += dt; if (this.stT > D.stomach.every && this.stomach.length) {
        let i = this.stomach.length - 1;
        if (this.mode !== 'fight') while (i >= 0 && !this.wanted(this.stomach[i])) i--;
        if (i >= 0) { this.stT = 0; this.gut.push({ s: this.stomach.splice(i, 1)[0], d: 0, id: this.nid++ }); }
      }
      this.gut.forEach(g => { g.d += D.gut.speed * dt; });
      // постройки
      for (const n of this.nodes) {
        if (n.kind === 'villus') {
          n.t -= dt; n.state = n.out.length >= D.villus.cap ? 'jam' : n.out.length ? 'work' : 'idle';
          if (n.t <= 0 && n.out.length < D.villus.cap) {
            const g = this.gut.find(g => !g.got && g.s === n.sub && Math.abs(g.d - n.at) < D.villus.reach);
            if (g) { g.got = true; n.t = D.villus.time; n.out.push(g.s); n.grab = 0.25; this.stats.caught++; this.ev.push({ e: 'catch', n }); }
          }
          if (n.grab > 0) n.grab -= dt;
        } else if (this.isCrafter(n)) {
          const O = D.organs[n.kind], R = O.recipe;
          if (n.busy) { n.state = 'work'; n.t += dt; if (n.t >= O.time) { n.busy = false; n.t = 0; n.out.push(O.makes); this.stats.made++; this.ev.push({ e: 'made', n }); } }
          else if (n.out.length >= O.out) n.state = 'jam';
          else if (Object.keys(R).every(k => (n.in[k] || 0) >= R[k])) { for (const k in R) n.in[k] -= R[k]; n.busy = true; n.t = 0; }
          else n.state = 'hungry';
        } else if (n.kind === 'splitter' && n.hold) {
          const o = this.outs(n); let ord = o.length < 2 ? o : n.prio >= 0 ? [o[n.prio], o[1 - n.prio]] : [o[n.flip], o[1 - n.flip]];
          const v = ord.find(v => this.room(v)); if (v) { v.items.push({ s: n.hold, d: 0 }); n.hold = null; n.flip = 1 - n.flip; }
        }
        if (n.out.length) { const v = this.outs(n)[0]; if (v && this.room(v)) v.items.push({ s: n.out.shift(), d: 0 }); }
      }
      this.gut = this.gut.filter(g => { if (g.d > this.gutLen) { this.stats.waste++; return false; } return !g.got; });
      // жилы
      for (const v of this.veins) {
        let lim = v.len; v.jam = false;
        for (let i = 0; i < v.items.length; i++) {
          const it = v.items[i]; it.d = Math.min(it.d + mv, Math.max(it.d, lim));
          if (i === 0 && it.d >= v.len - 0.01) {
            if (this.accept(v.to, it.s, true)) { v.items.shift(); i--; this.ev.push({ e: 'arrive', n: v.to, s: it.s }); continue; }
            v.jam = true;
          }
          lim = it.d - D.vein.gap;
        }
      }
      if (this.mode === 'fight') this.fight(dt); else for (const h of this.hands) if (h.node) h.node.state = h.node.ammo.length ? 'work' : 'hungry';
    }
    hit(e, d) { e.hp -= d; e.flash = 0.12; }
    fight(dt) {
      const D = this.D, hpK = Math.pow(D.waveGrow.hp, this.wave - 1), dmgK = Math.pow(D.waveGrow.dmg, this.wave - 1);
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.queue.length) {
        const k = this.queue.shift(), E = D.enemies[k]; this.spawnT = D.spawnEvery;
        this.enemies.push({ id: this.nid++, kind: k, x: 415, hp: E.hp * hpK, max: E.hp * hpK, t: 0.5, dot: 0 });
      }
      const HX = 60;
      for (const e of this.enemies) {
        const E = D.enemies[e.kind]; if (e.flash > 0) e.flash -= dt;
        if (e.dot > 0) { e.dot -= dt; e.hp -= D.ammo.poison.dot * dt; }
        if (e.x - HX > E.range) e.x -= E.speed * dt;
        else { e.t -= dt; if (e.t <= 0) { e.t = E.time; this.hp -= E.dmg * dmgK; this.ev.push({ e: 'hurt', from: e.x, far: E.range > 60 }); } }
      }
      const near = () => this.enemies.filter(e => e.hp > 0).sort((a, b) => a.x - b.x)[0];
      this.fistT -= dt; let e = near();
      if (e && this.fistT <= 0 && e.x - HX < D.fist.range) { this.fistT = D.fist.time * (this.brain.in.glucose ? 1 : D.fist.hungry); this.hit(e, D.fist.dmg); this.ev.push({ e: 'punch' }); }
      // стрелка-солдата без патронов героиня достаёт сама: подходит рывком
      if (e && this.fistT <= -1.2 && D.enemies[e.kind].range > 60 && e.x - HX <= D.enemies[e.kind].range) { this.fistT = D.fist.time * 2; this.hit(e, D.fist.dmg * 1.5); this.ev.push({ e: 'dash', x: e.x }); }
      for (const h of this.hands) {
        const n = h.node; if (!n) continue; n.t -= dt; n.state = n.ammo.length ? 'work' : 'hungry'; e = near();
        if (n.t <= 0 && n.ammo.length && e && e.x < 395) {
          const s = n.ammo.shift(), A = D.ammo[s]; n.t = D.organs.weapon.time; this.stats.shots++;
          (A.all ? this.enemies : [e]).forEach(q => { this.hit(q, A.dmg); if (A.dot) q.dot = A.dotTime; });
          this.ev.push({ e: 'shot', s, x: e.x, all: !!A.all, n });
        }
      }
      this.enemies = this.enemies.filter(e => {
        if (e.hp > 0) return true; this.stats.kills++; const b = {}, src = D.enemies[e.kind].body;
        for (const k in src) b[k] = Math.max(1, src[k] + Math.floor(this.rnd() * 3) - 1);
        this.corpses.push({ id: e.id, kind: e.kind, x: e.x, body: b, size: Object.values(b).reduce((a, c) => a + c, 0) });
        this.ev.push({ e: 'kill', x: e.x }); return false;
      });
      if (this.hp <= 0) { this.hp = 0; this.mode = 'dead'; this.ev.push({ e: 'dead' }); }
      else if (!this.enemies.length && !this.queue.length) { this.mode = 'feast'; this.ev.push({ e: 'win' }); }
    }
  }
  root.IA = { Sim, pathLen, pointAt, nearest };
})(typeof module !== 'undefined' ? module.exports : window);
