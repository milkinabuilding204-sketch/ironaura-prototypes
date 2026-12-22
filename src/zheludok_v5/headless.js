// Гоняет ui.js из собранного файла без браузера: ищет зависания и ошибки
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(process.argv[2], 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
console.log('скриптов', scripts.length, scripts.map(s => s.length).join(','));
const els = {}, all = [];
function el(id) {
  const o = { id, style: {}, dataset: {}, _l: {}, clientWidth: 390, clientHeight: 480, children: [], classList: { toggle() { }, add() { }, remove() { } },
    appendChild(c) { this.children.push(c); }, addEventListener(t, f) { this._l[t] = f; }, querySelectorAll() { return []; }, getBoundingClientRect() { return { left: 0, top: 0, width: 390, height: 480 }; } };
  if (id === 'c') o.getContext = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => { }, set: (t, k, v) => { t[k] = v; return true; } });
  all.push(o); return o;
}
let raf = null; const timers = [];
const ctx = { console, Math, Date, JSON, devicePixelRatio: 3, performance: { now: () => Date.now() }, setTimeout: (f, d) => timers.push(f), addEventListener() { }, requestAnimationFrame: f => { raf = f; },
  document: { getElementById: id => els[id] = els[id] || el(id), createElement: () => el('new'), querySelectorAll: () => [] } };
ctx.window = ctx; vm.createContext(ctx);
scripts.forEach((s, i) => { const t = Date.now(); vm.runInContext(s, ctx, { timeout: 20000, filename: 'script' + i }); console.log('скрипт', i, 'выполнен за', Date.now() - t, 'мс'); });
let now = 0, worst = 0; const frame = () => { const f = raf; raf = null; ctx.__f = f; ctx.__n = now += 16.7; const t = Date.now(); vm.runInContext('__f(__n)', ctx, { timeout: 15000 }); worst = Math.max(worst, Date.now() - t); while (timers.length) timers.shift()(); };
for (let i = 0; i < 60; i++) frame(); console.log('60 пустых кадров, худший', worst, 'мс');
els.eat.onclick(); els.eat.onclick(); worst = 0; for (let i = 0; i < 400; i++) frame();
console.log('400 кадров с едой, худший', worst, 'мс, внутри', ctx.G.p.length, JSON.stringify(ctx.G.st));
ctx.ST.D.jackpot = 1; worst = 0; for (let i = 0; i < 400; i++) frame();
console.log('джекпоты', ctx.G.st.jack, 'худший кадр', worst, 'мс');
