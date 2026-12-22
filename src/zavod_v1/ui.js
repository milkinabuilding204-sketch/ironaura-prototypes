(function () {
  const D = window.DATA, { Sim, pointAt, nearest, pathLen } = window.IA, $ = id => document.getElementById(id);
  const cv = $('c'), g = cv.getContext('2d'), BY = 112, WH = 672; // BY - где под полоской боя начинается тело
  let S, tool = null, sel = null, drag = null, ghost = null, paused = false, speed = 1, msg = '', msgT = 0, fx = [], pick = new Set(), sc = 1, ox = 0, oy = 0, clock = 0, beatK = 0, lastPanel = '', combo = 0, comboT = 0, shownMode = '';
  const NAME = { brain: 'Мозг', heart: 'Сердце', skin: 'Кожа', stomach: 'Желудок', splitter: 'Разветвитель' };
  const nm = n => n.kind === 'villus' ? 'Ворсинка: ' + D.subs[n.sub].name.toLowerCase() : NAME[n.kind] || D.organs[n.kind].name;
  const col = s => D.subs[s].color, dot = s => `<i class="dot" style="background:${col(s)}"></i>`;
  const say = t => { msg = t; msgT = 3.2; };

  // звук
  let ac = null, mute = false;
  function snd(f, len, type, vol, to) {
    if (!ac || mute || ac.state !== 'running') return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(vol || 0.06, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a); a.connect(ac.destination); o.start(t); o.stop(t + len);
  }
  addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch (e) { } }, true);

  function start() { S = new Sim(D, 1 + Math.floor(Math.random() * 1e6)); window.G = S; tool = sel = drag = ghost = null; paused = false; fx = []; pick.clear(); shownMode = ''; lastPanel = ''; $('ov').style.display = 'none'; }
  function resize() {
    const r = cv.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); cv.width = r.width * k; cv.height = r.height * k;
    sc = Math.min(r.width / 400, r.height / WH); ox = (r.width - 400 * sc) / 2; oy = (r.height - WH * sc) / 2; g.setTransform(k * sc, 0, 0, k * sc, k * ox, k * oy);
  }
  addEventListener('resize', resize);

  // ---------- ввод ----------
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / sc, (e.clientY - r.top - oy) / sc - BY]; };
  const nodeAt = (x, y, ex) => { let b = null, bd = 1e9; for (const n of S.nodes) { const d = Math.hypot(n.x - x, n.y - y) - n.r; if (d < ex && d < bd) { b = n; bd = d; } } return b; };
  const veinAt = (x, y) => { let b = null; for (const v of S.veins) { const q = nearest(v.pts, x, y); if (q.d < 15 && (!b || q.d < b.d)) b = { v, at: q.at, d: q.d, x: q.x, y: q.y }; } return b; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    const [x, y] = pos(e); if (tool) { ghost = [x, y]; return; }
    drag = { n: nodeAt(x, y, 11), pts: [[x, y]], x, y, moved: false };
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = pos(e); if (tool) { if (e.pointerType === 'mouse' || ghost) ghost = [x, y]; return; }
    if (!drag) return; if (Math.hypot(x - drag.x, y - drag.y) > 9) drag.moved = true;
    const l = drag.pts[drag.pts.length - 1]; if (Math.hypot(x - l[0], y - l[1]) > 9) drag.pts.push([x, y]); drag.cx = x; drag.cy = y;
  });
  cv.addEventListener('pointercancel', () => { drag = null; ghost = null; });
  cv.addEventListener('pointerup', e => {
    const [x, y] = pos(e);
    if (tool) {
      const c = S.place(tool, x, y); ghost = null;
      if (c.ok) { snd(180, 0.18, 'triangle', 0.12, 320); sel = c.node.kind === 'villus' ? { n: c.node } : null; tool = null; } else say(c.why);
      return;
    }
    const d = drag; drag = null; if (!d) return;
    if (d.moved && d.n) {
      const b = nodeAt(x, y, 14); if (!b || b === d.n) { if (!S.maxOuts(d.n)) say('Из этого органа жила не выходит'); return; }
      const mid = d.pts.filter(p => Math.hypot(p[0] - d.n.x, p[1] - d.n.y) > d.n.r && Math.hypot(p[0] - b.x, p[1] - b.y) > b.r);
      const c = S.connect(d.n, b, [[d.n.x, d.n.y], ...mid, [b.x, b.y]]);
      if (c.ok) { snd(240, 0.15, 'triangle', 0.12, 430); sel = null; } else if (c.why) say(c.why);
      return;
    }
    if (d.moved) return;
    const n = nodeAt(x, y, 8), v = !n && veinAt(x, y); sel = n ? { n } : v ? { v: v.v, at: v.at, x: v.x, y: v.y } : null;
  });

  // ---------- панель ----------
  function hint() {
    const vs = S.nodes.filter(n => n.kind === 'villus'), W = S.nodes.filter(n => n.kind === 'weapon'), g0 = S.stage === 0;
    const feeds = (k) => S.veins.some(v => v.to.kind === k);
    if (g0 && !vs.some(n => (n.sub === 'calcium' || n.sub === 'protein') && S.outs(n).length)) return 'Проведи пальцем от ворсинки <b>кальция</b> или <b>белка</b> к мозгу. Мозг придумает новый орган.';
    if (!W.length) return 'Поставь <b>боевой орган</b> в кисть. Без него героиня бьёт только кулаками.';
    if (!feeds('weapon')) return 'Боевому органу нужны патроны. Нажми на жилу кальция, поставь <b>разветвитель</b> и проведи от него жилу к кисти.';
    if (S.stage > 0 && !S.nodes.some(n => n.kind === 'workshop')) return 'Открыта <b>костяная мастерская</b>: кальций + белок = шип. Шип бьёт в три раза сильнее кальция.';
    if (S.nodes.some(n => n.kind === 'workshop') && !S.veins.some(v => S.typeOf(v.from) === 'spike')) return 'Приведи в мастерскую <b>кальций и белок</b>, а шипы отправь в кисть.';
    if (S.stage > 1 && !S.nodes.some(n => n.kind === 'gland')) return 'Открыта <b>ядовитая железа</b>: жир + белок = яд, он бьёт всех врагов сразу.';
    if (S.stage === 1) return 'Чтобы открыть следующий орган, мозгу нужны <b>шипы, белок и глюкоза</b>.';
    return 'Нажми на орган или жилу, чтобы посмотреть, что с ними.';
  }
  function info() {
    if (sel.v) return `<b>Жила: ${D.subs[S.typeOf(sel.v.from)].name.toLowerCase()}</b>, ведёт в: ${nm(sel.v.to).toLowerCase()}. ${sel.v.jam ? 'Стоит: на том конце пока нет места.' : 'Чем короче жила, тем быстрее доедет.'}`;
    const n = sel.n, i = Object.keys(n.in).filter(k => n.in[k] > 0).map(k => dot(k) + n.in[k]).join(' ');
    let t = `<b>${nm(n)}</b>. `;
    if (n.kind === 'brain') { const q = D.stages[S.stage]; t += (n.in.glucose ? '' : 'Голодает, героиня бьёт медленнее! ') + `Топливо: ${dot('glucose')}${n.in.glucose || 0}. ` + (q ? `Сдай: ${Object.keys(q.need).map(k => dot(k) + (S.got[k] || 0) + '/' + q.need[k]).join(' ')} - откроется ${D.organs[q.opens].name.toLowerCase()}.` : 'Все ступени прототипа открыты.'); }
    else if (n.kind === 'heart') t += `Пульс ${Math.round(S.bpm)}. Ест жир: ${dot('fat')}${n.in.fat || 0}. Мало жира - все жилы едут медленнее.`;
    else if (n.kind === 'skin') t += `Ест белок и лечит героиню. Запас: ${dot('protein')}${n.in.protein || 0}.`;
    else if (n.kind === 'stomach') t += `Внутри ${S.stomach.length} из ${D.stomach.cap}: ${['glucose', 'fat', 'protein', 'calcium'].map(k => dot(k) + S.stomach.filter(q => q === k).length).join(' ')}. Сам отдаёт еду в кишечник.`;
    else if (n.kind === 'splitter') t += 'Делит жилу на две. Приоритет: сначала наполняется выбранный выход, второму достаётся излишек.';
    else if (n.kind === 'villus') t += 'Какое вещество ловить:';
    else if (n.kind === 'weapon') t += (n.ammo.length ? 'Заряжено: ' + n.ammo.map(dot).join('') : 'Пусто, жду патроны.') + ' Подходят кальций, шип и яд.';
    else t += D.organs[n.kind].desc + (i ? ' Внутри: ' + i : '') + (n.state === 'jam' ? ' Стоит: готовое некуда девать.' : n.state === 'hungry' ? ' Стоит: не хватает сырья.' : '');
    return t;
  }
  function panel() {
    if (sel && ((sel.n && !S.nodes.includes(sel.n)) || (sel.v && !S.veins.includes(sel.v)))) sel = null;
    const t = msgT > 0 ? `<b style="color:#ffb3c9">${msg}</b>` : tool ? `<b>${D.organs[tool].name}.</b> ${D.organs[tool].desc} Нажми на место.` : sel ? info() : hint();
    let a = '';
    if (sel && !tool) {
      const n = sel.n;
      if (sel.v) a += '<button data-a="split">Разветвитель сюда</button><button data-a="cut">Убрать жилу</button>';
      else if (n.kind === 'villus') a += ['glucose', 'fat', 'protein', 'calcium'].map(k => `<button data-a="sub" data-k="${k}" class="${n.sub === k ? 'on' : ''}">${dot(k)}${D.subs[k].name}</button>`).join('') + '<button data-a="del">Убрать</button>';
      else if (n.kind === 'splitter') { const o = S.outs(n); a += `<button data-a="prio" data-k="-1" class="${n.prio < 0 ? 'on' : ''}">Поровну</button>` + o.map((v, i) => `<button data-a="prio" data-k="${i}" class="${n.prio === i ? 'on' : ''}">Сначала ${nm(v.to).toLowerCase()}${o.length > 1 && o[0].to.kind === o[1].to.kind ? ' ' + (i + 1) : ''}</button>`).join('') + '<button data-a="del">Убрать</button>'; }
      else if (S.isNew(n)) a += '<button data-a="del">Убрать орган</button>';
      a += '<button data-a="close">Закрыть</button>';
    } else for (const k of Object.keys(D.organs)) { const u = S.unlocked.includes(k); a += `<button data-a="tool" data-k="${k}" class="${tool === k ? 'on' : ''}" ${u ? '' : 'disabled'}>${u ? '' : '🔒 '}${D.organs[k].name}</button>`; }
    const m = (S.mode === 'build' ? `<button class="go" data-a="wave">Волна ${S.wave + 1}</button>` : `<button class="go" disabled>${S.mode === 'fight' ? 'Идёт бой' : 'Пир'}</button>`)
      + `<button data-a="pause" class="${paused ? 'on' : ''}">${paused ? 'Дальше' : 'Пауза'}</button><button data-a="speed" class="${speed > 1 ? 'on' : ''}">×${speed}</button><button data-a="mute">${mute ? '🔇' : '🔊'}</button>`;
    const key = t + a + m; if (key === lastPanel) return; lastPanel = key;
    if ($('txt').innerHTML !== t) $('txt').innerHTML = t; if ($('tools')._h !== a) { $('tools').innerHTML = a; $('tools')._h = a; } if ($('main')._h !== m) { $('main').innerHTML = m; $('main')._h = m; }
  }
  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const a = b.dataset.a, k = b.dataset.k; msgT = 0;
    if (a === 'tool') { tool = tool === k ? null : k; sel = null; ghost = null; }
    if (a === 'wave') { S.startWave(); tool = null; paused = false; }
    if (a === 'pause') paused = !paused;
    if (a === 'speed') speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    if (a === 'mute') mute = !mute;
    if (a === 'close') sel = null;
    if (a === 'split') { const c = S.split(sel.v, sel.at); if (c.ok) { sel = { n: c.node }; say('Теперь проведи пальцем от разветвителя к другому органу'); } else say(c.why); }
    if (a === 'cut') { S.cutVein(sel.v); sel = null; }
    if (a === 'del') { S.remove(sel.n); sel = null; }
    if (a === 'prio') sel.n.prio = +k;
    if (a === 'sub') { if (S.setSub(sel.n, k)) say('Старая жила убрана: тому органу это вещество не подходит'); }
    panel();
  });

  // ---------- пир и смерть ----------
  function overlay() {
    if (S.mode === 'feast') {
      const add = S.corpses.filter(c => pick.has(c.id)).reduce((a, c) => a + c.size, 0), have = S.stomach.length, cap = D.stomach.cap;
      $('box').innerHTML = `<h2>Волна ${S.wave} отбита. Пир</h2><p>Выбери, кого съесть. Остальные пропадут. В желудке ${have + add} из ${cap}.</p>
      <div class="bar"><i style="width:${have / cap * 100}%;background:#b0657f"></i><i style="width:${add / cap * 100}%;background:#ff7aa6"></i></div>`
        + S.corpses.map(c => `<button class="corpse ${pick.has(c.id) ? 'on' : ''}" data-id="${c.id}" ${!pick.has(c.id) && have + add + c.size > cap ? 'disabled' : ''}>${D.enemies[c.kind].name}, всего ${c.size}<small>${Object.keys(c.body).map(k => `<span class="s">${dot(k)}${D.subs[k].name} ${c.body[k]}</span>`).join(' ')}</small></button>`).join('')
        + `<button class="go" style="width:100%" data-eat="1">${pick.size ? 'Съесть' : 'Уйти голодной'}</button>`;
    } else $('box').innerHTML = `<h2>Героиня погибла на волне ${S.wave}</h2><p>Убито врагов: ${S.stats.kills}<br>Выстрелов: ${S.stats.shots}<br>Сделано шипов и яда: ${S.stats.made}<br>Веществ поймано: ${S.stats.caught}, ушло в отходы: ${S.stats.waste}</p><button class="go" style="width:100%" data-new="1">Новый забег</button>`;
    $('ov').style.display = 'flex';
  }
  $('box').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.new) return start();
    if (b.dataset.eat) { S.eat([...pick]); pick.clear(); $('ov').style.display = 'none'; snd(120, 0.3, 'sawtooth', 0.06, 60); return; }
    const id = +b.dataset.id; pick.has(id) ? pick.delete(id) : pick.add(id); overlay();
  });

  // ---------- рисование ----------
  const circ = (x, y, r, f, s, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 2; g.stroke(); } };
  const text = (t, x, y, sz, c, al) => { g.font = `600 ${sz}px -apple-system,system-ui,sans-serif`; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = c || '#fff'; g.fillText(t, x, y); };
  const line = (p, w, c) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  function man(x, y, c, h, flash) { g.fillStyle = flash ? '#fff' : c; g.fillRect(x - 6, y - h * 0.62, 12, h * 0.62); circ(x, y - h * 0.78, h * 0.17, flash ? '#fff' : c); }
  function battle() {
    g.fillStyle = '#1b1220'; g.fillRect(0, 0, 400, 104); g.fillStyle = '#33202d'; g.fillRect(0, 88, 400, 16);
    g.fillStyle = '#3a2331'; g.fillRect(10, 9, 130, 10); g.fillStyle = S.hp > 35 ? '#ff5c8a' : '#ff2d2d'; g.fillRect(10, 9, 130 * S.hp / D.skin.hp, 10);
    text(Math.ceil(S.hp) + ' здоровья', 146, 14.5, 12, '#f6e9ee', 'left');
    text(S.wave ? 'Волна ' + S.wave : 'До первой волны', 390, 14.5, 12, '#dcc4cf', 'right');
    const punch = fx.find(f => f.k === 'punch'), dash = fx.find(f => f.k === 'dash'), hx = dash ? 60 + (dash.x - 80) * Math.sin(Math.min(1, dash.t / dash.T) * Math.PI) : 60;
    man(hx, 90, '#ffd7e4', 54, false); g.fillStyle = '#c22a55'; g.fillRect(hx - 9, 41, 5, 22);
    if (punch) line([[hx + 5, 64], [hx + 5 + 26 * Math.sin(punch.t / punch.T * Math.PI), 64]], 6, '#ffd7e4');
    for (const e of S.enemies) {
      const c = { tech: '#9fc3d8', guard: '#7d8bd1', soldier: '#8a9a5b' }[e.kind], h = e.kind === 'tech' ? 44 : 52; man(e.x, 90, e.dot > 0 ? '#8dff5a' : c, h, e.flash > 0);
      if (e.kind === 'soldier') line([[e.x - 3, 64], [e.x - 19, 64]], 3, '#ddd');
      g.fillStyle = '#000a'; g.fillRect(e.x - 12, 90 - h - 6, 24, 4); g.fillStyle = '#ff9a5c'; g.fillRect(e.x - 12, 90 - h - 6, 24 * Math.max(0, e.hp / e.max), 4);
    }
    S.corpses.forEach(c => { g.fillStyle = '#6d3447'; g.fillRect(c.x - 14, 84, 28, 6); });
    for (const f of fx) {
      if (f.k === 'shot') { g.globalAlpha = 1 - f.t / f.T; line([[70, 60], [f.all ? 398 : f.x, 60]], f.s === 'spike' ? 5 : f.all ? 14 : 3, col(f.s)); g.globalAlpha = 1; }
      if (f.k === 'hurt') { g.globalAlpha = 1 - f.t / f.T; if (f.far) line([[f.from - 19, 64], [66, 64]], 2, '#ffe08a'); circ(60, 66, 20, null, '#ff2d2d', 3); g.globalAlpha = 1; }
    }
  }
  function bodyShape() {
    g.beginPath(); g.ellipse(200, 46, 44, 50, 0, 0, 7); g.fillStyle = '#2b1824'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#6b3a54'; g.stroke();
    const p = new Path2D('M182 92 L182 108 Q120 112 92 128 Q60 142 52 210 L16 340 Q4 372 14 396 Q34 412 54 396 L62 350 L78 262 L80 400 Q74 470 84 560 L316 560 Q326 470 320 400 L322 262 L338 350 L346 396 Q366 412 386 396 Q396 372 384 340 L348 210 Q340 142 308 128 Q280 112 218 108 L218 92 Z');
    g.fillStyle = '#2b1824'; g.fill(p); g.stroke(p);
  }
  function veinCol(v) { return S.isNew(S.source(v.from) || v.from) && !S.isNew(v.to) && v.to.kind !== 'splitter' ? '#3f6fc4' : '#a12a44'; }
  function node(n) {
    const w = 1 + 0.05 * beatK, own = n.kind === 'villus' ? col(n.sub) : { brain: '#d98fb0', heart: '#d6304f', skin: '#e0a98f', stomach: '#b0657f', weapon: '#7f8aa8', workshop: '#cfd6e6', gland: '#5fae4a', splitter: '#a12a44' }[n.kind];
    const bad = n.state === 'hungry' && n.kind !== 'splitter', jam = n.state === 'jam' && S.outs(n).length + (S.isCrafter(n) ? 1 : 0) > 0;
    let r = n.r * (n.kind === 'heart' ? 1 + 0.16 * beatK : n.state === 'work' ? w : 1);
    if (n.kind === 'villus') { const q = pointAt(D.gut.pts, n.at); line([[n.x, n.y], q], n.grab > 0 ? 9 : 6, '#c97a94'); if (n.grab > 0) circ(q[0], q[1], 9, null, '#fff', 2); }
    circ(n.x, n.y, r, bad ? '#5d4a53' : own, sel && sel.n === n ? '#fff' : jam ? '#ff3b3b' : bad ? '#ffd23f' : '#120a10', sel && sel.n === n ? 3.5 : 2.5);
    if (n.kind === 'brain') { const q = D.stages[S.stage]; text('МОЗГ', n.x, n.y - 5, 12, '#2a0f1b'); if (q) { const all = Object.values(q.need).reduce((a, b) => a + b, 0), have = Object.keys(q.need).reduce((a, k) => a + (S.got[k] || 0), 0); g.fillStyle = '#0006'; g.fillRect(n.x - 18, n.y + 6, 36, 6); g.fillStyle = '#fff'; g.fillRect(n.x - 18, n.y + 6, 36 * have / all, 6); } }
    else if (n.kind === 'heart') { text('СЕРДЦЕ', n.x, n.y - 5, 10.5); text(Math.round(S.bpm), n.x, n.y + 9, 14); }
    else if (n.kind === 'skin') text('КОЖА', n.x, n.y, 10.5, '#2a0f1b');
    else if (n.kind === 'stomach') {
      const f = S.stomach.length, K = Math.min(26, f); for (let i = 0; i < K; i++) { const a = i * 2.4 + clock * 0.5, q = 5 + 21 * Math.sqrt(i / 26); circ(n.x + Math.cos(a) * q, n.y + Math.sin(a) * q, 3.2, col(S.stomach[f - 1 - i])); }
      text('ЖЕЛУДОК ' + f, n.x, n.y - n.r - 9, 11, '#dcc4cf');
    }
    else if (n.kind === 'weapon') { text('БОЕВОЙ', n.x, n.y - 7, 9.5); for (let i = 0; i < D.organs.weapon.ammo; i++) circ(n.x - 11 + i * 11, n.y + 6, 4.2, n.ammo[i] ? col(n.ammo[i]) : '#0005'); }
    else if (S.isCrafter(n)) {
      const O = D.organs[n.kind]; text(n.kind === 'workshop' ? 'КОСТЬ' : 'ЯД', n.x, n.y - 8, 10.5, '#1a1016');
      Object.keys(O.recipe).forEach((k, i) => { circ(n.x - 11 + i * 22, n.y + 6, 4.5, col(k), '#1a1016', 1); text(n.in[k] || 0, n.x - 2 + i * 22 - (i ? 0 : 1), n.y + 6.5, 10, '#1a1016'); });
      if (n.busy) { g.beginPath(); g.arc(n.x, n.y, n.r + 4, -1.57, -1.57 + 6.28 * n.t / O.time); g.strokeStyle = col(O.makes); g.lineWidth = 3.5; g.stroke(); }
    }
    if (bad) text('!', n.x + n.r * 0.85, n.y - n.r * 0.85, 17, '#ffd23f');
  }
  function draw() {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.restore();
    battle(); g.save(); g.translate(0, BY); bodyShape();
    line([[200, 108], [200, 200], [214, 280], [250, 300]], 9, '#432637'); line(D.gut.pts, 25, '#6b3a4d'); line(D.gut.pts, 19, '#40222f');
    S.hands.forEach(h => { if (!h.node) { g.setLineDash([5, 5]); circ(h.x, h.y, 20, null, tool === 'weapon' ? '#fff' : '#8a5570', 2); g.setLineDash([]); text('кисть', h.x, h.y, 10.5, '#c9a5b5'); } });
    for (const v of S.veins) { const on = sel && sel.v === v; line(v.pts, on ? 13 : 10, on ? '#fff' : v.jam ? '#5e2a35' : veinCol(v)); line(v.pts, 6.5, '#1c0d14'); }
    for (const v of S.veins) for (const i of v.items) { const q = pointAt(v.pts, i.d); circ(q[0], q[1], i.s === 'spike' ? 5 : 4.2, col(i.s)); }
    for (const i of S.gut) { const q = pointAt(D.gut.pts, i.d); circ(q[0], q[1] + Math.sin(i.id + clock * 5) * 3, 4.4, col(i.s)); }
    text('отходы', 176, 555, 10.5, '#c9a5b5');
    S.nodes.forEach(node);
    if (sel && sel.v) circ(sel.x, sel.y, 7, '#fff');
    if (drag && drag.moved && drag.n) {
      const ok = S.maxOuts(drag.n) > 0, b = nodeAt(drag.cx, drag.cy, 14), c = b && b !== drag.n && S.canConnect(drag.n, b); line([[drag.n.x, drag.n.y], ...drag.pts.slice(1), [drag.cx, drag.cy]], 7, !ok ? '#777' : c ? (c.ok ? '#7dff9b' : '#ff5555') : '#ff7aa6');
      if (ok) S.nodes.forEach(n => { if (n !== drag.n && S.canConnect(drag.n, n).ok) circ(n.x, n.y, n.r + 7, null, '#7dff9b', 2.5); });
    }
    if (tool && ghost) { const c = S.canPlace(tool, ghost[0], ghost[1]); circ(c.ok ? c.x : ghost[0], c.ok ? c.y : ghost[1], D.organs[tool].r, c.ok ? '#7dff9b88' : '#ff555588', c.ok ? '#7dff9b' : '#ff5555'); }
    for (const f of fx) if (f.k === 'ring') { g.globalAlpha = 1 - f.t / f.T; circ(f.n.x, f.n.y, f.n.r + 26 * f.t / f.T, null, f.c, 3); g.globalAlpha = 1; }
    g.restore();
  }
  function events() {
    for (const e of S.ev) {
      if (e.e === 'beat') { beatK = 1; snd(58, 0.13, 'sine', 0.16, 38); }
      if (e.e === 'catch') { combo = comboT > 0 ? Math.min(12, combo + 1) : 0; comboT = 0.9; snd(330 * Math.pow(1.0595, combo), 0.07, 'sine', 0.035); }
      if (e.e === 'made') { fx.push({ k: 'ring', n: e.n, c: '#fff', t: 0, T: 0.4 }); snd(520, 0.09, 'triangle', 0.05, 700); }
      if (e.e === 'heal') fx.push({ k: 'ring', n: S.skin, c: '#7dff9b', t: 0, T: 0.5 });
      if (e.e === 'punch') { fx.push({ k: 'punch', t: 0, T: 0.22 }); snd(110, 0.08, 'square', 0.04, 70); }
      if (e.e === 'dash') { fx.push({ k: 'dash', x: e.x, t: 0, T: 0.4 }); snd(130, 0.12, 'square', 0.04, 60); }
      if (e.e === 'shot') { fx.push({ k: 'shot', s: e.s, x: e.x, all: e.all, t: 0, T: 0.22 }); snd(e.s === 'spike' ? 760 : e.all ? 210 : 500, 0.12, 'sawtooth', 0.05, 120); }
      if (e.e === 'hurt') { fx.push({ k: 'hurt', from: e.from, far: e.far, t: 0, T: 0.25 }); snd(90, 0.1, 'sawtooth', 0.04, 50); }
      if (e.e === 'stage') { say('Мозг придумал: ' + D.organs[e.opens].name.toLowerCase() + '!'); msgT = 5; for (let i = 0; i < 3; i++) fx.push({ k: 'ring', n: S.brain, c: '#fff', t: -i * 0.2, T: 0.9 }); [0, 4, 7, 12].forEach((q, i) => setTimeout(() => snd(392 * Math.pow(1.0595, q), 0.3, 'triangle', 0.1), i * 110)); }
    }
    S.ev.length = 0;
  }
  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; requestAnimationFrame(frame);
    if (!paused && S.mode !== 'feast' && S.mode !== 'dead') { clock += dt * speed; for (let i = 0; i < speed; i++) S.step(dt); }
    beatK = Math.max(0, beatK - dt * 4); comboT -= dt; msgT -= dt; fx.forEach(f => { f.t += dt; }); fx = fx.filter(f => f.t < f.T); events();
    fx.forEach(f => { if (f.t < 0) f.t = Math.min(f.t, 0); });
    if (S.mode !== shownMode) { shownMode = S.mode; if (S.mode === 'feast' || S.mode === 'dead') { sel = null; drag = null; tool = null; overlay(); } }
    draw(); panel();
  }
  start(); resize(); requestAnimationFrame(frame);
})();
