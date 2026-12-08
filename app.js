/* Toss a Coin · Drumheller Wishes
   A phone web app: write a wish, sign a coin, toss it into Drumheller Fountain, and read the wishes others left.
   Everything runs in the browser. Coins you toss are kept in this browser's localStorage. */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- data ---------- */
const FINISHES = [
  { k: 'gold',   label: 'Gold',   src: 'assets/coin-gold.svg',   ink: '#6E4E12' },
  { k: 'silver', label: 'Silver', src: 'assets/coin-silver.svg', ink: '#4F5566' },
  { k: 'copper', label: 'Copper', src: 'assets/coin-copper.svg', ink: '#6A3216' },
  { k: 'lilac',  label: 'Lilac',  src: 'assets/coin-lilac.svg',  ink: '#45307E' },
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
function drawItems(g, S, items) {
  g.save();
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.475, 0, Math.PI * 2); g.clip();
  for (const it of items) {
    g.save();
    g.strokeStyle = g.fillStyle = it.c; g.lineCap = g.lineJoin = 'round';
    if (it.t === 'line') {
      const p = it.pts.map(([x, y]) => [x * S, y * S]); g.lineWidth = it.w * S;
      if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], it.w * S / 2, 0, Math.PI * 2); g.fill(); }
      else {
        g.beginPath(); g.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke();
      }
    } else if (it.t === 'svg') {
      g.scale(S / 200, S / 200); g.lineWidth = it.w; g.stroke(new Path2D(it.d));
    } else if (it.t === 'text') {
      g.font = `700 ${Math.round(it.size * S)}px Caveat, "Bradley Hand", cursive`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(it.s, S / 2, it.y * S, S * 0.66);
    }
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
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2800); }
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  kids.flat().forEach(k => k != null && n.append(k));
  return n;
}
const publicWish = c => (c.priv && !c.mine) ? '' : c.wish;

/* ---------- draft (the coin being made) ---------- */
const draft = { finish: 'gold', pen: 0, items: [], history: [], wish: '', share: true, ready: false, tossed: false };
function resetDraft() {
  Object.assign(draft, { finish: 'gold', pen: 0, items: [], history: [], wish: '', share: true, ready: false, tossed: false });
  $('#wishText').value = ''; $('#shareWish').checked = true; $('#typeRow').hidden = true; $('#textBtn').setAttribute('aria-pressed', 'false');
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
    type: 'button', class: 'swatch', role: 'radio', 'aria-label': name + ' pen', style: `background:${c}`,
    onclick: () => { draft.pen = i; syncPickers(); },
  })));
  $('#finishes').replaceChildren(...FINISHES.map(f => el('button', {
    type: 'button', class: 'finish', role: 'radio',
    onclick: () => { draft.finish = f.k; syncPickers(); redrawBase(); },
  }, el('img', { src: f.src, alt: '' }), f.label)));
}
function syncPickers() {
  $$('#pens .swatch').forEach((b, i) => b.setAttribute('aria-checked', String(i === draft.pen)));
  $$('#finishes .finish').forEach((b, i) => b.setAttribute('aria-checked', String(FINISHES[i].k === draft.finish)));
}

let stroke = null;
function inkXY(e) { const r = inkCv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
inkCv.addEventListener('pointerdown', e => {
  e.preventDefault(); inkCv.setPointerCapture(e.pointerId); snapshot();
  stroke = { t: 'line', c: PENS[draft.pen][1], w: 0.022, pts: [inkXY(e)] };
  draft.items.push(stroke); redrawInk();
});
inkCv.addEventListener('pointermove', e => {
  if (!stroke) return;
  const p = inkXY(e), q = stroke.pts[stroke.pts.length - 1];
  if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.004) { stroke.pts.push(p); redrawInk(); }
});
['pointerup', 'pointercancel'].forEach(t => inkCv.addEventListener(t, () => { stroke = null; }));
$('#undoBtn').onclick = () => { if (!draft.history.length) { toast('Nothing to undo'); return; } draft.items = draft.history.pop(); redrawInk(); };
$('#clearBtn').onclick = () => { if (!draft.items.length) return; snapshot(); draft.items = []; redrawInk(); };
$('#textBtn').onclick = () => {
  const row = $('#typeRow'); row.hidden = !row.hidden;
  $('#textBtn').setAttribute('aria-pressed', String(!row.hidden));
  if (!row.hidden) $('#typeInput').focus();
};
$('#typeRow').addEventListener('submit', e => {
  e.preventDefault();
  const s = $('#typeInput').value.trim(); if (!s) return;
  const n = draft.items.filter(i => i.t === 'text').length;
  snapshot(); draft.items.push({ t: 'text', s, c: PENS[draft.pen][1], y: [0.66, 0.36, 0.5, 0.8][n % 4], size: 0.16 });
  $('#typeInput').value = ''; $('#typeRow').hidden = true; $('#textBtn').setAttribute('aria-pressed', 'false'); redrawInk();
});
$('#wishText').addEventListener('input', e => { draft.wish = e.target.value; $('#wishCount').textContent = `${draft.wish.length}/160`; });
$('#shareWish').addEventListener('change', e => { draft.share = e.target.checked; });
$('#toToss').onclick = () => {
  if (!draft.items.length) { toast('Sign or draw on your coin first'); inkCv.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], 360); return; }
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

function sceneRing() { // the drawn fountain's water, wherever object-fit: cover puts it
  const W = tossSec.clientWidth, H = tossSec.clientHeight, s = Math.max(W / 390, H / 844);
  const ox = (W - 390 * s) / 2, oy = (H - 844 * s) / 2;
  return { x: ox + 35 * s, y: oy + 545 * s, w: 320 * s, h: 54 * s };
}
function camRing() { const W = tossSec.clientWidth, H = tossSec.clientHeight; const w = W * 0.8; return { x: (W - w) / 2, y: H * 0.56, w, h: w * 0.24 }; }
function placeRing() {
  if (!stream || !ringMoved) ringBox = stream ? camRing() : sceneRing();
  Object.assign(ring.style, { left: ringBox.x + 'px', top: ringBox.y + 'px', width: ringBox.w + 'px', height: ringBox.h + 'px' });
}
function applyCam() {
  const on = !!stream;
  video.hidden = !on; $('#tossScene').hidden = on;
  $('#camToggle').setAttribute('aria-pressed', String(on));
  $('#camLabel').textContent = on ? 'Camera on' : 'Drawing view';
  $('#camDot').style.background = on ? 'var(--lime)' : '#9C96C4';
  ring.classList.toggle('drag', on);
  $('#aimText').textContent = on ? 'Drag the ring onto the water' : 'Aim the ring at the water';
  placeRing();
}
async function camOn() {
  if (stream) return applyCam();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (current !== 'toss') { s.getTracks().forEach(t => t.stop()); return; }
    stream = s; video.srcObject = s; await video.play().catch(() => {});
  } catch (e) {
    stream = null; camPref = 'off';
    toast('Camera isn’t available, so you’ll see the drawn fountain instead.');
  }
  applyCam();
}
function camOff() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; applyCam(); }
$('#camToggle').onclick = () => { if (stream) { camPref = 'off'; camOff(); } else { camPref = 'on'; camOn(); } };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } }
  else if (current === 'toss' && camPref === 'on' && !tossed) camOn();
});
addEventListener('resize', () => { if (current === 'toss') { placeRing(); sizeFx(); } });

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
  tc.classList.remove('flying'); tc.style.transform = ''; tc.style.visibility = '';
  tc.src = coinURL(draftCoin(), 360, false);
  $('#swipeHint').hidden = false; $('#tapToss').hidden = false;
  const w = draft.wish.trim(); $('#wishChip').hidden = !w; $('#wishChipText').textContent = w;
  sizeFx();
  if (camPref === 'on') camOn(); else applyCam();
}

let coinDrag = null;
tc.addEventListener('pointerdown', e => { if (tossed) return; e.preventDefault(); tc.setPointerCapture(e.pointerId); coinDrag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 }; });
tc.addEventListener('pointermove', e => {
  if (!coinDrag) return;
  coinDrag.dx = e.clientX - coinDrag.x; coinDrag.dy = e.clientY - coinDrag.y;
  tc.style.transform = `translate(${coinDrag.dx * 0.3}px, ${Math.min(0, coinDrag.dy)}px)`;
});
function endCoinDrag() {
  if (!coinDrag) return; const d = coinDrag; coinDrag = null;
  const v = -d.dy / Math.max(1, performance.now() - d.t);
  if (d.dy < -80 || (d.dy < -30 && v > 0.5)) return toss();
  tc.style.transform = '';
  if (Math.abs(d.dy) < 10) toast('Swipe up on the coin to toss it');
}
tc.addEventListener('pointerup', endCoinDrag); tc.addEventListener('pointercancel', endCoinDrag);
$('#tapToss').onclick = () => toss();

let lastCoinId = null;
function toss() {
  if (tossed) return; tossed = true;
  $('#swipeHint').hidden = true; $('#tapToss').hidden = true;
  const sec = tossSec.getBoundingClientRect(), r = ring.getBoundingClientRect(), c = tc.getBoundingClientRect();
  const a = Math.random() * Math.PI * 2, k = Math.sqrt(Math.random()) * 0.6;
  const tx = r.left + r.width / 2 + Math.cos(a) * r.width / 2 * k, ty = r.top + r.height / 2 + Math.sin(a) * r.height / 2 * k;
  const coin = {
    id: newId(), finish: draft.finish, items: draft.items, wish: draft.wish.trim().slice(0, 160),
    priv: !draft.share, date: todayISO(), theme: guessTheme(draft.wish),
  };
  mine.push(coin);
  if (!store(KEY, mine)) toast('This browser can’t save coins, so yours will be gone after you close the page.');
  lastCoinId = coin.id; draft.tossed = true;
  const fly = reduceMotion ? 0 : 650;
  if (fly) { tc.classList.add('flying'); tc.style.transform = `translate(${tx - (c.left + c.width / 2)}px, ${ty - (c.top + c.height / 2)}px) scale(.12)`; }
  setTimeout(() => {
    tc.style.visibility = 'hidden';
    splash(tx - sec.left, ty - sec.top, r.width / 320);
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
  }, fly);
  setTimeout(() => { if (current === 'toss') location.hash = 'done'; }, fly + 1400);
}

/* splash: ripples and droplets over the scene */
const fx = $('#fx'), fg = fx.getContext('2d');
let drops = [], rings = [], raf = 0;
function sizeFx() { const d = Math.min(2, devicePixelRatio || 1); fx.width = tossSec.clientWidth * d; fx.height = tossSec.clientHeight * d; fg.setTransform(d, 0, 0, d, 0, 0); }
function splash(x, y, k) {
  k = Math.max(0.8, k);
  for (let i = 0; i < 3; i++) rings.push({ x, y, max: (40 + i * 26) * k, age: -i * 0.15, life: 1.1 });
  if (!reduceMotion) for (let i = 0; i < 36; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, v = 120 + Math.random() * 180;
    drops.push({ x, y, vx: Math.cos(a) * v * 0.7, vy: Math.sin(a) * v, floor: y + Math.random() * 4, r: 0.9 + Math.random() * 1.5 });
  }
  cancelAnimationFrame(raf); let last = performance.now();
  const W = tossSec.clientWidth, H = tossSec.clientHeight;
  const step = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fg.clearRect(0, 0, W, H);
    rings = rings.filter(r => {
      r.age += dt; if (r.age < 0) return true; const t = r.age / r.life; if (t >= 1) return false;
      fg.strokeStyle = `rgba(255,255,255,${1 - t})`; fg.lineWidth = 2.5 * (1 - t) + 0.5;
      fg.beginPath(); fg.ellipse(r.x, r.y, r.max * t, r.max * t * 0.2, 0, 0, Math.PI * 2); fg.stroke(); return true;
    });
    drops = drops.filter(p => {
      p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vy > 0 && p.y > p.floor) return false;
      fg.fillStyle = 'rgba(255,255,255,.9)'; fg.beginPath(); fg.arc(p.x, p.y, p.r, 0, Math.PI * 2); fg.fill(); return true;
    });
    if (rings.length || drops.length) raf = requestAnimationFrame(step); else fg.clearRect(0, 0, W, H);
  };
  raf = requestAnimationFrame(step);
}

/* ---------- 6 · done ---------- */
function enterDone() {
  const c = findCoin(lastCoinId);
  $('#doneCoin').src = coinURL(c);
  $('#doneId').textContent = 'Coin #' + c.id;
  $('#doneMeta').textContent = `Drumheller Fountain · ${fmtDate(c.date)} · ${c.priv ? 'Wish kept private' : c.wish ? 'Wish shared' : 'Silent wish'}`;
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
  g.fillStyle = '#1D1F3F'; g.fillRect(0, 0, W, H);
  if (sceneImg) {
    const s = W / 390; g.globalAlpha = 0.5; g.drawImage(sceneImg, 0, -260 * s + 120, 390 * s, 844 * s); g.globalAlpha = 1;
    const fade = g.createLinearGradient(0, 420, 0, 900); fade.addColorStop(0, 'rgba(29,31,63,0)'); fade.addColorStop(1, '#1D1F3F');
    g.fillStyle = fade; g.fillRect(0, 420, W, 480); g.fillStyle = '#1D1F3F'; g.fillRect(0, 900, W, H - 900);
  }
  const coin = new Image(); coin.src = coinURL(c, 520);
  return coin.decode().catch(() => {}).then(() => {
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 50; g.shadowOffsetY = 24; g.drawImage(coin, (W - 520) / 2, 150, 520, 520); g.restore();
    const wish = publicWish(c);
    g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `500 ${wish ? 76 : 64}px Caveat, cursive`;
    const lines = wish ? wrapLines(g, wish, W - 200).slice(0, 4) : [c.priv ? 'A private wish' : 'A silent wish'];
    let y = 800; lines.forEach(l => { g.fillText(l, W / 2, y); y += 84; });
    g.fillStyle = '#D3CEEC'; g.font = '500 36px "DM Sans", sans-serif';
    g.fillText(`Drumheller Fountain · ${fmtDate(c.date)}`, W / 2, Math.max(y + 30, 1150));
    g.fillStyle = '#D9F24C'; g.font = '800 34px "Bricolage Grotesque", sans-serif';
    g.fillText('Toss a coin · Make a wish', W / 2, 1260);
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
$('#tabMine').onclick = () => { collTab = 'mine'; renderColl(); };
$('#tabAll').onclick = () => { collTab = 'all'; renderColl(); };
function renderColl() {
  $('#tabMine').setAttribute('aria-selected', String(collTab === 'mine'));
  $('#tabAll').setAttribute('aria-selected', String(collTab === 'all'));
  const everyone = allCoins();
  $('#collCount').textContent = `${everyone.length} coin${everyone.length === 1 ? '' : 's'} here`;
  $('#themes').hidden = collTab !== 'all';
  $('#themes').replaceChildren(...THEMES.map(t => el('button', {
    type: 'button', 'aria-pressed': String(t === theme), text: t, onclick: () => { theme = t; renderColl(); },
  })));
  let list = collTab === 'mine' ? everyone.filter(c => c.mine) : everyone;
  if (collTab === 'all' && theme !== 'All') list = list.filter(c => c.theme === theme);
  const cards = list.map(c => {
    const shown = publicWish(c);
    const words = c.priv && !c.mine ? 'Private wish' : shown ? shown : 'Silent wish';
    const tag = c.mine ? (c.priv ? ' · Yours, private' : ' · Yours') : c.sample ? ' · Example' : '';
    return el('button', {
      type: 'button', class: 'polaroid', 'aria-label': `Open coin ${c.id}`,
      onclick: () => { location.hash = 'view/' + c.id; },
    },
      el('span', { class: 'photo' }, el('img', { src: coinURL(c, 300), alt: '' })),
      c.id === lastCoinId ? el('span', { class: 'badge', text: 'Just tossed' }) : null,
      el('span', { class: 'w' + (shown ? '' : ' quiet'), text: words }),
      el('span', { class: 'd', text: fmtDate(c.date) + tag }));
  });
  if (collTab === 'mine') {
    if (!list.length) cards.push(el('p', { class: 'empty', text: 'You haven’t tossed a coin here yet.' }));
    cards.push(el('a', { class: 'add-card', href: '#wish', 'data-new': '' }, svgUse('i-plus'), 'Toss another coin'));
  } else if (!list.length) cards.push(el('p', { class: 'empty', text: `No ${theme.toLowerCase()} wishes yet. Yours could be the first.` }));
  $('#grid').replaceChildren(...cards);
  $$('#grid .polaroid').forEach((b, i) => { b.style.transform = `rotate(${[-1.2, 1, 0.6, -0.8, -0.4, 1.2][i % 6]}deg)`; });
}
function svgUse(id) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; }

/* ---------- 8 · view a coin ---------- */
let viewing = null, showingBack = false;
function enterView(id) {
  const c = findCoin(id); viewing = c; showingBack = false;
  $('#viewTitle').textContent = 'Coin #' + c.id;
  const img = $('#viewCoin'); img.src = coinURL(c, 460); img.alt = c.mine ? 'Your coin' : `${c.sig || 'A visitor'}’s coin`;
  $('#flipBtn span').textContent = 'Flip the coin';
  const shown = publicWish(c), w = $('#viewWish');
  w.textContent = c.priv && !c.mine ? 'This wish is private.' : shown || 'A silent wish. Nothing written.';
  w.className = shown ? '' : 'quiet';
  $('#viewBy').textContent = c.mine ? (c.priv ? '— You (only you can read this)' : '— You') : c.sig ? '— ' + c.sig : '';
  $('#viewDate').textContent = fmtDate(c.date);
  $('#sameBtn').hidden = !!c.mine; syncSame();
}
function syncSame() {
  const on = viewing && same.has(viewing.id);
  $('#sameBtn').setAttribute('aria-pressed', String(on));
  $('#sameLabel').textContent = on ? 'You wished this too' : 'I wish this too';
  $('#sameStar').setAttribute('fill', on ? '#1C2033' : 'none');
}
$('#sameBtn').onclick = () => { if (!viewing) return; same.has(viewing.id) ? same.delete(viewing.id) : same.add(viewing.id); store(SAME_KEY, [...same]); syncSame(); };
$('#flipBtn').onclick = async () => {
  if (!viewing) return; const img = $('#viewCoin');
  if (!reduceMotion) await img.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 160, easing: 'ease-in' }).finished.catch(() => {});
  showingBack = !showingBack;
  img.src = showingBack ? backURL(viewing) : coinURL(viewing, 460);
  $('#flipBtn span').textContent = showingBack ? 'Show the front' : 'Flip the coin';
  if (!reduceMotion) img.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 160, easing: 'ease-out' });
};
$('#viewShare').onclick = () => viewing && shareCoin(viewing);

/* ---------- 1 · home ---------- */
function renderHome() {
  const recent = allCoins().filter(c => publicWish(c)).slice(0, 2);
  $('#floaters').replaceChildren(...recent.map(c => el('a', { class: 'floater', href: '#view/' + c.id, 'aria-label': `Wish: ${c.wish}` },
    el('img', { class: 'mini', src: coinURL(c, 120), alt: '' }), el('span', { text: c.wish }))));
}

function fitHomeScene() { // keep the fountain basin visible just above the text panel on any screen height
  const sec = $('#s-home'), img = $('#s-home .scene'), fade = $('#s-home .scene-fade'), panel = $('#s-home .home-panel');
  if (sec.hidden) return;
  const W = sec.clientWidth, H = sec.clientHeight;
  const sh = Math.max(240, H - panel.offsetHeight - 6);
  const s = Math.max(W / 390, sh / 844);
  const top = Math.min(0, Math.max(sh - 844 * s, sh - 612 * s));
  img.style.height = sh + 'px'; img.style.objectPosition = `50% ${top}px`;
  fade.style.top = (sh - 110) + 'px'; fade.style.height = '110px';
}
addEventListener('resize', fitHomeScene);

/* ---------- 2 · map ---------- */
$$('[data-soon]').forEach(b => b.addEventListener('click', () => toast(`${b.dataset.soon} is coming soon. Drumheller Fountain is open now.`)));

/* ---------- navigation ---------- */
const SCREENS = { home: '#s-home', map: '#s-map', wish: '#s-wish', camera: '#s-camera', toss: '#s-toss', done: '#s-done', coll: '#s-coll', view: '#s-view' };
let current = null;
document.addEventListener('click', e => { if (e.target.closest('[data-new]')) resetDraft(); });
function go(name, replace) { if (replace) { history.replaceState(null, '', '#' + name); route(); } else location.hash = name; }
function route() {
  let [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (!SCREENS[name]) name = 'home';
  if (name === 'wish' && draft.tossed) resetDraft();
  if ((name === 'camera' || name === 'toss') && (!draft.ready || draft.tossed)) return go(draft.tossed ? 'home' : 'wish', true);
  if (name === 'done' && !findCoin(lastCoinId)) return go('home', true);
  if (name === 'view' && !findCoin(arg)) return go('coll', true);
  if (current === 'toss' && name !== 'toss') { camOff(); cancelAnimationFrame(raf); fg.clearRect(0, 0, fx.width, fx.height); rings = []; drops = []; }
  Object.entries(SCREENS).forEach(([k, sel]) => { $(sel).hidden = k !== name; });
  const prev = current; current = name;
  const sec = $(SCREENS[name]);
  if (name === 'home') { renderHome(); fitHomeScene(); }
  if (name === 'wish') { syncPickers(); redrawBase(); redrawInk(); $('#wishText').value = draft.wish; $('#wishCount').textContent = `${draft.wish.length}/160`; $('#shareWish').checked = draft.share; }
  if (name === 'camera') $('#readyCoin').src = coinURL(draftCoin(), 360, false);
  if (name === 'toss') enterToss();
  if (name === 'done') enterDone();
  if (name === 'coll') { renderColl(); if (prev !== 'view') sec.scrollTop = 0; }
  if (name === 'view') { enterView(arg); sec.scrollTop = 0; }
  if (name === 'map') sec.scrollTop = 0;
  const h = sec.querySelector('h1');
  if (h && prev !== null) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  document.title = name === 'home' ? 'Toss a Coin · Drumheller Wishes' : `${(h && h.textContent.trim()) || 'Drumheller Wishes'} · Toss a Coin`;
}
addEventListener('hashchange', route);

/* ---------- start ---------- */
(async function start() {
  buildPickers();
  const fonts = document.fonts ? Promise.all(['700 40px Caveat', '500 40px Caveat', '800 40px "Bricolage Grotesque"', '500 20px "DM Sans"'].map(f => document.fonts.load(f))) : Promise.resolve();
  await Promise.all([
    Promise.race([fonts, sleep(2500)]).catch(() => {}),
    ...FINISHES.map(f => loadImage(f.src).then(i => { faces[f.k] = i; }).catch(() => {})),
    loadImage('assets/scene.svg').then(i => { sceneImg = i; }).catch(() => {}),
  ]);
  route();
})();
