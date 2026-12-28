/* The moving water of Drumheller Fountain, drawn on a canvas over assets/scene.svg.
   Every droplet's position is worked out from the time alone, so the same code draws the live
   scene, a single still frame (reduced motion, the placard) and the picture people save.
   Units are the scene's own: the fountain stands at x 1200, y 790. */
'use strict';
const Fountain = (() => {
  const CX = 1200, CY = 790, COLUMN = 190, POND_TOP = 706, SURFACE = 1700;
  const TAU = Math.PI * 2;
  const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const frac = v => v - Math.floor(v);

  // Soft round dabs of paint, tinted once and stamped many times.
  const dabs = {};
  function dab(rgb) {
    if (dabs[rgb]) return dabs[rgb];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(.35, `rgba(${rgb},.75)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (dabs[rgb] = c);
  }
  const WHITE = '255,255,255', SHADE = '122,112,170', PEACH = '240,214,200', AQUA = '190,214,220';
  const stamp = (g, img, x, y, rx, ry, a) => { if (a <= .01) return; g.globalAlpha = a; g.drawImage(img, x - rx, y - ry, rx * 2, ry * 2); };

  /* Light on the pond: long dabs that brighten and slide, larger and sparser nearer the viewer. */
  function pond(g, t, view) {
    const white = dab(WHITE), peach = dab(PEACH), aqua = dab(AQUA);
    for (let k = 0; k < 52; k++) {
      const near = k / 52, y = POND_TOP + 5 + near ** 1.75 * 900;
      if (y < view.y0 - 10 || y > view.y1 + 10) continue;
      const step = 34 + near * 120, first = Math.floor((view.x0 - 60) / step), last = Math.ceil((view.x1 + 60) / step);
      for (let i = first; i <= last; i++) {
        const h = hash(i * 7.3 + k * 91.7), h2 = hash(i * 3.1 + k * 17.9);
        const x = (i + h) * step + Math.sin(t * .5 + h * 20) * (4 + near * 14);
        const wink = Math.sin(t * (.7 + h2) + h * 40) * .5 + .5;
        const mid = Math.exp(-(((x - CX) / 130) ** 2)) * (near < .45 ? 1 : .4);
        const a = wink * wink * (.12 + mid * .3) * (1 - near * .72);
        stamp(g, mid > .45 ? white : near < .28 ? peach : aqua, x, y, (7 + h2 * 22) * (.6 + near * 1.6), .8 + near * 2.6, a);
      }
    }
    // the column's broken reflection
    for (let i = 0; i < 20; i++) {
      const d = i / 20, y = CY + 14 + d * 150;
      stamp(g, white, CX + Math.sin(t * 1.6 + i * 1.9) * (3 + d * 13), y, 26 - d * 9, 2.4 + d * 1.6, (.34 - d * .3) * (.7 + .3 * Math.sin(t * 2.3 + i * 2.7)));
    }
  }

  const JETS = Array.from({ length: 14 }, (_, i) => {
    const a = (i + .5) / 14 * TAU, c = Math.cos(a), s = Math.sin(a);
    return { i, s, x0: CX + c * 74, y0: CY + 4 + s * 15, x1: CX + c * 170, y1: CY + 6 + s * 38, h: 62 + s * 7 };
  }).sort((p, q) => p.s - q.s);

  /* One angled jet: a rope of water that thins, breaks into drops and lands in foam. */
  function jet(g, t, j) {
    const white = dab(WHITE), size = 1 + j.s * .22, h = j.h * (1 + Math.sin(t * 2.1 + j.i * 2.4) * .035);
    const at = u => [j.x0 + (j.x1 - j.x0) * u, j.y0 + (j.y1 - j.y0) * u - 4 * h * u * (1 - u)];
    const ring = frac(t * .55 + j.i * .37);
    g.lineCap = 'butt'; g.strokeStyle = '#fff';
    g.globalAlpha = (1 - ring) * .5; g.lineWidth = 1.1;
    g.beginPath(); g.ellipse(j.x1, j.y1, 6 + ring * 22, 1.6 + ring * 5, 0, 0, TAU); g.stroke();
    for (let k = 0; k < 11; k++) {
      const u = k / 11, [ax, ay] = at(u), [bx, by] = at((k + 1) / 11);
      g.globalAlpha = .82 - u * .55; g.lineWidth = (2 + u * 4.2) * size;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    for (let k = 0; k < 18; k++) {
      const seed = j.i * 31 + k, u = frac(t * .95 + k / 18 + hash(seed) * .05), [x, y] = at(u), loose = u * u * 8;
      stamp(g, white, x + (hash(seed + .3) - .5) * loose, y + (hash(seed + .6) - .4) * loose, (2 + u * 3.4) * size, (2.4 + u * 3) * size, .95 - u * .4);
    }
    for (let k = 0; k < 5; k++) {
      const b = .6 + .4 * Math.sin(t * 7 + k * 2.2 + j.i);
      stamp(g, white, j.x1 + (hash(j.i + k * 5) - .5) * 17, j.y1 + (hash(j.i * 3 + k) - .6) * 4, 7 * b * size, 3 * b * size, .75);
    }
  }

  /* The centre column: a bright core, water climbing and slowing through it, then tumbling back as foam. */
  function column(g, t) {
    const white = dab(WHITE), shade = dab(SHADE), pulse = 1 + Math.sin(t * 1.3) * .018 + Math.sin(t * 3.7) * .012, H = COLUMN * pulse;
    const lean = Math.sin(t * .45) * 3 + Math.sin(t * 1.1) * 1.2, bend = v => lean * v * v;
    const half = v => 9.5 + 6 * Math.sin(Math.min(1, v * 1.15) * Math.PI) * .8 + (v > .72 ? (v - .72) * -14 : 0);
    // falling veil behind
    for (let i = 0; i < 130; i++) {
      const s = hash(i + 400) - .5, p = frac(t * (.55 + hash(i) * .2) + i / 130), v = 1 - p * p * .92;
      stamp(g, i % 5 < 2 ? shade : white, CX + bend(v) + s * (18 + p * 40), CY - H * v * (.72 + hash(i + 9) * .25), 3.5 + p * 4, 5.5 + p * 6, (1 - p) * .34);
    }
    // core
    const edge = (v, side) => CX + bend(v) + side * (half(v) + Math.sin(t * 9 + v * 31 + side) * 1.1 + Math.sin(t * 5.3 + v * 57) * .9);
    const fill = g.createLinearGradient(0, CY, 0, CY - H);
    fill.addColorStop(0, 'rgba(255,255,255,.98)'); fill.addColorStop(.7, 'rgba(255,250,250,.92)'); fill.addColorStop(1, 'rgba(255,246,244,.35)');
    g.globalAlpha = 1; g.fillStyle = fill; g.beginPath();
    for (let k = 0; k <= 18; k++) g.lineTo(edge(k / 18, -1), CY + 2 - H * .97 * k / 18);
    for (let k = 18; k >= 0; k--) g.lineTo(edge(k / 18, 1), CY + 2 - H * .97 * k / 18);
    g.fill();
    // climbing water: fast at the nozzle, almost still at the top
    for (let i = 0; i < 210; i++) {
      const s = hash(i + 50) - .5, p = frac(t * (.95 + hash(i + 3) * .3) + i / 210), v = 1 - (1 - p) ** 2;
      const w = half(v) * 2.35, dark = i % 4 === 0, r = 2.6 + p * 4.4;
      stamp(g, dark ? shade : white, CX + bend(v) + s * w + (dark ? -w * .16 : 0), CY - H * v * (.94 + hash(i + 7) * .08), r * (dark ? .8 : 1), r * 1.7, (dark ? .17 : .62) * Math.min(1, (1 - p) * 4));
    }
    // the crown, billowing over
    for (let i = 0; i < 70; i++) {
      const p = frac(t * .8 + i / 70), s = hash(i + 700) - .5, v = 1.03 - p * p * .42 + (hash(i + 20) - .5) * .05;
      stamp(g, i % 6 === 0 ? shade : white, CX + bend(v) + s * (12 + p * 44), CY - H * v, 5 + p * 5, 5 + p * 6, (1 - p) * (i % 6 === 0 ? .22 : .5));
    }
    // loose drops
    for (let i = 0; i < 46; i++) {
      const p = frac(t * .75 + hash(i + 90)), s = hash(i + 800) - .5, side = s * 78 * p, y = H * (1.02 + .16 * p - 1.05 * p * p);
      stamp(g, white, CX + lean + side, CY - Math.max(0, y), 1.5, 2.1, .85 * (1 - p * .7));
    }
    // foam at the foot
    for (let i = 0; i < 60; i++) {
      const a = hash(i + 1200) * TAU, r = Math.sqrt(hash(i + 1300)), b = .75 + .25 * Math.sin(t * 6 + i * 1.7);
      stamp(g, white, CX + Math.cos(a) * r * 34, CY + 2 + Math.sin(a) * r * 8 - (1 - r) * 8, (15 - r * 5) * b, (9 - r * 4) * b, .62);
    }
  }

  /* Mist peeling off the top, carried by the wind. */
  function mist(g, t) {
    const white = dab(WHITE), gust = .75 + .25 * Math.sin(t * .23);
    for (let i = 0; i < 26; i++) {
      const p = frac(t * .11 + i / 26), s = hash(i + 60);
      stamp(g, white, CX + 4 + p * 110 * gust + (s - .5) * 26, CY - COLUMN * (.98 - s * .26) + p * p * 74 - p * 12, 10 + p * 38, 8 + p * 25, .2 * Math.min(1, p * 7) * (1 - p) ** 1.3);
    }
  }

  /* Draw the water into a context whose units are already the scene's. view: visible scene box. */
  function draw(g, t, view) {
    g.save();
    pond(g, t, view);
    if (view.y0 < CY + 60) {
      mist(g, t);
      JETS.forEach(j => j.s < 0 && jet(g, t, j));
      column(g, t);
      JETS.forEach(j => j.s >= 0 && jet(g, t, j));
    }
    g.restore();
  }

  /* One finished picture: scene and water together. s = pixels per scene unit, (fx, fy) = where the fountain's foot goes. */
  function picture(g, scene, w, h, s, fx, fy) {
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.translate(fx - CX * s, fy - CY * s); g.scale(s, s);
    if (scene) g.drawImage(scene, 0, 0, 2400, 1700);
    draw(g, 4.2, { x0: CX - fx / s, x1: CX + (w - fx) / s, y0: CY - fy / s, y1: CY + (h - fy) / s });
    g.restore();
  }

  return { CX, CY, COLUMN, POND_TOP, SURFACE, WIDTH: 2400, draw, picture, dab, stamp, hash, frac };
})();
