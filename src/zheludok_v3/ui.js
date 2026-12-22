(function () {
  const { Stomach, D } = window.ST, $ = id => document.getElementById(id), cv = $('c'), g = cv.getContext('2d'), stage = $('stage'), H = 440;
  const NAME = { dbl: 'Удвоитель', bounce: 'Отбойник' };
  let S, W0 = 0, H0 = 0, sc = 1, ox = 0, oy = 0, kind = 'dbl', speed = 1, mute = false, fx = [], msg = '', msgT = 0, combo = 0, comboT = 0, shake = 0, gut = [];
  const say = (t, s) => { msg = t; msgT = s || 3; };
  let ac = null;
  function snd(f, len, type, vol, to) {
    if (!ac || mute || ac.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a); a.connect(ac.destination); o.start(t); o.stop(t + len);
  }
  addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { } }, true);

  function start() { const ex = S ? S.exit : 'mid'; S = new Stomach(1 + Math.floor(Math.random() * 1e6)); S.exit = ex; S.tapSlot(2, 'dbl'); window.G = S; fx = []; gut = []; msgT = 0; shake = 0; }
  // Каждая точка - настоящая кнопка поверх картинки, поэтому нажатие не может уехать в сторону
  const btns = D.slots.map((s, i) => {
    const el = document.createElement('div'); el.className = 'h'; stage.appendChild(el);
    el.addEventListener('click', () => {
      const r = S.tapSlot(i, kind);
      if (r === 'max') say(`${NAME[kind]} можно поставить только ${D.bumpers[kind].max} раза. Нажми на стоящий, чтобы убрать.`);
      else snd(r === 'on' ? 240 : 300, 0.12, 'triangle', 0.1, r === 'on' ? 420 : 150);
    }); return el;
  });
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight, k = Math.min(3, devicePixelRatio || 1); if (w === W0 && h === H0) return;
    W0 = w; H0 = h; cv.width = w * k; cv.height = h * k; sc = Math.min(w / 400, h / H); ox = (w - 400 * sc) / 2; oy = (h - H * sc) / 2;
    btns.forEach((el, i) => { const r = 24 * Math.max(sc, 0.8); el.style.cssText = `width:${2 * r}px;height:${2 * r}px;left:${ox + D.slots[i][0] * sc - r}px;top:${oy + D.slots[i][1] * sc - r}px`; });
  }
  $('eat').onclick = () => { S.eat(); snd(130, 0.25, 'sawtooth', 0.05, 70); };
  $('exits').onclick = e => { const x = e.target.dataset.x; if (x) S.exit = x; };
  ['dbl', 'bounce'].forEach(k => { $(k).onclick = () => { kind = k; say(`Выбран ${NAME[k].toLowerCase()}. Нажми на точку в желудке, чтобы поставить или убрать.`); }; });
  $('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; };
  $('mute').onclick = () => { mute = !mute; };
  $('reset').onclick = start;

  const put = (el, t) => { if (el._t !== t) { el._t = t; el.innerHTML = t; } };
  function panel() {
    let t;
    if (S.vom > 0) t = '<b style="color:#d3f06a">Героиню рвёт, еда идёт обратно.</b>';
    else if (S.sick > 0.3) t = '<b style="color:#ff8a8a">Желудок забит, героиню тошнит! Открой выход шире.</b>';
    else if (msgT > 0) t = msg;
    else if (!S.st.eaten && !S.q) t = 'Нажми «Героиня поела». Бамперы ставятся на точки: выбери вид внизу и нажми на точку.';
    else t = { narrow: 'Узкий выход: каждая ресничка выпускает 1 кусок.', mid: 'Средний выход: каждая ресничка выпускает до 3 кусков.', wide: 'Широкий выход: каждая ресничка выпускает всё, что успело провалиться.' }[S.exit];
    put($('txt'), t);
    document.querySelectorAll('#exits button').forEach(b => b.classList.toggle('on', b.dataset.x === S.exit));
    ['dbl', 'bounce'].forEach(k => { put($(k), `${NAME[k]} ${S.count(k)}/${D.bumpers[k].max}`); $(k).classList.toggle('on', kind === k); });
    put($('speed'), 'Скорость ×' + speed); put($('mute'), mute ? 'Звука нет' : 'Звук есть');
  }

  const circ = (x, y, r, f, s, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 2; g.stroke(); } };
  const text = (t, x, y, sz, c, al) => { g.font = `600 ${sz}px -apple-system,system-ui,sans-serif`; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = c || '#fff'; g.fillText(t, x, y); };
  const line = (p, w, c) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const EX = [D.cx + Math.cos(D.exitAng) * D.R, D.cy + Math.sin(D.exitAng) * D.R], GUT = [EX, [342, 362], [358, 390], [360, 460]];
  // Кусок мяса: неровная форма, своя у каждого куска
  function chunk(p, x, y, sick) {
    const n = 7, pts = []; for (let i = 0; i < n; i++) { const a = p.rot + i * 6.283 / n, k = 0.86 + 0.2 * ((p.form >> (i * 2)) & 3) / 3; pts.push([x + Math.cos(a) * p.r * k, y + Math.sin(a) * p.r * k]); }
    g.beginPath(); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo(m[0], m[1]); } g.quadraticCurveTo(pts[0][0], pts[0][1], (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2); g.closePath();
    g.fillStyle = sick ? '#a9b84a' : p.used.length ? '#f0a04b' : '#d9574f'; g.fill(); g.lineWidth = p.glow > 0 ? 3 : 2; g.strokeStyle = p.glow > 0 ? '#c9ffb0' : '#3b0f18'; g.stroke();
    const c = Math.cos(p.rot), s = Math.sin(p.rot), r = p.r * 0.42; line([[x - c * r - s * r * 0.5, y - s * r + c * r * 0.5], [x + c * r * 0.8 - s * r * 0.5, y + s * r * 0.8 + c * r * 0.5]], 2.5, '#ffe3d066');
  }
  function draw() {
    const k = cv.width / W0, sx = shake > 0 ? (Math.random() - 0.5) * 8 * shake : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k * sc, 0, 0, k * sc, k * (ox + sx), k * oy);
    const V = S.vom > 0, bad = V || S.sick > 0, wall = bad && Math.sin(S.t * 14) > 0 ? '#ff4b4b' : '#a2536f', T = 2 * D.tube, jelly = V ? '#4a4a20' : '#4b2130';
    line([[D.inX, -30], [D.inX, 126]], T + 12, wall); line(GUT, 50, '#6b3a4d'); line(GUT, 40, '#2a151e'); circ(D.cx, D.cy, D.R + 6, wall); circ(D.cx, D.cy, D.R, jelly); line([[D.inX, -30], [D.inX, 126]], T, jelly);
    // пузырьки в киселе
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 30 + (i * 37) % 108, q = (S.t * 5 + i * 19) % 40; circ(D.cx + Math.cos(a) * d + Math.sin(S.t + i) * 4, D.cy + Math.sin(a) * d * 0.85 + 18 - q, 2 + i % 3, null, '#ffffff1f', 1.5); }
    const hf = D.exits[S.exit].half; g.beginPath(); g.arc(D.cx, D.cy, D.R + 3, D.exitAng - hf, D.exitAng + hf); g.lineWidth = 9; g.lineCap = 'butt'; g.strokeStyle = S.left > 0 && !V ? '#ffe08a' : '#8c6a3a'; g.stroke();
    text('кишечник', 330, 428, 13, '#c9a5b5', 'right');
    S.b.forEach((b, i) => { const [x, y] = D.slots[i]; if (!b) circ(x, y, 5, '#1c0a12', '#c98aa3', 2); });
    for (let i = 0; i < D.arms; i++) {
      const a = S.ang + i * 2 * Math.PI / D.arms, L = D.R * D.armLen, p = []; for (let q = 0; q <= 8; q++) { const d = L * q / 8, w = Math.sin(S.t * 3 + i * 2 - q * 0.7) * q * 0.5; p.push([D.cx + Math.cos(a) * d - Math.sin(a) * w, D.cy + Math.sin(a) * d + Math.cos(a) * w]); }
      line(p, 8, '#120a10'); line(p, 5, '#f0a9c0');
    }
    circ(D.cx, D.cy, D.hub, '#f0a9c0', '#120a10', 2.5);
    for (const p of S.p) chunk(p, p.x, p.y, V);
    for (const b of S.b) if (b) { const r = D.bumpers[b.kind].r + (b.hit > 0 ? 4 : 0), d = b.kind === 'dbl'; circ(b.x, b.y, r, d ? (b.hit > 0 ? '#c9ffb0' : '#5fbf4a') : (b.hit > 0 ? '#fff' : '#6f8fe0'), '#120a10', 2.5); if (d) text('×2', b.x, b.y + 0.5, 14, '#10240b'); else circ(b.x, b.y, r * 0.45, null, '#1a2447', 3); }
    for (const q of gut) { let d = q.d, i = 1; while (i < GUT.length - 1) { const l = Math.hypot(GUT[i][0] - GUT[i - 1][0], GUT[i][1] - GUT[i - 1][1]); if (d < l) break; d -= l; i++; } const a = GUT[i - 1], b = GUT[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); chunk(q.p, a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l); }
    for (const f of fx) { const q = f.t / f.T; g.globalAlpha = 1 - q; text('+1', f.x, f.y - 20 - 26 * q, 18, '#b8ff9b'); g.globalAlpha = 1; }
    text('×' + S.mult.toFixed(1), 392, 26, 34, '#ffc061', 'right'); text(`съела ${S.st.eaten}, стало ${S.st.eaten + S.st.doubled}`, 392, 54, 14, '#dcc4cf', 'right');
    if (S.st.lost) text('вырвало ' + S.st.lost, 392, 73, 14, '#b6d94c', 'right');
    if (S.q) text('ещё глотать: ' + S.q, 8, 20, 14, '#dcc4cf', 'left');
    text(`внутри ${S.p.length}`, 8, 408, 14, '#dcc4cf', 'left'); text(`уходит ${S.rate.toFixed(1)} в секунду`, 8, 428, 14, '#dcc4cf', 'left');
  }
  function events() {
    for (const e of S.ev) {
      if (e.e === 'dbl') { combo = comboT > 0 ? Math.min(20, combo + 1) : 0; comboT = 1.2; snd(300 * Math.pow(1.0595, combo), 0.1, 'triangle', 0.06); fx.push({ x: e.x, y: e.y, t: 0, T: 0.8 }); }
      if (e.e === 'bounce') snd(170, 0.08, 'sine', 0.05, 90);
      if (e.e === 'out') { gut.push({ d: 0, p: e.p }); snd(110, 0.09, 'sine', 0.07, 60); }
      if (e.e === 'vomit') { shake = 1; snd(160, 0.9, 'sawtooth', 0.09, 45); }
      if (e.e === 'vomitEnd') say(`<b style="color:#d3f06a">Вырвало. Пропало кусков: ${e.n}</b>`, 4);
    }
    S.ev.length = 0;
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0); last = now; requestAnimationFrame(frame); fit(); if (!W0 || !H0) return;
    for (let i = 0; i < speed; i++) S.step(dt);
    events(); msgT -= dt; comboT -= dt; shake = Math.max(0, shake - dt * 0.8); fx.forEach(f => { f.t += dt; }); fx = fx.filter(f => f.t < f.T); gut.forEach(q => { q.d += 70 * dt * speed; }); gut = gut.filter(q => q.d < 150);
    draw(); panel();
  }
  start(); requestAnimationFrame(frame);
})();
