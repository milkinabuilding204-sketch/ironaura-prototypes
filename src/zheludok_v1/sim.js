// Правила желудка. Без рисования и кнопок, потом переводится в GDScript.
(function (root) {
  const D = {
    cx: 200, cy: 232, R: 150, hub: 13, pr: 6.5, arms: 3, armLen: 0.93, lap: 6.5, gravity: 420,
    inX: 118, inY: 40, portion: 12, dropEvery: 0.11,
    exitAng: 0.72,
    exits: { narrow: { n: 2, half: 0.1 }, mid: { n: 5, half: 0.16 }, wide: { n: 99, half: 0.27 } },
    cap: 80, sickTime: 3, vomitPart: 0.4, hardMax: 240,
    bumpers: { dbl: { r: 17, max: 3, kick: 170 }, bounce: { r: 15, max: 4, kick: 400 } }
  };
  class Stomach {
    constructor(seed) {
      this.D = D; this.seed = seed || 7; this.t = 0; this.ang = 0.3; this.p = []; this.b = []; this.q = 0; this.dropT = 0;
      this.exit = 'mid'; this.left = 0; this.sick = 0; this.ev = []; this.outT = [];
      this.st = { eaten: 0, out: 0, lost: 0, doubled: 0 };
    }
    rnd() { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
    eat() { this.q += D.portion; }
    get mult() { return this.st.eaten ? (this.st.eaten + this.st.doubled) / this.st.eaten : 1; }
    get rate() { return this.outT.length / 5; }
    canPut(b, x, y) {
      const r = D.bumpers[b.kind].r, d = Math.hypot(x - D.cx, y - D.cy);
      return d + r < D.R - 2 && d > D.hub + r + 6 && !this.b.some(o => o !== b && Math.hypot(o.x - x, o.y - y) < r + D.bumpers[o.kind].r + 4);
    }
    count(kind) { return this.b.filter(b => b.kind === kind).length; }
    addBumper(kind, x, y) {
      const K = D.bumpers[kind]; if (this.count(kind) >= K.max) return null;
      let n = 0; while (this.b.some(b => b.id === kind + n)) n++;
      const b = { id: kind + n, kind, x, y, hit: 0 };
      if (x === undefined) for (let i = 0; i < 300; i++) {
        const a = this.rnd() * 6.283, d = 60 + this.rnd() * 65; b.x = D.cx + Math.cos(a) * d; b.y = D.cy + Math.sin(a) * d; if (this.canPut(b, b.x, b.y)) break;
      }
      if (!this.canPut(b, b.x, b.y)) return null;
      this.b.push(b); return b;
    }
    removeBumper(b) { this.b = this.b.filter(o => o !== b); }
    fresh(p) { return this.b.some(b => b.kind === 'dbl' && !p.used.includes(b.id)); }
    step(dt) { const n = Math.max(1, Math.round(dt * 120)); for (let i = 0; i < n; i++) this.sub(dt / n); }
    sub(dt) {
      const w = 2 * Math.PI / D.lap, r = D.pr, P = this.p; this.t += dt;
      // еда падает из пищевода
      this.dropT -= dt;
      if (this.q > 0 && this.dropT <= 0 && P.length < D.hardMax) {
        this.q--; this.st.eaten++; this.dropT = D.dropEvery;
        P.push({ x: D.inX + this.rnd() * 10 - 5, y: D.inY, vx: 25 + this.rnd() * 20, vy: 130, used: [], inside: false, glow: 0 });
      }
      // реснички крутятся против часовой; каждая, проходя выход, открывает его на несколько кусочков
      const step = 2 * Math.PI / D.arms, before = Math.floor((this.ang - D.exitAng) / step); this.ang -= w * dt;
      if (Math.floor((this.ang - D.exitAng) / step) !== before) this.left = D.exits[this.exit].n;
      const E = D.exits[this.exit], L = D.R * D.armLen, born = [];
      for (const p of P) {
        p.vy += D.gravity * dt; const f = 1 - 0.5 * dt; p.vx *= f; p.vy *= f;
        const sp = Math.hypot(p.vx, p.vy); if (sp > 620) { p.vx *= 620 / sp; p.vy *= 620 / sp; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (p.glow > 0) p.glow -= dt;
        // реснички мягкие: толкают еду, но если её зажало бампером, перегибаются через неё
        for (let k = 0; k < D.arms; k++) {
          const a = this.ang + k * step, ux = Math.cos(a), uy = Math.sin(a), nx = uy, ny = -ux, X = p.x - D.cx, Y = p.y - D.cy;
          const al = X * ux + Y * uy; if (al < 4 || al > L + r * 0.6) continue;
          const s = X * nx + Y * ny, vn = p.vx * nx + p.vy * ny, va = w * al, m = r + 2;
          if (s > -r * 0.6 && s < m) { const c = (m - s) * 0.3; p.x += nx * c; p.y += ny * c; if (vn < va) { p.vx += nx * (va - vn); p.vy += ny * (va - vn); } }
          else if (s <= -r * 0.6 && s > -m) { const c = (-m - s) * 0.3; p.x += nx * c; p.y += ny * c; if (vn > va) { p.vx += nx * (va - vn); p.vy += ny * (va - vn); } }
        }
      }
      // кусочки расталкивают друг друга
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const a = P[i], b = P[j], dx = b.x - a.x; if (dx > 2 * r || dx < -2 * r) continue; const dy = b.y - a.y; if (dy > 2 * r || dy < -2 * r) continue;
        const d2 = dx * dx + dy * dy; if (d2 >= 4 * r * r) continue; const d = Math.sqrt(d2) || 0.01, nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0, c = (2 * r - d) * 0.4;
        a.x -= nx * c; a.y -= ny * c; b.x += nx * c; b.y += ny * c;
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const j2 = -v * 0.6; a.vx -= nx * j2; a.vy -= ny * j2; b.vx += nx * j2; b.vy += ny * j2; }
      }
      for (const p of P) {
        for (const b of this.b) {
          const K = D.bumpers[b.kind], dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 0.01; if (d >= K.r + r) continue;
          const nx = dx / d, ny = dy / d; p.x = b.x + nx * (K.r + r + 0.1); p.y = b.y + ny * (K.r + r + 0.1);
          const v = p.vx * nx + p.vy * ny, hard = v < -30; if (v < K.kick && hard) { p.vx += nx * (K.kick - v); p.vy += ny * (K.kick - v); } else if (v < 0) { p.vx -= nx * v; p.vy -= ny * v; }
          if (b.kind === 'dbl' && !p.used.includes(b.id) && P.length + born.length < D.hardMax) {
            p.used.push(b.id); p.glow = 0.5; b.hit = 0.25; this.st.doubled++;
            const t = 60 * (this.rnd() < 0.5 ? 1 : -1); born.push({ x: p.x - ny * r, y: p.y + nx * r, vx: p.vx - ny * t, vy: p.vy + nx * t, used: p.used.slice(), inside: p.inside, glow: 0.5 });
            this.ev.push({ e: 'dbl', x: b.x, y: b.y });
          } else if (b.kind === 'bounce' && hard) { b.hit = 0.2; this.ev.push({ e: 'bounce' }); }
        }
        const X = p.x - D.cx, Y = p.y - D.cy, d = Math.hypot(X, Y) || 0.01;
        if (d < D.hub + r) { p.x = D.cx + X / d * (D.hub + r); p.y = D.cy + Y / d * (D.hub + r); }
        if (!p.inside) { if (d < D.R - r - 1) p.inside = true; else if (p.y > D.cy - 100) p.inside = true; else continue; }
        if (d > D.R - r) {
          if (this.left > 0 && Math.abs(Math.atan2(Y, X) - D.exitAng) < E.half) { this.left--; p.gone = true; this.st.out++; this.outT.push(this.t); this.ev.push({ e: 'out', dbl: p.used.length > 0 }); continue; }
          const nx = X / d, ny = Y / d, v = p.vx * nx + p.vy * ny; p.x = D.cx + nx * (D.R - r); p.y = D.cy + ny * (D.R - r); if (v > 0) { p.vx -= nx * v * 1.25; p.vy -= ny * v * 1.25; }
        }
      }
      this.b.forEach(b => { if (b.hit > 0) b.hit -= dt; });
      this.p = P.filter(p => !p.gone).concat(born); while (this.outT.length && this.outT[0] < this.t - 5) this.outT.shift();
      // переполнение и рвота
      if (this.p.length > D.cap) { this.sick += dt; if (this.sick >= D.sickTime) this.vomit(); } else this.sick = Math.max(0, this.sick - dt * 2);
    }
    vomit() {
      const n = Math.round(this.p.length * D.vomitPart), s = this.p.slice().sort((a, b) => a.y - b.y).slice(0, n);
      this.p = this.p.filter(p => !s.includes(p)); this.st.lost += n; this.sick = 0; this.ev.push({ e: 'vomit', n, from: s.map(p => [p.x, p.y]) });
    }
  }
  root.ST = { Stomach, D };
})(typeof module !== 'undefined' ? module.exports : window);
