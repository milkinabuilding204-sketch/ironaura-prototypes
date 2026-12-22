// Правила желудка v2: кисель, крупные куски, точки под бамперы, настоящее переполнение.
// Без рисования и кнопок, потом переводится в GDScript.
(function (root) {
  const D = {
    cx: 200, cy: 236, R: 150, hub: 12, arms: 3, armLen: 0.93, lap: 7.5,
    rMax: 17, sizes: [7.5, 11, 15.5], mix: [0.4, 0.35, 0.25], val: [1, 2, 3], portion: 8, maxP: 240, jackpot: 0.02,
    drag: 3.2, settle: 34, swirl: 0.3,              // кисель: вязкость, скорость оседания, закрутка
    inX: 118, tube: 22, swallow: 105,               // пищевод: где, полуширина, скорость глотка
    exitAng: 0.72, exits: { narrow: { n: 1, half: 0.13 }, mid: { n: 3, half: 0.19 }, wide: { n: 99, half: 0.27 } },
    sickTime: 2.5, vomitPart: 0.35, vomitMax: 3,
    bumpers: { dbl: { r: 14, max: 3, kick: 330, cool: 5 }, bounce: { r: 14, max: 4, kick: 560, cool: 0 }, grow: { r: 14, max: 2, kick: 330, cool: 20 } },
    slots: []
  };
  for (let i = 0; i < 8; i++) { const a = D.exitAng + Math.PI / 8 + i * Math.PI / 4; D.slots.push([D.cx + Math.cos(a) * 100, D.cy + Math.sin(a) * 100]); }
  for (let i = 0; i < 4; i++) { const a = D.exitAng + i * Math.PI / 2; D.slots.push([D.cx + Math.cos(a) * 52, D.cy + Math.sin(a) * 52]); }
  D.mouthY = D.cy - Math.sqrt(D.R * D.R - (D.inX - D.cx) ** 2);

  class Stomach {
    constructor(seed) {
      this.D = D; this.seed = seed || 7; this.t = 0; this.ang = 0.3; this.p = []; this.b = D.slots.map(() => null); this.q = 0;
      this.exit = 'mid'; this.left = 0; this.sick = 0; this.vom = 0; this.ev = []; this.outT = []; this.nid = 1; this.cool = { dbl: [], bounce: [], grow: [] };
      this.st = { eaten: 0, born: 0, out: 0, lost: 0, food: 0, added: 0, jack: 0 };
    }
    rnd() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
    eat() { this.q += D.portion; }
    get mult() { return this.st.food ? (this.st.food + this.st.added) / this.st.food : 1; }
    get rate() { return this.outT.length / 5; }
    get fill() { return this.p.reduce((a, p) => a + p.r * p.r, 0) / (D.R * D.R * 0.86); }
    count(kind) { return this.b.filter(b => b && b.kind === kind).length; }
    // Нажатие на точку: пусто - ставим, тот же бампер - убираем, другой - меняем
    tapSlot(i, kind) {
      const b = this.b[i]; if (b && b.kind === kind) { this.cool[kind].push(b.cd); this.b[i] = null; return 'off'; }
      if (this.count(kind) >= D.bumpers[kind].max) return 'max';
      if (b) this.cool[b.kind].push(b.cd); // перезарядку нельзя сбросить, сняв и поставив бампер заново
      this.b[i] = { id: this.nid++, kind, x: D.slots[i][0], y: D.slots[i][1], hit: 0.25, cd: this.cool[kind].pop() || 0 }; return 'on';
    }
    radius(tier) { return D.sizes[tier] * (0.92 + this.rnd() * 0.16); }
    piece(x, y, vx, vy, tier) { const r = this.radius(tier); return { id: this.nid++, x, y, vx, vy, r, size: r, tier, hot: false, glow: 0, cd: 0, rot: this.rnd() * 6.28, spin: this.rnd() * 1.2 - 0.6, form: Math.floor(this.rnd() * 1e6) }; }
    inTube(p) { return p.y < D.mouthY + 22 && Math.abs(p.x - D.inX) <= D.tube - p.r + 4; }
    step(dt) { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) this.sub(dt / n); }
    sub(dt) {
      const w = 2 * Math.PI / D.lap, P = this.p, V = this.vom > 0; this.t += dt;
      // глоток: следующий кусок входит, когда сверху пищевода есть место
      if (this.q > 0 && !V && P.length < D.maxP && !P.some(p => p.y < p.r + 4 && Math.abs(p.x - D.inX) < 40)) {
        const z = this.rnd(), tier = z < D.mix[0] ? 0 : z < D.mix[0] + D.mix[1] ? 1 : 2, p = this.piece(D.inX + this.rnd() * 4 - 2, 0, 0, D.swallow, tier); p.y = -p.r;
        this.q--; this.st.eaten++; this.st.food += D.val[tier]; P.push(p);
      }
      const step = 2 * Math.PI / D.arms, before = Math.floor((this.ang - D.exitAng) / step); this.ang -= w * dt * (V ? 0.15 : 1);
      if (Math.floor((this.ang - D.exitAng) / step) !== before) this.left = D.exits[this.exit].n;
      const E = D.exits[this.exit], L = D.R * D.armLen, born = []; let stuck = false;
      for (const p of P) {
        if (p.r < p.size) p.r = Math.min(p.size, p.r + p.size * 0.9 * dt); // новый кусок вырастает
        if (p.glow > 0) p.glow -= dt; if (p.cd > 0) p.cd -= dt; p.rot += p.spin * dt;
        const tube = this.inTube(p) && p.y < D.mouthY; let ux, uy, k = D.drag;
        if (V) {
          k = 9; if (this.inTube(p)) { ux = (D.inX - p.x) * 5; uy = -330; }
          else { const dx = D.inX - p.x, dy = D.mouthY - 4 - p.y, d = Math.hypot(dx, dy) || 1, s = 300 * Math.max(0, 1 - d / 250); ux = dx / d * s; uy = dy / d * s; }
        } else if (tube) { k = 8; ux = 0; uy = D.swallow; if (Math.hypot(p.vx, p.vy) < 26) p.wait = (p.wait || 0) + dt; else p.wait = 0; if (p.wait > 0.4) stuck = true; }
        else { p.wait = 0; ux = (p.y - D.cy) * w * D.swirl + Math.sin(this.t * 1.3 + p.id) * 5; uy = -(p.x - D.cx) * w * D.swirl + D.settle * (0.6 + 0.4 * p.size / 15) + Math.cos(this.t * 1.7 + p.id * 2) * 4; }
        const f = Math.min(1, k * dt); p.vx += (ux - p.vx) * f; p.vy += (uy - p.vy) * f; p.x += p.vx * dt; p.y += p.vy * dt;
        // реснички мягкие: гонят кусок, но если его зажало, перегибаются через него
        if (!V && !tube) for (let q = 0; q < D.arms; q++) {
          const a = this.ang + q * step, cx = Math.cos(a), cy = Math.sin(a), nx = cy, ny = -cx, X = p.x - D.cx, Y = p.y - D.cy, al = X * cx + Y * cy;
          if (al < 4 || al > L + p.r * 0.4) continue; const s = X * nx + Y * ny, vn = p.vx * nx + p.vy * ny, va = w * al, m = p.r + 2;
          if (s > -p.r * 0.5 && s < m) { const c = (m - s) * 0.12; p.x += nx * c; p.y += ny * c; if (vn < va) { p.vx += nx * (va - vn); p.vy += ny * (va - vn); } }
        }
      }
      // куски расталкивают друг друга
      P.sort((a, b) => a.x - b.x);
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i < P.length; i++) {
          const a = P[i];
          for (let j = i + 1; j < P.length; j++) {
            const b = P[j], dx = b.x - a.x; if (dx > 2 * D.rMax + 8) break;
            const R = a.r + b.r, dy = b.y - a.y; if (dx > R || dy > R || dy < -R) continue;
            const d2 = dx * dx + dy * dy; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 0.01, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0, c = (R - d) * (V ? 0.1 : 0.45);
            const wa = 2 * b.r * b.r / (a.r * a.r + b.r * b.r), wb = 2 - wa; // большой кусок двигает маленький, а не наоборот
            a.x -= nx * c * wa; a.y -= ny * c * wa; b.x += nx * c * wb; b.y += ny * c * wb; if (it || V) continue;
            const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const h = -v * 0.5; a.vx -= nx * h * wa; a.vy -= ny * h * wa; b.vx += nx * h * wb; b.vy += ny * h * wb; }
          }
        }
        for (const p of P) { if (this.inTube(p)) continue; const X = p.x - D.cx, Y = p.y - D.cy, d = Math.hypot(X, Y), m = D.R - p.r; if (d > m) { p.x = D.cx + X / d * m; p.y = D.cy + Y / d * m; } }
      }
      for (const p of P) {
        for (const b of this.b) {
          if (!b) continue; const K = D.bumpers[b.kind], dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 0.01; if (d >= K.r + p.r) continue;
          const nx = dx / d, ny = dy / d, v = p.vx * nx + p.vy * ny; p.x = b.x + nx * (K.r + p.r + 0.1); p.y = b.y + ny * (K.r + p.r + 0.1);
          if (V) continue; if (v < 0) { p.vx -= nx * v; p.vy -= ny * v; }
          const ready = b.cd <= 0 && (b.kind === 'dbl' ? P.length + born.length + 3 <= D.maxP : b.kind === 'grow' ? p.tier < 2 : false);
          if (p.cd <= 0 || ready) { p.vx += nx * K.kick; p.vy += ny * K.kick; p.cd = 0.35; b.hit = 0.25; if (!ready) this.ev.push({ e: 'bounce' }); }
          if (!ready) continue;
          b.cd = K.cool; p.glow = 0.7;
          if (b.kind === 'grow') { this.st.added += D.val[p.tier + 1] - D.val[p.tier]; p.tier++; p.size = this.radius(p.tier); this.ev.push({ e: 'grow', x: b.x, y: b.y }); continue; }
          const jack = this.rnd() < D.jackpot, n = jack ? 3 : 1; p.hot = true;
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(ny, nx) + (jack ? (i - 1) * 0.9 : 0.7), q = this.piece(p.x + Math.cos(a) * 5, p.y + Math.sin(a) * 5, Math.cos(a) * K.kick, Math.sin(a) * K.kick, p.tier);
            q.r = q.size * 0.45; q.hot = true; q.glow = 0.7; q.cd = 0.35; born.push(q); this.st.born++; this.st.added += D.val[p.tier];
          }
          if (jack) { this.st.jack++; for (const o of P) { const X = o.x - b.x, Y = o.y - b.y, L = Math.hypot(X, Y) || 1; if (L < 130 && !this.inTube(o)) { o.vx += X / L * 480 * (1 - L / 150); o.vy += Y / L * 480 * (1 - L / 150); } } }
          this.ev.push({ e: jack ? 'jack' : 'dbl', x: b.x, y: b.y });
        }
        const X = p.x - D.cx, Y = p.y - D.cy, d = Math.hypot(X, Y) || 0.01;
        if (d < D.hub + p.r) { p.x = D.cx + X / d * (D.hub + p.r); p.y = D.cy + Y / d * (D.hub + p.r); }
        if (this.inTube(p)) {
          if (p.y < D.mouthY) { const m = D.tube - p.r; p.x = Math.max(D.inX - m, Math.min(D.inX + m, p.x)); }
          if (V && p.y < -p.r) { p.gone = true; this.st.lost++; this.vomN++; } continue;
        }
        if (d > D.R - p.r - 1) {
          if (!V && this.left > 0 && Math.abs(Math.atan2(Y, X) - D.exitAng) < E.half) { this.left--; p.gone = true; this.st.out++; this.outT.push(this.t); this.ev.push({ e: 'out', p }); continue; }
          const nx = X / d, ny = Y / d, v = p.vx * nx + p.vy * ny; p.x = D.cx + nx * (D.R - p.r); p.y = D.cy + ny * (D.R - p.r); if (v > 0) { p.vx -= nx * v; p.vy -= ny * v; }
        }
      }
      this.b.forEach(b => { if (!b) return; if (b.hit > 0) b.hit -= dt; if (b.cd > 0) b.cd = Math.max(0, b.cd - dt); });
      for (const k in this.cool) this.cool[k] = this.cool[k].map(c => c - dt).filter(c => c > 0);
      this.p = P.filter(p => !p.gone).concat(born); while (this.outT.length && this.outT[0] < this.t - 5) this.outT.shift();
      // Переполнение: куски застряли в пищеводе, потому что внизу нет места
      if (V) { this.vom -= dt; if (this.vomN >= this.vomGoal) this.vom = 0; if (this.vom <= 0) { this.vom = 0; this.ev.push({ e: 'vomitEnd', n: this.vomN }); } }
      else if (stuck || this.fill > 0.93) { this.sick += dt; if (this.sick >= D.sickTime) { this.sick = 0; this.vom = D.vomitMax; this.vomN = 0; this.vomGoal = Math.round(this.p.length * D.vomitPart); this.left_ = this.q; this.q = 0; this.ev.push({ e: 'vomit', skipped: this.left_ }); } }
      else this.sick = Math.max(0, this.sick - dt * 1.5);
    }
  }
  root.ST = { Stomach, D };
})(typeof module !== 'undefined' ? module.exports : window);
