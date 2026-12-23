/* Toss a Coin · Drumheller Wishes
   A phone web app: write a wish, sign a coin, toss it into Drumheller Fountain, and read the wishes others left.
   Everything runs in the browser. Coins you toss are kept in this browser's localStorage. */
'use strict';

const V = '?v=20261222a'; // bump with every asset change, here and in index.html

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- data ---------- */
const FINISHES = [
  { k: 'gold',   label: 'Gold',   src: 'assets/coin-gold.svg' + V,   ink: '#6E4E12' },
  { k: 'silver', label: 'Silver', src: 'assets/coin-silver.svg' + V, ink: '#4F5566' },
  { k: 'copper', label: 'Copper', src: 'assets/coin-copper.svg' + V, ink: '#6A3216' },
  { k: 'lilac',  label: 'Lilac',  src: 'assets/coin-lilac.svg' + V,  ink: '#45307E' },
];
const PENS = [['Ink', '#1C2033'], ['White', '#FFFFFF'], ['Red', '#C8324F'], ['Blue', '#2F63C7'], ['Green', '#2E7D4F'], ['Purple', '#6B3FA0']];
const DOODLES = { // drawn on a 200 x 200 coin
  star: 'M100 52 L107.1 70.3 L126.6 71.3 L111.4 83.7 L116.5 102.7 L100 92 L83.5 102.7 L88.6 83.7 L73.4 71.3 L92.9 70.3 Z',
  heart: 'M100 104 C62 82 72 50 100 68 C128 50 138 82 100 104 Z',
  smile: 'M126 80 A26 26 0 1 1 74 80 A26 26 0 1 1 126 80 M88 86 Q100 98 112 86 M91 72 L91 74 M109 72 L109 74',
  mountain: 'M56 102 L88 60 L104 82 L116 70 L144 102',
};
const THEMES = ['All', 'School', 'Family', 'Seattle', 'Career'];
const THEME_WORDS = {
  School: /\b(exams?|class(es)?|quarter|midterms?|finals?|grad\w*|stud\w*|research|thesis|phd|degree|gpa|school|course\w*|professor|lab)\b/i,
  Family: /\b(mom|dad|mum|mother|father|grandma|grandpa|grand\w+|family|sister|brother|parents?|aunt|uncle|cousin|niece|nephew|kids?)\b/i,
  Career: /\b(jobs?|internships?|careers?|work|offers?|hired|interviews?|company|startup)\b/i,
  Seattle: /\b(seattle|home|rainier|campus|uw|husk(y|ies)|city|friends?)\b/i,
};
const SAMPLES = [
  { id: 'DF-1183', sig: 'Mika', finish: 'silver', doodle: 'star', wish: 'Pass my qualifying exam this spring.', date: '2026-11-12', theme: 'School' },
  { id: 'DF-1176', sig: 'JL', finish: 'copper', doodle: 'heart', wish: 'That my grandma gets to visit Seattle next year.', date: '2026-11-10', theme: 'Family' },
  { id: 'DF-1171', sig: 'Ari', finish: 'lilac', doodle: '', wish: '', priv: true, date: '2026-11-09', theme: '' },
  { id: 'DF-1164', sig: 'T.S.', finish: 'gold', doodle: 'smile', wish: 'Find a summer internship I actually love.', date: '2026-11-07', theme: 'Career' },
  { id: 'DF-1152', sig: 'Dan', finish: 'silver', doodle: 'mountain', wish: 'Clear skies so we can see Mt. Rainier at graduation.', date: '2026-11-03', theme: 'School' },
].map(c => ({
  ...c, sample: true,
  items: [
    ...(c.doodle ? [{ t: 'svg', d: DOODLES[c.doodle], c: '#1C2033', w: 5 }] : []),
    { t: 'text', s: c.sig, c: '#1C2033', y: c.doodle ? 0.66 : 0.5, size: 0.2 },
  ],
}));

const KEY = 'toss-a-coin:coins:v1', SAME_KEY = 'toss-a-coin:same:v1';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
let mine = load(KEY, []);
const same = new Set(load(SAME_KEY, []));
const allCoins = () => [...mine.slice().reverse().map(c => ({ ...c, mine: true })), ...SAMPLES];
const findCoin = id => allCoins().find(c => c.id === id);

const pad2 = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const fmtDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
const guessTheme = text => Object.keys(THEME_WORDS).find(k => THEME_WORDS[k].test(text)) || '';
function newId() {
  const taken = new Set(allCoins().map(c => c.id));
  let id; do { id = 'DF-' + (1200 + Math.floor(Math.random() * 8800)); } while (taken.has(id));
  return id;
}

/* ---------- drawing coins ---------- */
const faces = {}; let sceneImg = null;
const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function drawFace(g, S, finish) {
  g.clearRect(0, 0, S, S);
  const img = faces[finish];
  if (img) g.drawImage(img, 0, 0, S, S);
  else { g.fillStyle = '#E8BE5C'; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill(); }
}
/* Strokes are [x, y] or [x, y, k], where k scales the line's width at that point. Coins saved before k existed still draw as before. */
function strokeLine(g, S, it) {
  const p = it.pts.map(([x, y, k = 1]) => [x * S, y * S, k * it.w * S]);
  if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], p[0][2] / 2, 0, Math.PI * 2); g.fill(); return; }
  if (it.pts.every(q => q.length < 3)) {
    g.lineWidth = it.w * S; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke(); return;
  }
  let [x, y, w] = p[0];
  for (let i = 1; i < p.length; i++) { // curve through the midpoints, easing the width along the way
    const c = p[i], n = p[i + 1], end = n ? [(c[0] + n[0]) / 2, (c[1] + n[1]) / 2, (c[2] + n[2]) / 2] : c;
    const [ax, ay, aw] = [x, y, w], parts = 5;
    for (let k = 1; k <= parts; k++) {
      const t = k / parts, m = 1 - t;
      const nx = m * m * ax + 2 * m * t * c[0] + t * t * end[0], ny = m * m * ay + 2 * m * t * c[1] + t * t * end[1];
      g.lineWidth = aw + (end[2] - aw) * t; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny;
    }
    w = end[2];
  }
}
function drawItem(g, S, it) {
  if (it.t === 'line') strokeLine(g, S, it);
  else if (it.t === 'svg') { g.scale(S / 200, S / 200); g.lineWidth = it.w; g.stroke(new Path2D(it.d)); }
  else if (it.t === 'text') {
    g.font = `700 ${Math.round(it.size * S)}px Caveat, "Bradley Hand", cursive`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.s, S / 2, it.y * S, S * 0.66);
  }
}
function drawItems(g, S, items) {
  g.save();
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.475, 0, Math.PI * 2); g.clip();
  g.lineCap = g.lineJoin = 'round';
  for (const it of items) for (const lip of [true, false]) { // a thin lip of light under each mark makes it look cut into the metal
    g.save();
    g.strokeStyle = g.fillStyle = lip ? (it.c === '#FFFFFF' ? 'rgba(40,28,20,.5)' : 'rgba(255,255,255,.6)') : it.c;
    if (lip) g.translate(S * 0.0045, S * 0.0055);
    drawItem(g, S, it);
    g.restore();
  }
  g.restore();
}
const coinCache = new Map();
function coinURL(coin, size = 360, cache = true) {
  const key = coin.id + ':' + size;
  if (cache && coinCache.has(key)) return coinCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); drawFace(g, size, coin.finish); drawItems(g, size, coin.items || []);
  const url = cv.toDataURL('image/png');
  if (cache) coinCache.set(key, url);
  return url;
}
function backURL(coin, size = 460) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); drawFace(g, size, coin.finish);
  const ink = (FINISHES.find(f => f.k === coin.finish) || FINISHES[0]).ink;
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${size * 0.05}px Georgia, serif`;
  g.fillText('TOSSED AT', size / 2, size * 0.36);
  g.font = `800 ${size * 0.085}px "Bricolage Grotesque", sans-serif`;
  g.fillText('Drumheller', size / 2, size * 0.46); g.fillText('Fountain', size / 2, size * 0.55);
  g.font = `700 ${size * 0.05}px Georgia, serif`;
  g.fillText(fmtDate(coin.date).toUpperCase(), size / 2, size * 0.66);
  return cv.toDataURL('image/png');
}

/* ---------- small helpers ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
const buzz = pattern => { try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) {} };
/* Arrow keys move between the options of a radio group or tab list, as screen reader users expect. */
function arrowKeys(box) {
  box.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
    const all = $$('button', box), i = all.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const next = all[(i + step + all.length) % all.length]; next.focus(); next.click();
  });
}
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  kids.flat().forEach(k => k != null && n.append(k));
  return n;
}
const svgUse = id => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const publicWish = c => (c.priv && !c.mine) ? '' : c.wish;

/* ---------- the world behind the screens ----------
   A single tall place. Each screen looks at a different height of it, and moving between screens moves the view. */
const World = (() => {
  const land = $('#land'), deep = $('#deep'), water = $('#water'), g = water.getContext('2d');
  const { CX, CY, SURFACE, stamp, dab, hash, frac } = Fountain;
  let W = 0, H = 0, s = 1, wide = false, homeX = 0, homeY = 0, place = 'home', cam = { x: 0, y: 0 }, move = null;
  let raf = 0, last = 0, clock = 3, paused = reduceMotion, held = false;

  function measure() {
    W = innerWidth; H = innerHeight; wide = W >= 820;
    homeX = wide ? W * 0.72 : W / 2;
    const panel = $('.home-panel');
    homeY = wide ? H * 0.66 : (panel.offsetHeight ? panel.offsetTop : H - 318) - 58;
    s = wide ? Math.min(2.8, Math.max(H / 640, W * 0.72 / 1190, 0.6)) : Math.max(0.62, Math.min(W / 375, (homeY - 88) / 218));
    const d = Math.min(wide ? 1.5 : 2, devicePixelRatio || 1);
    water.width = W * d; water.height = H * d;
    // the still scene is painted once, only as wide as this window needs
    const lw = W + homeX - W / 2, lh = SURFACE * s, q = Math.min(d, Math.sqrt(12e6 / (lw * lh)));
    land.width = lw * q; land.height = lh * q; land.style.width = lw + 'px'; land.style.height = lh + 'px';
    if (sceneImg) { const c = land.getContext('2d'); c.scale(q * s, q * s); c.drawImage(sceneImg, homeX / s - CX, 0, 2400, 1700); }
  }
  const tossY = () => wide ? H * 0.6 : Math.min(H * 0.53, H - 216 - 44 * s);
  function view(name) {
    const home = CY - homeY / s, x = W / 2;
    return {
      home: { x: homeX, y: home },
      map: { x: homeX, y: Math.max(0, home - 150) },
      wish: { x, y: 880 },
      camera: { x, y: wide ? 850 : CY - H * 0.3 / s },
      toss: { x, y: CY - tossY() / s },
      done: { x, y: SURFACE + 24 / s },
      view: { x, y: SURFACE + 110 / s },
      coll: { x, y: SURFACE + 190 / s },
    }[name];
  }
  function under(t, top) { // below the surface; top is where the surface sits on screen
    const white = dab('255,255,255'), aqua = dab('170,230,226'), gold = dab('255,214,130');
    if (top > -20) {
      g.globalAlpha = 1; g.beginPath(); g.moveTo(0, top + 3);
      for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, top - 7 + Math.sin(x * 0.021 + t * 1.7) * 4 + Math.sin(x * 0.05 - t * 2.3) * 2);
      g.lineTo(W, top + 3); g.fillStyle = '#4FA3A5'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.stroke();
    }
    for (let i = 0; i < 7; i++) { // shafts of last light
      const x = W * ((i + 0.5) / 7 + Math.sin(t * 0.13 + i * 2.1) * 0.05), w = W * (0.035 + hash(i) * 0.06), lean = W * 0.16, len = H * (0.7 + hash(i + 5) * 0.4);
      const f = g.createLinearGradient(0, top, 0, top + len); f.addColorStop(0, 'rgba(255,226,200,.17)'); f.addColorStop(1, 'rgba(255,226,200,0)');
      g.globalAlpha = 0.45 + 0.4 * Math.sin(t * 0.5 + i * 1.7); g.fillStyle = f;
      g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x + w / 2, top); g.lineTo(x + w * 1.5 + lean, top + len); g.lineTo(x - w * 1.2 + lean, top + len); g.fill();
    }
    const n = Math.round(W / 11);
    for (let i = 0; i < n; i++) { // other coins, too far down to read
      const wink = Math.max(0, Math.sin(t * (0.5 + hash(i) * 0.7) + i * 2.4)), y = top + H * (0.62 + hash(i + 40) * 0.95), r = 1.5 + hash(i + 80) * 3;
      stamp(g, gold, hash(i + 20) * W, y, r * 1.9, r * 0.9, 0.16 + wink ** 6 * 0.84);
    }
    for (let i = 0; i < 24; i++) { // bubbles
      const p = frac(t * (0.035 + hash(i) * 0.03) + hash(i + 7)), r = 1 + hash(i + 3) * 2.6;
      g.globalAlpha = 0.5 * Math.sin(p * Math.PI); g.strokeStyle = '#DFF6F3'; g.lineWidth = 1;
      g.beginPath(); g.arc(hash(i + 11) * W + Math.sin(t * 0.9 + i) * 7, top + H * 1.25 * (1 - p), r, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 16; i++) stamp(g, i % 2 ? aqua : white, frac(hash(i + 31) + t * 0.006) * (W + 160) - 80, top + 20 + hash(i + 61) * H * 0.34, 40 + hash(i) * 60, 2.5, 0.09 + 0.08 * Math.sin(t * 1.1 + i));
  }
  function render() {
    const d = water.width / W, top = (SURFACE - cam.y) * s;
    land.style.transform = `translate3d(${cam.x - homeX}px,${-cam.y * s}px,0)`;
    deep.style.transform = `translate3d(0,${Math.max(-H * 0.5, top)}px,0)`;
    land.style.visibility = top > -10 ? 'visible' : 'hidden'; deep.style.visibility = top < H + 10 ? 'visible' : 'hidden';
    g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (held) return;
    if (top > 0) {
      g.save(); g.beginPath(); g.rect(0, 0, W, top); g.clip(); g.translate(cam.x - CX * s, -cam.y * s); g.scale(s, s);
      Fountain.draw(g, clock, { x0: CX - cam.x / s, x1: CX + (W - cam.x) / s, y0: cam.y, y1: cam.y + H / s }); g.restore();
    }
    if (top < H) under(clock, top);
  }
  function tick(now) {
    raf = 0; const dt = Math.min(0.1, (now - last) / 1000);
    if (move) {
      const p = Math.min(1, (now - move.t0) / move.ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      cam = { x: move.from.x + (move.to.x - move.from.x) * e, y: move.from.y + (move.to.y - move.from.y) * e };
      if (p === 1) move = null;
    } else if (dt < 0.028) return wake(); // about 30 frames a second is plenty for drifting water, and kinder to batteries
    last = now; if (!paused) clock += dt;
    render(); wake();
  }
  function wake() { if (!raf && !document.hidden && !held && (move || !paused)) raf = requestAnimationFrame(tick); }
  function go(name, jump) {
    place = name; if (name === 'home') { const was = s; measure(); if (was !== s) jump = true; }
    const to = view(name); last = performance.now();
    if (jump || reduceMotion) { cam = to; move = null; render(); }
    else if (Math.abs(to.y - cam.y) + Math.abs(to.x - cam.x) > 1) move = { from: cam, to, t0: last, ms: Math.min(1250, 700 + Math.abs(to.y - cam.y) * 0.7) };
    wake();
  }
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  return {
    go, resize() { measure(); go(place, true); },
    hold(on) { if (held === on) return; held = on; last = performance.now(); render(); wake(); }, // the real fountain is showing instead
    pause(on) { paused = on; last = performance.now(); wake(); },
    ring() { const y = tossY() + 6 * s, w = Math.min(W - 24, 352 * s), h = 88 * s; return { x: (W - w) / 2, y: y - h / 2, w, h }; },
  };
})();

/* ---------- draft (the coin being made) ---------- */
const draft = { finish: 'gold', pen: 0, items: [], history: [], wish: '', share: true, ready: false, tossed: false };
function resetDraft() {
  Object.assign(draft, { finish: 'gold', pen: 0, items: [], history: [], wish: '', share: true, ready: false, tossed: false });
  $('#wishText').value = ''; $('#shareWish').checked = true; $('#typeRow').hidden = true; $('#textBtn').setAttribute('aria-expanded', 'false');
}
const draftCoin = () => ({ id: 'draft', finish: draft.finish, items: draft.items });

/* ---------- 3 · wish + coin ---------- */
const baseCv = $('#base'), inkCv = $('#ink'), bg = baseCv.getContext('2d'), ig = inkCv.getContext('2d');
const S = baseCv.width;
function redrawBase() { drawFace(bg, S, draft.finish); }
let inkQueued = false;
function redrawInk() {
  if (inkQueued) return; inkQueued = true;
  requestAnimationFrame(() => { inkQueued = false; ig.clearRect(0, 0, S, S); drawItems(ig, S, draft.items); $('#drawHere').hidden = draft.items.length > 0; });
}
function snapshot() { draft.history.push(draft.items.map(i => ({ ...i, pts: i.pts ? i.pts.slice() : undefined }))); if (draft.history.length > 60) draft.history.shift(); }

function buildPickers() {
  $('#pens').replaceChildren(...PENS.map(([name, c], i) => el('button', {
    type: 'button', role: 'radio', 'aria-label': name + ' pen', onclick: () => { draft.pen = i; syncPickers(); },
  }, el('i', { style: `background:${c}` }))));
  $('#finishes').replaceChildren(...FINISHES.map(f => el('button', {
    type: 'button', role: 'radio', 'aria-label': f.label + ' coin', title: f.label, onclick: () => setFinish(f.k),
  }, el('img', { src: f.src, alt: '' }))));
  [$('#pens'), $('#finishes'), $('.tabs')].forEach(arrowKeys);
}
function syncPickers() {
  const mark = (all, on) => all.forEach((b, i) => { b.setAttribute('aria-checked', String(i === on)); b.tabIndex = i === on ? 0 : -1; });
  mark($$('#pens button'), draft.pen); mark($$('#finishes button'), FINISHES.findIndex(f => f.k === draft.finish));
}
function setFinish(k) { // turn the coin over to show the new metal
  if (draft.finish === k) return;
  draft.finish = k; syncPickers();
  if (reduceMotion) return redrawBase();
  $('#coinStage').animate([{ transform: 'perspective(700px) rotateY(0)' }, { transform: 'perspective(700px) rotateY(90deg)' }], { duration: 130, easing: 'ease-in' }).onfinish = () => {
    redrawBase();
    $('#coinStage').animate([{ transform: 'perspective(700px) rotateY(-90deg)' }, { transform: 'perspective(700px) rotateY(0)' }], { duration: 380, easing: 'cubic-bezier(.2,1.5,.4,1)' });
  };
}

let stroke = null;
function inkXY(e) { const r = inkCv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
const round3 = v => Math.round(v * 1000) / 1000;
/* The pen behaves like an engraver's tool: slow strokes cut wide, quick ones thin out, and lines taper as you lift. A stylus uses its real pressure. */
function addPoint(e) {
  const p = inkXY(e), q = stroke.pts[stroke.pts.length - 1], dist = Math.hypot(p[0] - q[0], p[1] - q[1]);
  if (dist < 0.006) return;
  const speed = dist / Math.max(4, e.timeStamp - stroke.at) * 1000; stroke.at = e.timeStamp;
  const want = e.pointerType === 'pen' && e.pressure ? 0.45 + e.pressure * 1.3 : 1.5 - Math.min(0.95, speed * 0.42);
  stroke.pts.push([round3(p[0]), round3(p[1]), round3(q[2] + (want - q[2]) * 0.28)]); redrawInk();
}
inkCv.addEventListener('pointerdown', e => {
  if (stroke || e.button) return;
  e.preventDefault(); inkCv.setPointerCapture(e.pointerId); snapshot();
  const [x, y] = inkXY(e);
  stroke = { t: 'line', c: PENS[draft.pen][1], w: 0.024, pts: [[round3(x), round3(y), 1.05]] };
  Object.defineProperty(stroke, 'at', { value: e.timeStamp, writable: true }); // timing is only for drawing, never saved
  Object.defineProperty(stroke, 'pid', { value: e.pointerId });
  draft.items.push(stroke); redrawInk();
});
inkCv.addEventListener('pointermove', e => {
  if (!stroke || e.pointerId !== stroke.pid) return;
  const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (all.length ? all : [e]).forEach(addPoint);
});
['pointerup', 'pointercancel'].forEach(t => inkCv.addEventListener(t, e => {
  if (!stroke || e.pointerId !== stroke.pid) return;
  const p = stroke.pts, n = Math.min(4, p.length - 2); for (let i = 0; i < n; i++) p[p.length - 1 - i][2] = round3(p[p.length - 1 - i][2] * (0.4 + i * 0.16));
  stroke = null; redrawInk();
}));
$('#undoBtn').onclick = () => { if (!draft.history.length) { toast('Nothing to undo'); return; } draft.items = draft.history.pop(); redrawInk(); };
$('#clearBtn').onclick = () => { if (!draft.items.length) return; snapshot(); draft.items = []; redrawInk(); };
$('#textBtn').onclick = () => {
  const row = $('#typeRow'); row.hidden = !row.hidden;
  $('#textBtn').setAttribute('aria-expanded', String(!row.hidden));
  if (!row.hidden) $('#typeInput').focus();
};
$('#typeRow').addEventListener('submit', e => {
  e.preventDefault();
  const s = $('#typeInput').value.trim(); if (!s) return;
  const n = draft.items.filter(i => i.t === 'text').length;
  snapshot(); draft.items.push({ t: 'text', s, c: PENS[draft.pen][1], y: [0.66, 0.36, 0.5, 0.8][n % 4], size: 0.16 });
  $('#typeInput').value = ''; $('#typeRow').hidden = true; $('#textBtn').setAttribute('aria-expanded', 'false'); redrawInk();
});
$('#wishText').addEventListener('input', e => { draft.wish = e.target.value; $('#wishCount').textContent = `${draft.wish.length}/160`; });
$('#shareWish').addEventListener('change', e => { draft.share = e.target.checked; });
$('#toToss').onclick = () => {
  if (!draft.items.length) { toast('Sign or draw on your coin first. You can also type with Aa.'); if (!reduceMotion) $('#coinStage').animate([{ transform: 'none' }, { transform: 'rotate(-4deg) scale(1.03)' }, { transform: 'rotate(3deg) scale(1.03)' }, { transform: 'none' }], 420); return; }
  draft.wish = $('#wishText').value; draft.ready = true; coinCache.delete('draft:360');
  location.hash = camPref === null ? 'camera' : 'toss';
};

/* ---------- 4 · camera primer ---------- */
let camPref = null; // null: not asked yet this visit · 'on' · 'off'
$('#camYes').onclick = () => { camPref = 'on'; location.hash = 'toss'; };
$('#camNo').onclick = () => { camPref = 'off'; location.hash = 'toss'; };

/* ---------- 5 · toss ---------- */
const tossSec = $('#s-toss'), ring = $('#ring'), tc = $('#tossCoin'), video = $('#cam');
let stream = null, ringBox = null, ringMoved = false, tossed = false;

function camRing() { const W = tossSec.clientWidth, H = tossSec.clientHeight; const w = W * 0.8; return { x: (W - w) / 2, y: H * 0.56, w, h: w * 0.24 }; }
function placeRing() {
  if (!stream || !ringMoved) ringBox = stream ? camRing() : World.ring();
  Object.assign(ring.style, { left: ringBox.x + 'px', top: ringBox.y + 'px', width: ringBox.w + 'px', height: ringBox.h + 'px' });
}
function applyCam() {
  const on = !!stream;
  video.hidden = !on; World.hold(on); tossSec.classList.toggle('live', on);
  $('#camToggle').setAttribute('aria-pressed', String(on));
  $('#camLabel').textContent = on ? 'Camera on' : 'Camera off';
  ring.classList.toggle('drag', on);
  $('#aimText').hidden = !on;
  placeRing();
}
let asking = false;
async function camOn() {
  if (stream) return applyCam();
  if (asking) return; asking = true;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (current !== 'toss' || document.hidden || camPref !== 'on') { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; video.srcObject = s; await video.play().catch(() => {});
  } catch (e) {
    stream = null; camPref = 'off';
    if (current === 'toss') toast('Camera isn’t available, so you’ll see the drawn fountain instead.');
  } finally { asking = false; }
  applyCam();
}
function camOff() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; applyCam(); }
$('#camToggle').onclick = () => { if (tossed) return; if (stream) { camPref = 'off'; camOff(); } else { camPref = 'on'; camOn(); } };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  else if (current === 'toss' && camPref === 'on' && !tossed) camOn();
});
addEventListener('resize', () => { World.resize(); if (current === 'toss') { placeRing(); sizeFx(); } });

let ringDrag = null;
ring.addEventListener('pointerdown', e => { if (!stream) return; ring.setPointerCapture(e.pointerId); ringDrag = { x: e.clientX, y: e.clientY, bx: ringBox.x, by: ringBox.y }; });
ring.addEventListener('pointermove', e => {
  if (!ringDrag) return;
  const W = tossSec.clientWidth, H = tossSec.clientHeight;
  ringBox.x = Math.min(W - ringBox.w * 0.3, Math.max(-ringBox.w * 0.7, ringDrag.bx + e.clientX - ringDrag.x));
  ringBox.y = Math.min(H - 220, Math.max(120, ringDrag.by + e.clientY - ringDrag.y));
  ringMoved = true; placeRing();
});
['pointerup', 'pointercancel'].forEach(t => ring.addEventListener(t, () => { ringDrag = null; }));

function enterToss() {
  tossed = false; ringMoved = false;
  tc.style.transform = ''; tc.style.visibility = ''; ring.classList.remove('off');
  tc.src = coinURL(draftCoin(), 360, false);
  $('#swipeHint').classList.remove('gone'); $('#tapToss').classList.remove('gone'); $('#tapToss').disabled = false;
  const w = draft.wish.trim(); $('#wishChip').hidden = !w; $('#wishChip').textContent = w;
  sizeFx();
  if (camPref === 'on') camOn(); else applyCam();
}

let coinDrag = null;
tc.addEventListener('pointerdown', e => { if (tossed) return; e.preventDefault(); tc.setPointerCapture(e.pointerId); coinDrag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 }; });
tc.addEventListener('pointermove', e => {
  if (!coinDrag) return;
  coinDrag.dx = e.clientX - coinDrag.x; coinDrag.dy = e.clientY - coinDrag.y;
  // it lifts with the finger and leans the way it's going
  tc.style.transform = `translate(${coinDrag.dx * 0.5}px, ${Math.min(14, coinDrag.dy)}px) rotate(${Math.max(-16, Math.min(16, coinDrag.dx * 0.12))}deg)`;
});
function endCoinDrag() {
  if (!coinDrag) return; const d = coinDrag; coinDrag = null;
  const v = -d.dy / Math.max(1, performance.now() - d.t);
  if (d.dy < -80 || (d.dy < -30 && v > 0.5)) return toss(Math.min(1, Math.max(0, v / 2)));
  const from = tc.style.transform; tc.style.transform = '';
  if (!reduceMotion && from) tc.animate([{ transform: from }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  if (Math.abs(d.dy) < 10) toast('Swipe up on the coin to toss it');
}
tc.addEventListener('pointerup', endCoinDrag); tc.addEventListener('pointercancel', endCoinDrag);
$('#tapToss').onclick = () => toss();

let lastCoinId = null, saved = true;
function toss(power = 0.35) {
  if (tossed) return; tossed = true;
  $('#swipeHint').classList.add('gone'); $('#tapToss').classList.add('gone'); $('#tapToss').disabled = true; ring.classList.add('off');
  const sec = tossSec.getBoundingClientRect(), r = ring.getBoundingClientRect(), c = tc.getBoundingClientRect();
  const a = Math.PI * (0.12 + Math.random() * 0.76), k = 0.35 + Math.random() * 0.4; // in front of the column, where you can see it land
  const tx = r.left + r.width / 2 + Math.cos(a) * r.width / 2 * k, ty = r.top + r.height / 2 + Math.sin(a) * r.height / 2 * k;
  const coin = {
    id: newId(), finish: draft.finish, items: draft.items, wish: draft.wish.trim().slice(0, 160),
    priv: !draft.share, date: todayISO(), theme: guessTheme(draft.wish),
  };
  mine.push(coin);
  saved = store(KEY, mine);
  lastCoinId = coin.id; draft.tossed = true;
  const land = () => {
    if (current !== 'toss') return;
    tc.style.visibility = 'hidden'; splash(tx - sec.left, ty - sec.top, r.width / 320); buzz([18, 50, 28]);
    setTimeout(() => { if (current === 'toss') location.hash = 'done'; }, reduceMotion ? 700 : 1150);
  };
  if (reduceMotion) return land();
  buzz(12); fly(c, tx, ty, sec, power, land);
}
/* The coin's flight: a real arc, shrinking with distance and tumbling end over end, trailing a few sparks. */
function fly(c, tx, ty, sec, power, done) {
  const x0 = c.left + c.width / 2, y0 = c.top + c.height / 2, base = tc.offsetTop + tc.offsetHeight / 2 + $('.toss-foot').getBoundingClientRect().top, cx = innerWidth / 2;
  const peak = Math.min(y0 - sec.top - 90, sec.height * (0.3 + power * 0.14) + (y0 - ty) * 0.4), ms = 880 + power * 160, t0 = performance.now();
  tc.style.boxShadow = 'none';
  const step = now => {
    if (current !== 'toss') { tc.style.boxShadow = ''; return; }
    const p = Math.min(1, (now - t0) / ms), x = x0 + (tx - x0) * p, y = y0 + (ty - y0) * p - peak * 4 * p * (1 - p) * (1 - p * 0.35);
    const size = 1 - 0.88 * (1 - (1 - p) ** 1.8), spin = p * 360 * 3;
    tc.style.transform = `translate(${x - cx}px, ${y - base}px) perspective(600px) scale(${size}) rotateZ(${p * 40}deg) rotateX(${spin}deg)`;
    if (p > 0.08) spark(x - sec.left, y - sec.top, size);
    if (p < 1) requestAnimationFrame(step); else { tc.style.boxShadow = ''; done(); }
  };
  requestAnimationFrame(step);
}

/* splash: a crown of water, a bead that jumps back up, ripples, and a flash of gold light */
const fx = $('#fx'), fg = fx.getContext('2d');
let drops = [], rings = [], flash = null, raf = 0, fxLast = 0;
function sizeFx() { const d = Math.min(2, devicePixelRatio || 1); fx.width = tossSec.clientWidth * d; fx.height = tossSec.clientHeight * d; fg.setTransform(d, 0, 0, d, 0, 0); }
function spark(x, y, size) { drops.push({ x: x + (Math.random() - 0.5) * 50 * size, y: y + (Math.random() - 0.5) * 50 * size, vx: 0, vy: 10, g: 60, floor: 1e5, r: 1 + Math.random() * 1.8, life: 0.45, age: 0, gold: true }); runFx(); }
function splash(x, y, k) {
  k = Math.max(0.8, k);
  for (let i = 0; i < 5; i++) rings.push({ x, y, max: (34 + i * 30) * k, age: -i * 0.13, life: 1.25 });
  if (!reduceMotion) {
    flash = { x, y, age: 0, r: 90 * k };
    for (let i = 0; i < 64; i++) { // the crown
      const a = i / 64 * Math.PI * 2 + Math.random() * 0.1, out = (38 + Math.random() * 60) * k, up = (150 + Math.random() * 130) * k;
      drops.push({ x: x + Math.cos(a) * 6 * k, y: y + Math.sin(a) * 1.5 * k, vx: Math.cos(a) * out, vy: -up + Math.sin(a) * 12, g: 760, floor: y + Math.sin(a) * 15 * k, r: (1.2 + Math.random() * 2.4) * k, life: 2, age: 0 });
    }
    for (let i = 0; i < 12; i++) drops.push({ x: x + (Math.random() - 0.5) * 5, y, vx: (Math.random() - 0.5) * 14, vy: (-190 - i * 15) * k, g: 720, floor: y + 2, r: (3.6 - i * 0.2) * k, life: 2, age: -0.2 }); // the bead
  }
  runFx();
}
function runFx() {
  if (raf) return; fxLast = performance.now();
  const step = now => {
    raf = 0; const dt = Math.min(0.05, (now - fxLast) / 1000), white = Fountain.dab('255,255,255'), gold = Fountain.dab('255,226,140');
    fxLast = now; fg.globalAlpha = 1; fg.clearRect(0, 0, tossSec.clientWidth, tossSec.clientHeight);
    if (flash) { flash.age += dt; const t = flash.age / 0.7; if (t >= 1) flash = null; else Fountain.stamp(fg, gold, flash.x, flash.y, flash.r * (0.5 + t), flash.r * (0.18 + t * 0.3), (1 - t) * 0.8); }
    rings = rings.filter(r => {
      r.age += dt; if (r.age < 0) return true; const t = r.age / r.life; if (t >= 1) return false; const e = 1 - (1 - t) ** 2;
      fg.globalAlpha = (1 - t) * 0.9; fg.strokeStyle = '#fff'; fg.lineWidth = 3 * (1 - t) + 0.5;
      fg.beginPath(); fg.ellipse(r.x, r.y, r.max * e, r.max * e * 0.25, 0, 0, Math.PI * 2); fg.stroke(); return true;
    });
    drops = drops.filter(p => {
      p.age += dt; if (p.age < 0) return true; if (p.age > p.life) return false;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vy > 0 && p.y > p.floor) { if (p.r > 2.4 && rings.length < 22) rings.push({ x: p.x, y: p.floor, max: 11, age: 0, life: 0.5 }); return false; }
      Fountain.stamp(fg, p.gold ? gold : white, p.x, p.y, p.r * 1.5, p.r * (1.5 + Math.min(1.4, Math.abs(p.vy) / 220)), p.gold ? 1 - p.age / p.life : 0.95); return true;
    });
    if (rings.length || drops.length || flash) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
function clearFx() { cancelAnimationFrame(raf); raf = 0; rings = []; drops = []; flash = null; fg.clearRect(0, 0, fx.width, fx.height); }

/* ---------- 6 · done ---------- */
function enterDone() {
  const c = findCoin(lastCoinId);
  $('#doneCoin').src = coinURL(c);
  $('#doneId').textContent = c.id; $('#doneDate').textContent = fmtDate(c.date);
  $('#doneWish').textContent = !c.wish ? 'Silent' : c.priv ? 'Private' : 'Shared';
  $('#doneNote').textContent = saved ? 'Your coin is resting at Drumheller. It’s kept in this browser, so you can come back and find it.' : 'Your coin is resting at Drumheller. This browser can’t keep it, so save a picture before you go.';
}
$('#seeAll').addEventListener('click', () => { collTab = 'all'; theme = 'All'; });
$('#saveCoin').onclick = () => saveKeepsake(findCoin(lastCoinId));
$('#shareCoin').onclick = () => shareCoin(findCoin(lastCoinId));

/* keepsake card: a picture of the coin and wish to save or share */
function wrapLines(g, text, maxW) {
  const words = text.split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
function keepsakeBlob(c) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#1B1E45'; g.fillRect(0, 0, W, H);
  Fountain.picture(g, sceneImg, W, H, 2.15, W / 2, 500);
  const fade = g.createLinearGradient(0, 640, 0, 1010); fade.addColorStop(0, 'rgba(27,30,69,0)'); fade.addColorStop(1, '#1B1E45');
  g.fillStyle = fade; g.fillRect(0, 640, W, H - 640);
  const coin = new Image(); coin.src = coinURL(c, 440);
  return coin.decode().catch(() => {}).then(() => {
    g.save(); g.shadowColor = 'rgba(8,12,36,.55)'; g.shadowBlur = 44; g.shadowOffsetY = 22; g.drawImage(coin, (W - 440) / 2, 520, 440, 440); g.restore();
    const wish = publicWish(c);
    g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    let size = 80, lines; // the whole wish always fits
    do { g.font = `700 ${size}px Caveat, cursive`; lines = wish ? wrapLines(g, wish, W - 180) : [c.priv ? 'A private wish' : 'A silent wish']; size -= 6; } while (lines.length * size > 230 && size > 34);
    let y = 1150 - (lines.length - 1) * size * 0.5; lines.forEach(l => { g.fillText(l, W / 2, y, W - 120); y += size + 4; });
    g.fillStyle = '#F4A08C'; g.font = '700 34px "Bricolage Grotesque", sans-serif'; g.fillText('Drumheller Fountain, ' + fmtDate(c.date), W / 2, 1302);
    return new Promise(res => cv.toBlob(res, 'image/png'));
  });
}
async function saveKeepsake(c) {
  try {
    const blob = await keepsakeBlob(c), url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `drumheller-wish-${c.id}.png` }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Saved a picture of your coin');
  } catch (e) { toast('Couldn’t save the picture on this browser'); }
}
async function shareCoin(c) {
  const url = location.origin + location.pathname;
  const text = c.mine ? 'I tossed a wish into Drumheller Fountain.' : 'A wish someone left at Drumheller Fountain.';
  try {
    const blob = await keepsakeBlob(c);
    const file = new File([blob], `drumheller-wish-${c.id}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Drumheller Wishes', text }); return; }
    if (navigator.share) { await navigator.share({ title: 'Drumheller Wishes', text, url }); return; }
    await navigator.clipboard.writeText(url); toast('Link copied');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Sharing isn’t available here. Try Save instead.'); }
}

/* ---------- 7 · collection ---------- */
let collTab = 'all', theme = 'All';
$('#tabMine').onclick = () => { collTab = 'mine'; renderColl(true); };
$('#tabAll').onclick = () => { collTab = 'all'; renderColl(true); };
const EMPTY_COIN = '<svg viewBox="0 0 210 120" aria-hidden="true"><g fill="none" stroke="#DDE6F2" stroke-linecap="round"><ellipse cx="105" cy="98" rx="96" ry="15" stroke-opacity=".35" stroke-width="1.5"/><ellipse cx="105" cy="98" rx="62" ry="9" stroke-opacity=".6" stroke-width="1.5"/><circle cx="105" cy="52" r="43" stroke-width="2.5" stroke-dasharray="1 8"/><path d="M83 55c5-15 13-15 12-4-1 10 8 6 12-1 3-6 8-5 6 2-1 6 7 4 13-3" stroke="#F4A08C" stroke-width="3"/></g></svg>';
function emptyState(title, text, ...more) {
  const box = el('div', { class: 'empty' }); box.innerHTML = EMPTY_COIN;
  box.append(el('h2', { text: title }), el('p', { text }), el('a', { class: 'btn lime', href: '#wish', 'data-new': '', text: 'Make a wish' }), ...more); return box;
}
const TILTS = [-7, 5, 9, -4, -10, 6, 3];
function coinCard(c, i) {
  const shown = publicWish(c), words = c.priv && !c.mine ? 'A private wish' : shown || 'A silent wish';
  const who = c.mine ? (c.priv ? 'Yours, private' : 'Yours') : `${c.sig}${c.sample ? ', example' : ''}`, fresh = c.id === lastCoinId;
  return el('button', {
    type: 'button', class: 'find' + (fresh ? ' new' : ''), 'data-id': c.id, style: `--i:${Math.min(i, 9)};--tilt:${-TILTS[i % 7] / 2}deg`,
    onclick: e => { flyFrom = $('img', e.currentTarget).getBoundingClientRect(); location.hash = 'view/' + c.id; },
  },
    el('img', { src: coinURL(c, 360), alt: '', style: `rotate:${TILTS[i % 7]}deg` }),
    el('span', { class: 'slip' },
      el('span', { class: 'w' + (shown ? '' : ' quiet'), text: words }),
      el('span', { class: 'd' }, el('b', { text: fresh ? who + ', just tossed' : who }), fmtDate(c.date))));
}
function renderColl(settle) {
  for (const [id, on] of [['#tabMine', collTab === 'mine'], ['#tabAll', collTab === 'all']]) { $(id).setAttribute('aria-selected', String(on)); $(id).tabIndex = on ? 0 : -1; }
  const grid = $('#grid'), box = $('#themes'); grid.setAttribute('aria-labelledby', collTab === 'mine' ? 'tabMine' : 'tabAll');
  if (!box.children.length) box.append(...THEMES.map(t => el('button', { type: 'button', text: t, onclick: () => { theme = t; renderColl(true); } })));
  $$('button', box).forEach((b, i) => b.setAttribute('aria-pressed', String(THEMES[i] === theme)));
  box.hidden = collTab !== 'all';
  let list = allCoins();
  if (collTab === 'mine') list = list.filter(c => c.mine); else if (theme !== 'All') list = list.filter(c => c.theme === theme);
  $('#collCount').textContent = list.length ? `${list.length} coin${list.length === 1 ? '' : 's'} resting here` : 'Nothing here yet';
  $('#collCta').hidden = !list.length;
  grid.replaceChildren(...(list.length ? list.map(coinCard) : [collTab === 'mine'
    ? emptyState('None of these are yours yet', 'Write a wish, sign a coin and toss it in. It will be waiting here when you come back.')
    : emptyState(`No ${theme === 'Seattle' ? theme : theme.toLowerCase()} wishes yet`, 'Yours could be the first one people find.', el('button', { class: 'link-btn', style: 'background:none;border:0;color:#fff;text-decoration:underline', type: 'button', text: 'Show all coins', onclick: () => { theme = 'All'; renderColl(true); $('#themes button').focus(); } }))]));
  grid.classList.remove('settling'); if (settle && !reduceMotion) { void grid.offsetWidth; grid.classList.add('settling'); }
}

/* ---------- 8 · view a coin ---------- */
let viewing = null, showingBack = false, flyFrom = null;
/* Carry a coin from where it was on the last screen to where it is on this one. */
function carry(node, from, ms = 620) {
  if (!from || reduceMotion) return; const to = node.getBoundingClientRect(); if (!to.width) return;
  node.animate([{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.3,1.15,.4,1)' });
}
function setSide(back) {
  showingBack = back; $('#turn').classList.toggle('over', back);
  $('#viewCoin').setAttribute('aria-hidden', String(back)); $('#viewBack').setAttribute('aria-hidden', String(!back));
  $('#flipBtn span').textContent = back ? 'Show the front' : 'Flip the coin';
}
function enterView(id) {
  const c = findCoin(id); viewing = c; setSide(false);
  $('#viewTitle').textContent = 'Coin ' + c.id;
  const img = $('#viewCoin'); img.src = coinURL(c, 720); img.alt = c.mine ? 'Your coin' : `${c.sig || 'A visitor'}’s coin`;
  $('#viewBack').src = backURL(c, 720); $('#viewBack').alt = `Back of the coin: tossed at Drumheller Fountain, ${fmtDate(c.date)}`;
  const shown = publicWish(c), w = $('#viewWish');
  w.textContent = c.priv && !c.mine ? 'This wish is private.' : shown || 'A silent wish. Nothing written.';
  w.className = shown ? '' : 'quiet';
  $('#viewBy').textContent = c.mine ? (c.priv ? 'You (only you can read this)' : 'You') : c.sig || 'A visitor';
  $('#viewDate').textContent = fmtDate(c.date);
  $('#sameBtn').hidden = !!c.mine; syncSame();
  carry($('#turn'), flyFrom); flyFrom = null;
}
function syncSame() {
  const on = viewing && same.has(viewing.id);
  $('#sameBtn').setAttribute('aria-pressed', String(on));
  $('#sameLabel').textContent = on ? 'You wished this too' : 'I wish this too';
  $('#sameStar').setAttribute('fill', on ? '#7A3E48' : 'none');
}
$('#sameBtn').onclick = () => { if (!viewing) return; same.has(viewing.id) ? same.delete(viewing.id) : same.add(viewing.id); store(SAME_KEY, [...same]); syncSame(); if (same.has(viewing.id)) { buzz(10); if (!reduceMotion) $('#sameBtn svg').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.6) rotate(36deg)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' }); } };
$('#flipBtn').onclick = $('#turn').onclick = () => { if (viewing) { setSide(!showingBack); buzz(8); } };
$('#viewShare').onclick = () => viewing && shareCoin(viewing);

/* ---------- 1 · home ---------- */
let still = false;
$('#motionBtn').hidden = reduceMotion;
$('#motionBtn').onclick = () => {
  still = !still; World.pause(still);
  $('#motionBtn').setAttribute('aria-label', still ? 'Play the water' : 'Pause the water');
  $('#motionBtn use').setAttribute('href', still ? '#i-play' : '#i-pause');
};

/* ---------- 2 · map ---------- */
$$('[data-soon]').forEach(b => b.addEventListener('click', () => toast(`${b.dataset.soon} is coming soon. Drumheller Fountain is open now.`)));

/* ---------- navigation ---------- */
const SCREENS = { home: '#s-home', map: '#s-map', wish: '#s-wish', camera: '#s-camera', toss: '#s-toss', done: '#s-done', coll: '#s-coll', view: '#s-view' };
let current = null, collScroll = 0;
const leaving = new Map();
function swap(from, to) { // the old screen fades while the view moves; it can't be reached while it goes
  if (leaving.has(to)) { clearTimeout(leaving.get(to)); leaving.delete(to); }
  to.classList.remove('leaving'); to.inert = false; to.hidden = false;
  if (!from) return Object.values(SCREENS).forEach(sel => { $(sel).hidden = $(sel) !== to; }); // first screen of the visit
  if (from === to) return;
  if (reduceMotion) { from.hidden = true; return; }
  from.classList.remove('arriving'); from.classList.add('leaving'); from.inert = true;
  leaving.set(from, setTimeout(() => { from.hidden = true; from.classList.remove('leaving'); from.inert = false; leaving.delete(from); }, 210));
  to.classList.remove('arriving'); void to.offsetWidth; to.classList.add('arriving');
}
document.addEventListener('click', e => { if (e.target.closest('[data-new]')) resetDraft(); });
function go(name, replace) { if (replace) { history.replaceState(null, '', '#' + name); route(); } else location.hash = name; }
function route() {
  let [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (!SCREENS[name]) name = 'home';
  if (name === 'wish' && draft.tossed) resetDraft();
  if ((name === 'camera' || name === 'toss') && (!draft.ready || draft.tossed)) return go(draft.tossed ? 'home' : 'wish', true);
  if (name === 'done' && !findCoin(lastCoinId)) return go('home', true);
  if (name === 'view' && !findCoin(arg)) return go('coll', true);
  if (name === current && name !== 'view') return;
  if (current === 'coll') collScroll = $('#s-coll').scrollTop;
  const prev = current, sec = $(SCREENS[name]), backFrom = prev === 'view' && name === 'coll' && viewing ? { id: viewing.id, box: $('#turn').getBoundingClientRect() } : null;
  current = name;
  if (prev === 'toss') { camOff(); clearFx(); }
  swap(prev && $(SCREENS[prev]), sec);
  World.go(name, prev === null);
  if (name === 'wish') { syncPickers(); redrawBase(); redrawInk(); $('#wishText').value = draft.wish; $('#wishCount').textContent = `${draft.wish.length}/160`; $('#shareWish').checked = draft.share; }
  if (name === 'camera') $('#readyCoin').src = coinURL(draftCoin(), 360, false);
  if (name === 'toss') enterToss();
  if (name === 'done') enterDone();
  if (name === 'coll') { renderColl(!backFrom); sec.scrollTop = backFrom ? collScroll : 0; }
  if (name === 'view') { enterView(arg); sec.scrollTop = 0; }
  if (name === 'map') sec.scrollTop = 0;
  const h = sec.querySelector('h1');
  const again = backFrom && $$('.find').find(b => b.dataset.id === backFrom.id);
  if (again) { again.focus({ preventScroll: true }); carry($('img', again), backFrom.box, 520); }
  else if (h && prev !== null) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  document.title = name === 'home' ? 'Toss a Coin · Drumheller Wishes' : `${(h && h.textContent.trim()) || 'Drumheller Wishes'} · Toss a Coin`;
}
addEventListener('hashchange', route);

/* ---------- start ---------- */
(async function start() {
  buildPickers();
  const fonts = document.fonts ? Promise.all(['700 40px Caveat', '500 40px Caveat', '800 40px "Bricolage Grotesque"', '500 20px Figtree'].map(f => document.fonts.load(f))) : Promise.resolve();
  await Promise.all([
    Promise.race([fonts, sleep(2500)]).catch(() => {}),
    ...FINISHES.map(f => loadImage(f.src).then(i => { faces[f.k] = i; }).catch(() => {})),
    loadImage('assets/scene.svg' + V).then(i => { sceneImg = i; }).catch(() => {}),
  ]);
  World.resize(); route();
})();
