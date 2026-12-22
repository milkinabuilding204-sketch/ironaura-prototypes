(function () {
  const { Stomach, D } = window.ST, $ = id => document.getElementById(id), cv = $('c'), g = cv.getContext('2d'), stage = $('stage'), H = 440;
  const NAME = { dbl: 'Удвоитель', bounce: 'Отбойник' };
  let S, W0 = 0, H0 = 0, sc = 1, ox = 0, oy = 0, drag = null, speed = 1, mute = false, fx = [], msg = '', msgT = 0, combo = 0, comboT = 0, shake = 0, gut = [];
  const say = (t, s) => { msg = t; msgT = s || 3; };

  let ac = null;
  function snd(f, len, type, vol, to) {
    if (!ac || mute || ac.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a); a.connect(ac.destination); o.start(t); o.stop(t + len);
  }
  addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { } }, true);

  function start() {
    const ex = S ? S.exit : 'mid'; S = new Stomach(1 + Math.floor(Math.random() * 1e6)); S.exit = ex; window.G = S; fx = []; gut = []; drag = null;
    stage.querySelectorAll('.h').forEach(e => e.remove()); handle(S.addBumper('dbl', 110, 270)); msgT = 0;
  }
  // Размер сверяется каждый кадр: картинка и нажатия всегда считаются по одному и тому же размеру экрана
  function fit() {
    const w = stage.clientWidth, h = stage.clientHeight, k = Math.min(3, devicePixelRatio || 1); if (w === W0 && h === H0) return;
    W0 = w; H0 = h; cv.width = w * k; cv.height = h * k; sc = Math.min(w / 400, h / H); ox = (w - 400 * sc) / 2; oy = (h - H * sc) / 2;
  }
  // У каждого бампера своя невидимая кнопка поверх картинки. Тащим по сдвигу пальца, а не по месту на экране
  function handle(b) {
    if (!b) return; const el = document.createElement('div'); el.className = 'h'; el.dataset.id = b.id; b.el = el; stage.appendChild(el);
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { } drag = { b, sx: e.clientX, sy: e.clientY, x0: b.x, y0: b.y, x: b.x, y: b.y }; });
    el.addEventListener('pointermove', e => {
      if (!drag || drag.b !== b) return; drag.x = drag.x0 + (e.clientX - drag.sx) / sc; drag.y = drag.y0 + (e.clientY - drag.sy) / sc;
      drag.ok = S.canPut(b, drag.x, drag.y); if (drag.ok) { b.x = drag.x; b.y = drag.y; }
    });
    const end = e => {
      if (!drag || drag.b !== b) return; const out = e.type === 'pointerup' && Math.hypot(drag.x - D.cx, drag.y - D.cy) > D.R + 12; drag = null;
      if (out) { S.removeBumper(b); el.remove(); say(NAME[b.kind] + ' убран'); }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  $('eat').onclick = () => { S.eat(); snd(130, 0.25, 'sawtooth', 0.05, 70); };
  $('exits').onclick = e => { const x = e.target.dataset.x; if (x) S.exit = x; };
  ['dbl', 'bounce'].forEach(k => { $(k).onclick = () => { const b = S.addBumper(k); if (b) { handle(b); b.hit = 0.25; snd(240, 0.12, 'triangle', 0.1, 400); say('Перетащи его, куда хочешь. Чтобы убрать, вытащи за край желудка.', 4); } else say('Не влезает, подвинь другие бамперы'); }; });
  $('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; };
  $('mute').onclick = () => { mute = !mute; };
  $('reset').onclick = start;

  const put = (el, t) => { if (el._t !== t) { el._t = t; el.innerHTML = t; } };
  function panel() {
    const n = S.p.length; let t;
    if (S.sick > 0 && n > D.cap) t = `<b style="color:#ff8a8a">Тошнит! Через ${Math.ceil(D.sickTime - S.sick)} с героиню вырвет. Открой выход шире.</b>`;
    else if (msgT > 0) t = msg;
    else if (!S.st.eaten && !S.q) t = 'Нажми «Героиня поела» и смотри, что будет с едой. Зелёный бампер удваивает кусочки.';
    else t = { narrow: 'Узкий выход: каждая ресничка выпускает 2 кусочка. Еда долго крутится и сильнее умножается.', mid: 'Средний выход: каждая ресничка выпускает до 5 кусочков.', wide: 'Широкий выход: каждая ресничка выпускает всё, что успело провалиться.' }[S.exit];
    put($('txt'), t);
    document.querySelectorAll('#exits button').forEach(b => b.classList.toggle('on', b.dataset.x === S.exit));
    ['dbl', 'bounce'].forEach(k => { const c = S.count(k), m = D.bumpers[k].max; put($(k), `+ ${NAME[k]} ${c}/${m}`); $(k).disabled = c >= m; });
    put($('speed'), 'Скорость ×' + speed); put($('mute'), mute ? 'Звука нет' : 'Звук есть');
  }

  const circ = (x, y, r, f, s, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 2; g.stroke(); } };
  const text = (t, x, y, sz, c, al) => { g.font = `600 ${sz}px -apple-system,system-ui,sans-serif`; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = c || '#fff'; g.fillText(t, x, y); };
  const line = (p, w, c) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const EX = [D.cx + Math.cos(D.exitAng) * D.R, D.cy + Math.sin(D.exitAng) * D.R], GUT = [EX, [340, 356], [356, 384], [358, 450]];
  function bump(b, x, y, a) {
    const K = D.bumpers[b.kind], r = K.r + (b.hit > 0 ? 4 : 0); g.globalAlpha = a;
    circ(x, y, r, b.kind === 'dbl' ? (b.hit > 0 ? '#c9ffb0' : '#5fbf4a') : (b.hit > 0 ? '#fff' : '#6f8fe0'), '#120a10', 2.5);
    if (b.kind === 'dbl') text('×2', x, y + 0.5, 15, '#10240b'); else circ(x, y, r * 0.45, null, '#1a2447', 3); g.globalAlpha = 1;
  }
  function draw() {
    const k = cv.width / W0, sx = shake > 0 ? (Math.random() - 0.5) * 9 * shake : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k * sc, 0, 0, k * sc, k * (ox + sx), k * oy);
    const n = S.p.length, full = n > D.cap, blink = full && Math.sin(S.t * 14) > 0, wall = blink ? '#ff4b4b' : '#a2536f';
    // пищевод, кишечник, сам желудок
    line([[D.inX, -20], [D.inX, 118]], 46, wall); line(GUT, 44, '#6b3a4d'); line(GUT, 34, '#2a151e');
    circ(D.cx, D.cy, D.R + 6, wall); circ(D.cx, D.cy, D.R, '#3a1a28'); line([[D.inX, -20], [D.inX, 118]], 34, '#3a1a28');
    // отверстие в кишечник: светлая щель нужной ширины
    const hf = D.exits[S.exit].half; g.beginPath(); g.arc(D.cx, D.cy, D.R + 3, D.exitAng - hf, D.exitAng + hf); g.lineWidth = 9; g.lineCap = 'butt'; g.strokeStyle = S.left > 0 ? '#ffe08a' : '#8c6a3a'; g.stroke();
    text('кишечник', 338, 424, 13, '#c9a5b5', 'right');
    for (const b of S.b) bump(b, b.x, b.y, 1);
    for (let i = 0; i < D.arms; i++) {
      const a = S.ang + i * 2 * Math.PI / D.arms, L = D.R * D.armLen, p = []; for (let q = 0; q <= 8; q++) { const d = L * q / 8, w = Math.sin(S.t * 5 + i * 2 - q * 0.7) * q * 0.35; p.push([D.cx + Math.cos(a) * d - Math.sin(a) * w, D.cy + Math.sin(a) * d + Math.cos(a) * w]); }
      line(p, 7, '#120a10'); line(p, 4.5, '#f0a9c0');
    }
    circ(D.cx, D.cy, D.hub, '#f0a9c0', '#120a10', 2.5);
    for (const p of S.p) circ(p.x, p.y, D.pr - 0.4, p.glow > 0 ? '#eaffdd' : p.used.length ? '#ffc061' : '#ff7a6b', p.glow > 0 ? '#7dff5a' : null, 2);
    for (const q of gut) { let d = q.d, i = 1; while (i < GUT.length - 1) { const l = Math.hypot(GUT[i][0] - GUT[i - 1][0], GUT[i][1] - GUT[i - 1][1]); if (d < l) break; d -= l; i++; } const a = GUT[i - 1], b = GUT[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); circ(a[0] + (b[0] - a[0]) * d / l + q.o, a[1] + (b[1] - a[1]) * d / l, D.pr - 0.4, q.c); }
    if (drag && !drag.ok && Math.hypot(drag.x - drag.b.x, drag.y - drag.b.y) > 4) { bump(drag.b, drag.x, drag.y, 0.45); circ(drag.x, drag.y, D.bumpers[drag.b.kind].r + 4, null, '#ff5555', 2.5); }
    for (const f of fx) { const q = f.t / f.T; g.globalAlpha = 1 - q; if (f.k === 'plus') text('+1', f.x, f.y - 20 - 26 * q, 17, '#b8ff9b'); else circ(f.x + f.vx * f.t, f.y + f.vy * f.t + 260 * f.t * f.t, D.pr, '#b6d94c'); g.globalAlpha = 1; }
    // цифры
    text('×' + S.mult.toFixed(1), 392, 26, 34, '#ffc061', 'right'); text(`съела ${S.st.eaten}, стало ${S.st.eaten + S.st.doubled}`, 392, 54, 14, '#dcc4cf', 'right');
    text(`внутри ${n} из ${D.cap}`, 8, 392, 14, full ? '#ff8a8a' : '#f6e9ee', 'left'); g.fillStyle = '#3a2331'; g.fillRect(8, 402, 120, 8); g.fillStyle = full ? '#ff4b4b' : '#ff7aa6'; g.fillRect(8, 402, 120 * Math.min(1, n / D.cap), 8);
    text(`в кишечник ${S.rate.toFixed(1)} в секунду`, 8, 424, 14, '#dcc4cf', 'left');
    if (S.st.lost) text('вырвало ' + S.st.lost, 392, 72, 14, '#b6d94c', 'right');
  }
  function events() {
    for (const e of S.ev) {
      if (e.e === 'dbl') { combo = comboT > 0 ? Math.min(20, combo + 1) : 0; comboT = 0.7; snd(300 * Math.pow(1.0595, combo), 0.09, 'triangle', 0.05); fx.push({ k: 'plus', x: e.x, y: e.y, t: 0, T: 0.7 }); }
      if (e.e === 'bounce') snd(190, 0.05, 'square', 0.015, 120);
      if (e.e === 'out') { gut.push({ d: 0, o: Math.random() * 14 - 7, c: e.dbl ? '#ffc061' : '#ff7a6b' }); snd(120, 0.05, 'sine', 0.05, 80); }
      if (e.e === 'vomit') { shake = 1; say(`<b style="color:#d3f06a">Вырвало. Пропало кусочков: ${e.n}</b>`, 4); snd(160, 0.7, 'sawtooth', 0.09, 45); e.from.forEach(() => fx.push({ k: 'v', x: D.inX, y: 30, vx: Math.random() * 260 - 90, vy: -60 - Math.random() * 160, t: 0, T: 0.6 + Math.random() * 0.6 })); }
    }
    S.ev.length = 0;
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0); last = now; requestAnimationFrame(frame); fit(); if (!W0 || !H0) return;
    for (let i = 0; i < speed; i++) S.step(dt);
    events(); msgT -= dt; comboT -= dt; shake = Math.max(0, shake - dt * 1.6); fx.forEach(f => { f.t += dt; }); fx = fx.filter(f => f.t < f.T); gut.forEach(q => { q.d += 95 * dt * speed; }); gut = gut.filter(q => q.d < 135);
    for (const b of S.b) if (b.el) { const r = Math.max(24, D.bumpers[b.kind].r * sc + 8), x = ox + b.x * sc, y = oy + b.y * sc; b.el.style.cssText = `width:${2 * r}px;height:${2 * r}px;left:${x - r}px;top:${y - r}px`; }
    draw(); panel();
  }
  start(); requestAnimationFrame(frame);
})();
