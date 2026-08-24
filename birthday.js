/* ============================================================
   HAPPY BIRTHDAY — a birthday film in four acts
   Vanilla canvas 2D for the tree + GSAP for the orchestration.

   ACT 1  a real recurve bow with a Cupid's arrow nocked — you
          DRAW the string down and RELEASE to fire (pointer drag,
          or keyboard). A softly beating heart waits above as the
          target.
   ACT 2  the arrow flies up and strikes the heart; the heart
          jolts, falls, and bursts into a flood of rose that
          swallows the frame (no cross-fade).
   ACT 3  a kinetic wish hinges up out of that colour, glyph by
          glyph, under cinema bars and a slow camera push.
   ACT 4  a gold light blooms, and the tree grows into one heart
          of lit blossoms with the hand-lettered wish.

   A GSAP master timeline runs the shot + Acts 2–3; at its end it
   starts the canvas tree (Act 4), which owns its own rAF and
   plays once, then holds — living, never looping.
   ============================================================ */

/*
 * GitHub Pages / direct-browser fix:
 * The original used:
 *
 *   import gsap from 'gsap';
 *
 * That requires Vite/npm module resolution. GitHub Pages serves
 * this file directly, so use the browser-resolvable ESM build.
 */
import { gsap } from 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/+esm';

/* the pen-stroke plugin: a `drawn` 0..1 property for the underline */
gsap.registerPlugin({
  name: 'drawn',
  init(target, value) {
    const len = target.getTotalLength();
    target.style.strokeDasharray = len;
    this.target = target;
    this.len = len;
    this.value = value;
  },
  render(ratio, data) {
    data.target.style.strokeDashoffset =
      data.len * (1 - data.value * ratio);
  },
});

const $ = (id) => document.getElementById(id);

const canvas = $('tree');
const ctx    = canvas.getContext('2d');
const wishEl = $('wish');

const hero        = $('hero');
const eyebrow     = $('eyebrow');
const hint        = $('hint');
const motes       = $('motes');
const target      = $('target');
const targetHeart = $('targetHeart');
const heartGlow   = target.querySelector('.heart__glow');
const aim         = $('aim');

const archery = $('archery');
const bow     = $('bow');
const arrow   = $('arrow');
const strL    = $('strL');
const strR    = $('strR');
const serving = $('serving');

const flood    = $('flood');
const field    = $('field');
const camera   = $('camera');
const fgrid    = $('fgrid');
const kEyebrow = $('kEyebrow');
const kSub     = $('kSub');
const barTop   = $('barTop');
const barBot   = $('barBot');
const uline    = $('uline').querySelector('.uline__path');
const bloom    = $('bloom');
const replay   = $('replay');

const reduceMotion =
  window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

const isRecord =
  new URLSearchParams(location.search).has('record');

/* --- cue log for the recorder: the page stays muted, but it timestamps every
   beat the film crosses, and the offline sound synth fires foley at those exact
   times so the audio can never drift from the picture. --- */
if (isRecord) window.bdayCues = [];

let recT0 = 0;

function cue(name){
  if (isRecord && recT0){
    window.bdayCues.push({
      cue: name,
      t: (performance.now() - recT0) / 1000
    });
  }
}

/* ============================================================
   MATH HELPERS
   ============================================================ */

const rand =
  (a, b) => a + Math.random() * (b - a);

const pick =
  (a) => a[(Math.random() * a.length) | 0];

const clamp =
  (v, a, b) => (
    v < a ? a :
    v > b ? b :
    v
  );

const clamp01 =
  (v) => (
    v < 0 ? 0 :
    v > 1 ? 1 :
    v
  );

const lerp =
  (a, b, t) => a + (b - a) * t;

const easeOutCubic =
  (t) => 1 - Math.pow(1 - t, 3);

const easeOutBack =
  (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;

    return (
      1 +
      c3 * Math.pow(t - 1, 3) +
      c1 * Math.pow(t - 1, 2)
    );
  };

function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);

  const r = clamp(
    (n >> 16) + amt,
    0,
    255
  );

  const g = clamp(
    ((n >> 8) & 255) + amt,
    0,
    255
  );

  const b = clamp(
    (n & 255) + amt,
    0,
    255
  );

  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

/* ============================================================
   TREE ENGINE (Act 4) — canvas
   ============================================================ */

const BLOSSOM = [
  { c0: '#ffe1ec', c1: '#ff80aa' },
  { c0: '#ffd0e0', c1: '#f4577f' },
  { c0: '#ffc4d2', c1: '#e23b67' },
  { c0: '#ffd9c4', c1: '#ff8a5b' },
  { c0: '#ffeec2', c1: '#f6b13e' },
  { c0: '#ffd2e6', c1: '#e84d9a' },
];

/* timeline (seconds, relative to the tree's own start) — brisk */
const T = {
  trunkStart: 0.10,
  branchSpan: 1.80,
  bloomT0:    1.25,
  bloomSpan:  2.00,
  petalT0:    2.45,
  noteStart:  0.45,
  done:       4.60,
};

const SS = 168;

function heartShape(c, x, top, w, h){
  c.beginPath();

  c.moveTo(
    x,
    top + h * 0.28
  );

  c.bezierCurveTo(
    x,
    top,
    x - w * 0.5,
    top,
    x - w * 0.5,
    top + h * 0.28
  );

  c.bezierCurveTo(
    x - w * 0.5,
    top + h * 0.60,
    x - w * 0.16,
    top + h * 0.80,
    x,
    top + h
  );

  c.bezierCurveTo(
    x + w * 0.16,
    top + h * 0.80,
    x + w * 0.5,
    top + h * 0.60,
    x + w * 0.5,
    top + h * 0.28
  );

  c.bezierCurveTo(
    x + w * 0.5,
    top,
    x,
    top,
    x,
    top + h * 0.28
  );

  c.closePath();
}

function makeBlossom({ c0, c1 }, soft){
  const cv =
    document.createElement('canvas');

  cv.width = cv.height = SS;

  const c = cv.getContext('2d');

  const w = SS * 0.62;
  const h = SS * 0.58;
  const x = SS / 2;
  const top = SS * 0.17;

  c.save();

  c.shadowColor =
    'rgba(150,38,72,0.32)';

  c.shadowBlur =
    SS * 0.085;

  c.shadowOffsetY =
    SS * 0.05;

  c.fillStyle = c1;

  heartShape(
    c,
    x,
    top,
    w,
    h
  );

  c.fill();
  c.restore();

  const g =
    c.createRadialGradient(
      x - w * 0.20,
      top + h * 0.20,
      h * 0.04,
      x,
      top + h * 0.42,
      h * 0.92
    );

  g.addColorStop(
    0,
    c0
  );

  g.addColorStop(
    0.55,
    c1
  );

  g.addColorStop(
    1,
    shade(c1, -26)
  );

  heartShape(
    c,
    x,
    top,
    w,
    h
  );

  c.fillStyle = g;
  c.fill();

  c.save();

  heartShape(
    c,
    x,
    top,
    w,
    h
  );

  c.clip();

  const g2 =
    c.createLinearGradient(
      0,
      top,
      0,
      top + h
    );

  g2.addColorStop(
    0,
    'rgba(255,255,255,0)'
  );

  g2.addColorStop(
    0.65,
    'rgba(110,16,46,0)'
  );

  g2.addColorStop(
    1,
    'rgba(110,16,46,0.26)'
  );

  c.fillStyle = g2;
  c.fillRect(
    0,
    0,
    SS,
    SS
  );

  c.globalAlpha = 0.55;
  c.fillStyle = '#ffffff';

  c.beginPath();

  c.ellipse(
    x - w * 0.15,
    top + h * 0.24,
    w * 0.17,
    h * 0.11,
    -0.5,
    0,
    Math.PI * 2
  );

  c.fill();
  c.restore();

  if (!soft) return cv;

  const cv2 =
    document.createElement('canvas');

  cv2.width = cv2.height = SS;

  const c2 =
    cv2.getContext('2d');

  c2.filter =
    'blur(2.6px)';

  c2.drawImage(
    cv,
    0,
    0
  );

  c2.filter = 'none';

  c2.globalCompositeOperation =
    'source-atop';

  c2.globalAlpha = 0.42;
  c2.fillStyle = '#fff3ea';

  c2.fillRect(
    0,
    0,
    SS,
    SS
  );

  return cv2;
}

function makeBokeh(rgb){
  const S = 128;

  const cv =
    document.createElement('canvas');

  cv.width = cv.height = S;

  const c =
    cv.getContext('2d');

  const g =
    c.createRadialGradient(
      S / 2,
      S / 2,
      0,
      S / 2,
      S / 2,
      S / 2
    );

  g.addColorStop(
    0,
    `rgba(${rgb},0.9)`
  );

  g.addColorStop(
    0.45,
    `rgba(${rgb},0.22)`
  );

  g.addColorStop(
    1,
    `rgba(${rgb},0)`
  );

  c.fillStyle = g;

  c.fillRect(
    0,
    0,
    S,
    S
  );

  return cv;
}

function makeSparkle(){
  const S = 64;

  const cv =
    document.createElement('canvas');

  cv.width = cv.height = S;

  const c =
    cv.getContext('2d');

  const m = S / 2;

  const g =
    c.createRadialGradient(
      m,
      m,
      0,
      m,
      m,
      m
    );

  g.addColorStop(
    0,
    'rgba(255,255,255,0.95)'
  );

  g.addColorStop(
    0.25,
    'rgba(255,236,200,0.5)'
  );

  g.addColorStop(
    1,
    'rgba(255,236,200,0)'
  );

  c.fillStyle = g;

  c.beginPath();

  c.arc(
    m,
    m,
    m,
    0,
    6.2832
  );

  c.fill();

  c.fillStyle =
    'rgba(255,255,255,0.95)';

  c.translate(
    m,
    m
  );

  for (let k = 0; k < 2; k++){
    c.beginPath();

    c.moveTo(
      0,
      -m
    );

    c.quadraticCurveTo(
      0,
      0,
      m,
      0
    );

    c.quadraticCurveTo(
      0,
      0,
      0,
      m
    );

    c.quadraticCurveTo(
      0,
      0,
      -m,
      0
    );

    c.quadraticCurveTo(
      0,
      0,
      0,
      -m
    );

    c.fill();

    c.rotate(
      Math.PI / 4
    );

    c.scale(
      0.5,
      0.5
    );
  }

  return cv;
}

/*
 * GitHub Pages/mobile performance fix:
 *
 * The original code recreated every blossom, bokeh and sparkle
 * canvas whenever buildSprites() was called. We keep a flag so
 * the expensive sprite generation happens only once.
 */
let SPR = {
  crisp: [],
  soft: []
};

let BOKEH = [];
let SPARKLE = null;
let spritesBuilt = false;

function buildSprites(){
  if (spritesBuilt) return;

  SPR = {
    crisp:
      BLOSSOM.map(
        (b) => makeBlossom(b, false)
      ),

    soft:
      BLOSSOM.map(
        (b) => makeBlossom(b, true)
      )
  };

  BOKEH = [
    makeBokeh('255,224,188'),
    makeBokeh('255,196,214'),
    makeBokeh('255,238,210')
  ];

  SPARKLE =
    makeSparkle();

  spritesBuilt = true;
}

function drawSprite(
  sprite,
  x,
  y,
  size,
  rot,
  alpha
){
  ctx.save();

  ctx.translate(
    x,
    y
  );

  if (rot){
    ctx.rotate(rot);
  }

  ctx.globalAlpha =
    alpha;

  ctx.drawImage(
    sprite,
    -size * 0.5,
    -size * 0.47,
    size,
    size
  );

  ctx.restore();
}

let heartPoly = null;

function buildHeartPoly(){
  const raw = [];

  let minX = 1e9;
  let maxX = -1e9;
  let minY = 1e9;
  let maxY = -1e9;

  for (let i = 0; i <= 160; i++){
    const t =
      (i / 160) *
      Math.PI *
      2;

    const x =
      16 *
      Math.pow(
        Math.sin(t),
        3
      );

    const y =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    raw.push([
      x,
      y
    ]);

    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const midX =
    (minX + maxX) / 2;

  const midY =
    (minY + maxY) / 2;

  const hw =
    (maxX - minX) / 2;

  const hh =
    (maxY - minY) / 2;

  heartPoly =
    raw.map(
      ([x, y]) => [
        (x - midX) / hw,
        (y - midY) / hh
      ]
    );
}

function pointInPoly(
  x,
  y
){
  let inside = false;

  const p =
    heartPoly;

  for (
    let i = 0,
        j = p.length - 1;
    i < p.length;
    j = i++
  ){
    const xi = p[i][0];
    const yi = p[i][1];

    const xj = p[j][0];
    const yj = p[j][1];

    if (
      ((yi > y) !== (yj > y)) &&
      (
        x <
        (
          (xj - xi) *
          (y - yi)
        ) /
        (yj - yi) +
        xi
      )
    ){
      inside = !inside;
    }
  }

  return inside;
}

let W = 0;
let H = 0;
let dpr = 1;

let cx = 0;
let cy = 0;
let rx = 0;
let ry = 0;
let groundY = 0;

let branches = [];
let hearts = [];
let petals = [];
let rested = [];

let orbs = [];
let floaters = [];
let twinkles = [];

let bgGrad = null;
let glowGrad = null;
let groundGrad = null;

const quad = (
  b,
  t
) => {
  const m = 1 - t;

  const a =
    m * m;

  const k =
    2 * m * t;

  const d =
    t * t;

  return {
    x:
      a * b.x1 +
      k * b.cx +
      d * b.x2,

    y:
      a * b.y1 +
      k * b.cy +
      d * b.y2
  };
};

function barkGrad(
  x1,
  y1,
  x2,
  y2,
  depth
){
  const g =
    ctx.createLinearGradient(
      x1,
      y1,
      x2,
      y2
    );

  g.addColorStop(
    0,
    `hsl(348 26% ${26 + depth * 3}%)`
  );

  g.addColorStop(
    1,
    `hsl(346 24% ${40 + depth * 5}%)`
  );

  return g;
}

function buildScene(){
  branches = [];
  hearts = [];
  petals = [];
  rested = [];
  twinkles = [];
  orbs = [];
  floaters = [];

  buildHeartPoly();

  const wide =
    W / H > 1.2;

  cx =
    W *
    (wide ? 0.57 : 0.5);

  cy =
    H *
    (wide ? 0.37 : 0.38);

  ry =
    Math.min(
      H * (wide ? 0.33 : 0.33),
      W * 0.34
    );

  rx =
    ry * 1.16;

  groundY =
    H * 0.93;

  bgGrad =
    ctx.createLinearGradient(
      0,
      0,
      0,
      H
    );

  bgGrad.addColorStop(
    0,
    '#fff3e9'
  );

  bgGrad.addColorStop(
    0.46,
    '#ffe7d6'
  );

  bgGrad.addColorStop(
    0.78,
    '#fcd9c4'
  );

  bgGrad.addColorStop(
    1,
    '#f3c4b5'
  );

  glowGrad =
    ctx.createRadialGradient(
      cx,
      cy,
      ry * 0.1,
      cx,
      cy,
      ry * 1.55
    );

  glowGrad.addColorStop(
    0,
    'rgba(255,219,170,0.6)'
  );

  glowGrad.addColorStop(
    0.5,
    'rgba(255,170,150,0.2)'
  );

  glowGrad.addColorStop(
    1,
    'rgba(255,170,150,0)'
  );

  groundGrad =
    ctx.createRadialGradient(
      cx,
      H * 1.02,
      ry * 0.2,
      cx,
      H * 1.02,
      ry * 1.6
    );

  groundGrad.addColorStop(
    0,
    'rgba(255,205,165,0.5)'
  );

  groundGrad.addColorStop(
    1,
    'rgba(255,205,165,0)'
  );

  for (let i = 0; i < 11; i++){
    orbs.push({
      x: rand(0, W),
      y: rand(0, H),
      r: rand(
        W * 0.05,
        W * 0.17
      ),
      vy: rand(-6, -16),
      drift: rand(-0.3, 0.3),
      phase: rand(0, 6.28),
      alpha: rand(0.05, 0.13),
      sprite: pick(BOKEH)
    });
  }

  const FN =
    wide ? 18 : 15;

  for (let i = 0; i < FN; i++){
    const depth =
      Math.random();

    floaters.push({
      x: rand(0, W),

      y:
        rand(
          -H * 0.1,
          H * 1.1
        ),

      depth,

      idx:
        (Math.random() *
          BLOSSOM.length) |
        0,

      box:
        lerp(
          Math.min(W, H) * 0.025,
          Math.min(W, H) * 0.075,
          depth
        ),

      vy:
        lerp(
          7,
          20,
          depth
        ),

      sway:
        rand(8, 22),

      phase:
        rand(0, 6.28),

      rot:
        rand(-0.4, 0.4),

      vrot:
        rand(-0.5, 0.5),

      baseA:
        lerp(
          0.16,
          0.5,
          depth
        ),

      soft:
        depth < 0.45
    });
  }

  const baseX = cx;
  const baseY = H * 1.0;

  const trunkTopY =
    cy + ry * 0.62;

  const trunkW =
    Math.max(
      9,
      W * 0.024
    );

  const limbLen =
    ry * 0.6;

  const insidePx =
    (
      x,
      y,
      m = 0.9
    ) =>
      pointInPoly(
        (x - cx) /
          (rx * m),

        (cy - y) /
          (ry * m)
      );

  function addBranch(
    x,
    y,
    ang,
    len,
    w0,
    depth,
    t0
  ){
    let ex =
      x +
      Math.cos(ang) *
      len;

    let ey =
      y +
      Math.sin(ang) *
      len;

    let clipped = false;

    if (!insidePx(ex, ey)){
      let lo = 0;
      let hi = 1;

      for (
        let k = 0;
        k < 12;
        k++
      ){
        const mid =
          (lo + hi) / 2;

        if (
          insidePx(
            x +
              Math.cos(ang) *
              len *
              mid,

            y +
              Math.sin(ang) *
              len *
              mid
          )
        ){
          lo = mid;
        } else {
          hi = mid;
        }
      }

      ex =
        x +
        Math.cos(ang) *
        len *
        lo;

      ey =
        y +
        Math.sin(ang) *
        len *
        lo;

      clipped = true;
    }

    const mx =
      (x + ex) / 2;

    const my =
      (y + ey) / 2;

    const perp =
      ang + Math.PI / 2;

    const bend =
      rand(-1, 1) *
      len *
      0.12;

    const w1 =
      w0 * 0.66;

    branches.push({
      x1: x,
      y1: y,

      cx:
        mx +
        Math.cos(perp) *
        bend,

      cy:
        my +
        Math.sin(perp) *
        bend,

      x2: ex,
      y2: ey,

      w0,
      w1,

      t0,

      dur:
        Math.max(
          0.14,
          0.32 -
            depth * 0.03
        ),

      depth,

      grad:
        barkGrad(
          x,
          y,
          ex,
          ey,
          depth
        )
    });

    return {
      ex,
      ey,
      w1,
      clipped
    };
  }

  function grow(
    x,
    y,
    ang,
    len,
    w,
    depth,
    t0
  ){
    const r =
      addBranch(
        x,
        y,
        ang,
        len,
        w,
        depth,
        t0
      );

    if (
      r.clipped ||
      depth >= 6 ||
      len < ry * 0.06
    ){
      return;
    }

    const childT0 =
      t0 +
      (0.32 -
        depth * 0.03) *
      0.6;

    const n =
      Math.random() < 0.55
        ? 2
        : 3;

    for (
      let i = 0;
      i < n;
      i++
    ){
      const spread =
        0.6 *
          (
            i -
            (n - 1) / 2
          ) +
        rand(
          -0.22,
          0.22
        );

      const lift =
        -0.06 +
        rand(
          -0.05,
          0.05
        );

      grow(
        r.ex,
        r.ey,
        ang +
          spread +
          lift,

        len *
          rand(
            0.74,
            0.84
          ),

        r.w1,

        depth + 1,

        childT0 +
          i * 0.03
      );
    }
  }

  addBranch(
    baseX,
    baseY,
    -Math.PI / 2,
    baseY - trunkTopY,
    trunkW,
    0,
    T.trunkStart
  );

  branches[0].dur =
    0.55;

  const limbT0 =
    T.trunkStart +
    0.36;

  const L = 3;

  for (
    let i = 0;
    i < L;
    i++
  ){
    const ang =
      -Math.PI / 2 +
      0.62 *
        (
          i -
          (L - 1) / 2
        ) +
      rand(
        -0.12,
        0.12
      );

    grow(
      baseX,
      trunkTopY,
      ang,
      limbLen,
      trunkW * 0.7,
      1,
      limbT0 +
        i * 0.05
    );
  }

  const maxT0 =
    branches.reduce(
      (m, b) =>
        Math.max(
          m,
          b.t0 +
            b.dur
        ),
      0
    );

  const sc =
    (
      T.branchSpan -
      T.trunkStart
    ) /
    (
      maxT0 -
      T.trunkStart
    );

  for (const b of branches){
    b.t0 =
      T.trunkStart +
      (
        b.t0 -
        T.trunkStart
      ) *
      sc;
  }

const mobile = window.innerWidth <= 600;
const COUNT = Math.round(
  clamp(
    rx * ry / (mobile ? 78 : 64),
    mobile ? 180 : 230,
    mobile ? 280 : 360
  )
);

  const baseBox =
    clamp(
      Math.min(W, H) *
        0.115,
      30,
      74
    );

  let guard = 0;

  while (
    hearts.length < COUNT &&
    guard <
      COUNT * 50
  ){
    guard++;

    const u =
      rand(
        -1.06,
        1.06
      );

    const v =
      rand(
        -1.06,
        1.06
      );

    if (
      !pointInPoly(
        u,
        v
      )
    ){
      continue;
    }

    const x =
      cx +
      u * rx;

    const y =
      cy -
      v * ry;

    const d =
      clamp01(
        Math.hypot(
          u,
          v + 1
        ) / 2.4
      );

    const t0 =
      T.bloomT0 +
      d *
        (
          T.bloomSpan *
          0.82
        ) +
      rand(
        0,
        T.bloomSpan *
          0.18
      );

    const soft =
      Math.random() <
      0.42;

    hearts.push({
      x,
      y,

      idx:
        (
          Math.random() *
          BLOSSOM.length
        ) | 0,

      soft,

      box:
        baseBox *
        (
          soft
            ? rand(
                0.6,
                0.85
              )
            : rand(
                0.78,
                1.12
              )
        ),

      rot:
        rand(
          -0.55,
          0.55
        ),

      sway:
        rand(
          0,
          6.28
        ),

      t0
    });
  }

  hearts.sort(
    (a, b) =>
      a.soft === b.soft
        ? a.y - b.y
        : a.soft
          ? -1
          : 1
  );
}
function drawBackground(){
  ctx.fillStyle =
    bgGrad;

  ctx.fillRect(
    0,
    0,
    W,
    H
  );

  ctx.save();

  ctx.globalCompositeOperation =
    'screen';

  ctx.fillStyle =
    glowGrad;

  ctx.fillRect(
    0,
    0,
    W,
    H
  );

  ctx.restore();

  ctx.save();

  ctx.globalCompositeOperation =
    'screen';

  for (
    const o of orbs
  ){
    drawSprite(
      o.sprite,
      o.x,
      o.y,
      o.r,
      0,
      o.alpha
    );
  }

  ctx.restore();
}

function drawGround(){
  ctx.save();

  ctx.globalCompositeOperation =
    'screen';

  ctx.fillStyle =
    groundGrad;

  ctx.fillRect(
    0,
    groundY - H * 0.12,
    W,
    H * 0.22
  );

  ctx.restore();
}

function drawBranches(t){
  for (
    const b of branches
  ){
    const p =
      clamp01(
        (
          t -
          b.t0
        ) /
        b.dur
      );

    if (p <= 0){
      continue;
    }

    const q =
      easeOutCubic(p);

    const e =
      quad(
        b,
        q
      );

    ctx.save();

    ctx.lineCap =
      'round';

    ctx.lineJoin =
      'round';

    ctx.strokeStyle =
      b.grad;

    ctx.lineWidth =
      lerp(
        b.w0,
        b.w1,
        q
      );

    ctx.beginPath();

    ctx.moveTo(
      b.x1,
      b.y1
    );

    const c =
      {
        x: b.cx,
        y: b.cy
      };

    const end =
      {
        x: e.x,
        y: e.y
      };

    /*
     * Use a shortened quadratic
     * path by evaluating points.
     */
    const steps =
      18;

    for (
      let i = 1;
      i <= steps;
      i++
    ){
      const tt =
        q *
        (
          i /
          steps
        );

      const pt =
        quad(
          b,
          tt
        );

      ctx.lineTo(
        pt.x,
        pt.y
      );
    }

    ctx.stroke();

    ctx.globalAlpha =
      0.18;

    ctx.strokeStyle =
      'rgba(255,220,205,0.8)';

    ctx.lineWidth =
      Math.max(
        1,
        b.w0 * 0.14
      );

    ctx.beginPath();

    ctx.moveTo(
      b.x1,
      b.y1
    );

    for (
      let i = 1;
      i <= steps;
      i++
    ){
      const tt =
        q *
        (
          i /
          steps
        );

      const pt =
        quad(
          b,
          tt
        );

      ctx.lineTo(
        pt.x,
        pt.y
      );
    }

    ctx.stroke();

    ctx.restore();
  }
}

function drawHearts(t){
  for (
    const h of hearts
  ){
    const p =
      clamp01(
        (
          t -
          h.t0
        ) /
        0.46
      );

    if (p <= 0){
      continue;
    }

    const q =
      easeOutBack(p);

    const pulse =
      1 +
      Math.sin(
        t * 1.8 +
        h.sway
      ) *
      0.015;

    const size =
      h.box *
      q *
      pulse;

    const sway =
      Math.sin(
        t * 0.45 +
        h.sway
      ) *
      h.box *
      0.035;

    const sprite =
      h.soft
        ? SPR.soft[h.idx]
        : SPR.crisp[h.idx];

    drawSprite(
      sprite,
      h.x + sway,
      h.y,
      size,
      h.rot,
      clamp01(
        p * 1.8
      )
    );
  }
}

function drawFloaters(dt){
  for (
    const f of floaters
  ){
    f.y +=
      f.vy *
      dt;

    f.x +=
      Math.sin(
        f.phase +
        f.y * 0.006
      ) *
      f.sway *
      dt;

    f.rot +=
      f.vrot *
      dt;

    if (
      f.y >
      H + f.box
    ){
      f.y =
        -f.box;

      f.x =
        rand(
          0,
          W
        );
    }

    const sprite =
      f.soft
        ? SPR.soft[f.idx]
        : SPR.crisp[f.idx];

    drawSprite(
      sprite,
      f.x,
      f.y,
      f.box,
      f.rot,
      f.baseA
    );
  }
}

function drawTwinkles(t){
  for (
    const s of twinkles
  ){
    const pulse =
      0.5 +
      0.5 *
      Math.sin(
        t *
          s.speed +
        s.phase
      );

    const a =
      s.alpha *
      pulse;

    drawSprite(
      SPARKLE,
      s.x,
      s.y,
      s.size,
      0,
      a
    );
  }
}

function drawTreeFrame(t, dt){
  ctx.clearRect(
    0,
    0,
    W,
    H
  );

  drawBackground();

  drawGround();

  drawBranches(t);

  drawHearts(t);

  drawFloaters(dt);

  drawTwinkles(t);
}

/* ============================================================
   TREE RESIZE
   ============================================================ */

function resizeTree(){
  const rect =
    canvas.getBoundingClientRect();

  W =
    Math.max(
      1,
      rect.width
    );

  H =
    Math.max(
      1,
      rect.height
    );

  dpr =
    Math.min(
      window.devicePixelRatio || 1,
      2
    );

  canvas.width =
    Math.round(
      W * dpr
    );

  canvas.height =
    Math.round(
      H * dpr
    );

  ctx.setTransform(
    dpr,
    0,
    0,
    dpr,
    0,
    0
  );

  buildScene();
}

/*
 * Important mobile/GitHub Pages fix:
 * do not rebuild the scene continuously during resize.
 * Mobile browsers can fire many resize events while their
 * address bar expands/collapses, which previously caused the
 * canvas and all sprites to be regenerated repeatedly.
 */
let resizeTimer = 0;

window.addEventListener(
  'resize',
  () => {
    clearTimeout(
      resizeTimer
    );

    resizeTimer =
      setTimeout(
        resizeTree,
        120
      );
  },
  {
    passive: true
  }
);

/* ============================================================
   TREE LOOP
   ============================================================ */

let treeRunning =
  false;

let treeStart =
  0;

let treeLast =
  0;

function treeLoop(now){
  if (!treeRunning){
    return;
  }

  if (!treeStart){
    treeStart =
      now;
  }

  if (!treeLast){
    treeLast =
      now;
  }

  const dt =
    Math.min(
      0.05,
      (
        now -
        treeLast
      ) / 1000
    );

  treeLast =
    now;

  const t =
    (
      now -
      treeStart
    ) / 1000;

  drawTreeFrame(
    t,
    dt
  );

  if (
    t <
    T.done
  ){
    requestAnimationFrame(
      treeLoop
    );
  } else {
    treeRunning =
      false;

    /*
     * One final frame so the finished
     * tree remains perfectly still.
     */
    drawTreeFrame(
      T.done,
      0
    );
  }
}

function startTree(){
  if (treeRunning){
    return;
  }

  resizeTree();

  treeRunning =
    true;

  treeStart =
    0;

  treeLast =
    0;

  cue('tree-start');

  requestAnimationFrame(
    treeLoop
  );
}

/* ============================================================
   ARCHERY
   ============================================================ */

let dragging =
  false;

let fired =
  false;

let drawAmount =
  0;

let pointerStartY =
  0;

let pointerY =
  0;

let bowX =
  0;

let bowY =
  0;

let shotX =
  0;

let shotY =
  0;

let shotVX =
  0;

let shotVY =
  0;

function getBowMetrics(){
  const r =
    bow.getBoundingClientRect();

  bowX =
    r.left +
    r.width *
      0.5;

  bowY =
    r.top +
    r.height *
      0.5;
}

function setString(draw){
  const max =
    125;

  const d =
    clamp(
      draw,
      0,
      1
    );

  const y =
    d *
    max;

  strL.style.transform =
    `translateY(${y}px)`;

  strR.style.transform =
    `translateY(${y}px)`;

  arrow.style.transform =
    `translateY(${y}px)`;
}

function resetArchery(){
  dragging =
    false;

  fired =
    false;

  drawAmount =
    0;

  setString(0);

  arrow.style.opacity =
    '1';

  arrow.style.transform =
    'translateY(0px)';

  target.style.opacity =
    '1';

  targetHeart.style.transform =
    '';

  aim.style.opacity =
    '0';

  gsap.set(
    flood,
    {
      scale: 0,
      opacity: 0
    }
  );

  gsap.set(
    field,
    {
      opacity: 0,
      scale: 1
    }
  );

  gsap.set(
    camera,
    {
      scale: 1,
      x: 0,
      y: 0
    }
  );

  gsap.set(
    fgrid,
    {
      opacity: 0
    }
  );

  gsap.set(
    kEyebrow,
    {
      opacity: 0,
      y: 30
    }
  );

  gsap.set(
    kSub,
    {
      opacity: 0,
      y: 30
    }
  );

  gsap.set(
    uline,
    {
      opacity: 0,
      strokeDashoffset:
        1000
    }
  );

  gsap.set(
    [
      barTop,
      barBot
    ],
    {
      yPercent: 0
    }
  );

  gsap.set(
    bloom,
    {
      opacity: 0,
      scale: 0.5
    }
  );

  wishEl.innerHTML =
    '';

  replay.style.opacity =
    '0';

  replay.style.pointerEvents =
    'none';
}

function updateAim(){
  if (!dragging){
    aim.style.opacity =
      '0';

    return;
  }

  const r =
    target.getBoundingClientRect();

  const tx =
    r.left +
    r.width * 0.5;

  const ty =
    r.top +
    r.height * 0.5;

  const dx =
    tx -
    bowX;

  const dy =
    ty -
    bowY;

  const angle =
    Math.atan2(
      dy,
      dx
    );

  aim.style.opacity =
    '1';

  aim.style.left =
    `${bowX}px`;

  aim.style.top =
    `${bowY}px`;

  aim.style.transform =
    `rotate(${angle}rad)`;
}

function drawBow(
  amount
){
  const d =
    clamp01(amount);

  const pull =
    d *
    125;

  strL.style.transform =
    `translateY(${pull}px)`;

  strR.style.transform =
    `translateY(${pull}px)`;

  arrow.style.transform =
    `translateY(${pull}px)`;
}

function fireArrow(){
  if (
    fired ||
    drawAmount < 0.08
  ){
    return;
  }

  fired =
    true;

  dragging =
    false;

  aim.style.opacity =
    '0';

  cue('arrow-fire');

  const a =
    arrow.getBoundingClientRect();

  const t =
    target.getBoundingClientRect();

  const startX =
    a.left +
    a.width * 0.5;

  const startY =
    a.top +
    a.height * 0.5;

  const targetX =
    t.left +
    t.width * 0.5;

  const targetY =
    t.top +
    t.height * 0.5;

  const dx =
    targetX -
    startX;

  const dy =
    targetY -
    startY;

  const distance =
    Math.hypot(
      dx,
      dy
    );

  const duration =
    clamp(
      distance /
        950,
      0.42,
      0.95
    );

  gsap.to(
    arrow,
    {
      x: dx,
      y: dy,
      duration,
      ease: 'power2.in',
      onComplete:
        hitHeart
    }
  );
}

function hitHeart(){
  cue('heart-hit');

  gsap.killTweensOf(
    targetHeart
  );

  gsap.timeline()
    .to(
      targetHeart,
      {
        scale: 1.25,
        duration: 0.08,
        ease: 'power2.out'
      }
    )
    .to(
      targetHeart,
      {
        scale: 0.88,
        duration: 0.12,
        ease: 'power2.inOut'
      }
    )
    .to(
      targetHeart,
      {
        scale: 1,
        duration: 0.12,
        ease: 'back.out(2)'
      }
    );

  gsap.to(
    target,
    {
      y: 140,
      rotation: 18,
      opacity: 0,
      duration: 0.62,
      ease: 'power2.in',
      onComplete(){
        playAct2();
      }
    }
  );
}

/* ============================================================
   POINTER / TOUCH / KEYBOARD
   ============================================================ */

function pointerDown(e){
  if (
    fired ||
    archery.classList.contains(
      'is-done'
    )
  ){
    return;
  }

  dragging =
    true;

  pointerStartY =
    e.clientY;

  pointerY =
    e.clientY;

  getBowMetrics();

  cue('draw-start');

  updateAim();

  try {
    archery.setPointerCapture(
      e.pointerId
    );
  } catch (_) {}
}

function pointerMove(e){
  if (!dragging){
    return;
  }

  pointerY =
    e.clientY;

  const delta =
    pointerY -
    pointerStartY;

  drawAmount =
    clamp01(
      delta / 125
    );

  drawBow(
    drawAmount
  );

  updateAim();
}

function pointerUp(e){
  if (!dragging){
    return;
  }

  dragging =
    false;

  try {
    archery.releasePointerCapture(
      e.pointerId
    );
  } catch (_) {}

  if (
    drawAmount >
    0.08
  ){
    fireArrow();
  } else {
    gsap.to(
      {
        value:
          drawAmount
      },
      {
        value: 0,
        duration: 0.2,
        ease: 'power2.out',
        onUpdate(){
          drawBow(
            this.targets()[0].value
          );
        }
      }
    );
  }
}

archery.addEventListener(
  'pointerdown',
  pointerDown
);

archery.addEventListener(
  'pointermove',
  pointerMove
);

archery.addEventListener(
  'pointerup',
  pointerUp
);

archery.addEventListener(
  'pointercancel',
  pointerUp
);

window.addEventListener(
  'keydown',
  (e) => {
    if (
      e.key ===
      ' '
    ){
      e.preventDefault();

      if (
        !fired
      ){
        if (
          !dragging
        ){
          dragging =
            true;

          getBowMetrics();

          cue(
            'draw-start'
          );
        }

        drawAmount =
          clamp01(
            drawAmount +
            0.08
          );

        drawBow(
          drawAmount
        );

        updateAim();
      }
    }

    if (
      e.key ===
      'Enter'
    ){
      if (
        dragging
      ){
        fireArrow();
      }
    }
  }
);

window.addEventListener(
  'keyup',
  (e) => {
    if (
      e.key ===
      ' '
    ){
      if (
        dragging
      ){
        fireArrow();
      }
    }
  }
);

/* ============================================================
   ACT 2 — ROSE FLOOD
   ============================================================ */

function playAct2(){
  cue('rose-flood');

  gsap.timeline({
    defaults: {
      ease:
        'power2.out'
    }
  })
  .to(
    flood,
    {
      scale: 1,
      opacity: 1,
      duration: 1.25,
      ease:
        'power3.inOut'
    }
  )
  .to(
    hero,
    {
      opacity: 0,
      duration: 0.2
    },
    '<0.85'
  )
  .set(
    archery,
    {
      pointerEvents:
        'none'
    }
  )
  .call(
    playAct3
  );
}

/* ============================================================
   ACT 3 — WISH
   ============================================================ */

const wishText =
  'Happy Birthday';

function splitWish(){
  wishEl.innerHTML =
    '';

  for (
    const ch of wishText
  ){
    const span =
      document.createElement(
        'span'
      );

    span.textContent =
      ch === ' '
        ? '\u00A0'
        : ch;

    span.className =
      'wish__glyph';

    wishEl.appendChild(
      span
    );
  }

  return [
    ...wishEl.querySelectorAll(
      '.wish__glyph'
    )
  ];
}

function playAct3(){
  cue('wish-start');

  const glyphs =
    splitWish();

  gsap.timeline()
    .to(
      field,
      {
        opacity: 1,
        duration: 0.2
      }
    )
    .to(
      camera,
      {
        scale: 1.08,
        duration: 4.2,
        ease: 'none'
      },
      '<'
    )
    .to(
      fgrid,
      {
        opacity: 1,
        duration: 0.5
      },
      '<0.25'
    )
    .to(
      kEyebrow,
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        ease:
          'power3.out'
      },
      '<0.1'
    )
    .to(
      kSub,
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        ease:
          'power3.out'
      },
      '<0.15'
    )
    .to(
      glyphs,
      {
        opacity: 1,
        y: 0,
        rotation: 0,
        stagger: 0.055,
        duration: 0.62,
        ease:
          'back.out(1.5)'
      },
      '<0.12'
    )
    .to(
      uline,
      {
        opacity: 1,
        duration: 0.1
      },
      '<0.18'
    )
    .to(
      uline,
      {
        drawn: 1,
        duration: 1.1,
        ease:
          'power2.inOut'
      }
    )
    .to(
      [
        barTop,
        barBot
      ],
      {
        yPercent:
          (i) =>
            i === 0
              ? -100
              : 100,
        duration: 0.9,
        ease:
          'power3.inOut'
      },
      '+=0.25'
    )
    .call(
      () => {
        cue('wish-done');
        playAct4();
      }
    );
}

/* ============================================================
   ACT 4 — TREE
   ============================================================ */

function playAct4(){
  cue('tree-act4');

  gsap.to(
    bloom,
    {
      opacity: 1,
      scale: 1,
      duration: 0.8,
      ease:
        'power2.out',
      onComplete(){
        startTree();
      }
    }
  );
}

/* ============================================================
   REPLAY
   ============================================================ */

function showReplay(){
  replay.style.opacity =
    '1';

  replay.style.pointerEvents =
    'auto';
}

function replayFilm(){
  cue('replay');

  gsap.killTweensOf(
    '*'
  );

  treeRunning =
    false;

  treeStart =
    0;

  treeLast =
    0;

  resetArchery();

  gsap.set(
    hero,
    {
      opacity: 1
    }
  );

  gsap.set(
    archery,
    {
      pointerEvents:
        'auto'
    }
  );

  setTimeout(
    () => {
      cue('film-start');

      gsap.to(
        targetHeart,
        {
          scale: 1,
          duration: 0.2
        }
      );
    },
    50
  );
}

replay.addEventListener(
  'click',
  replayFilm
);

/* ============================================================
   INITIALIZATION
   ============================================================ */

function init(){
  /*
   * Build expensive image sprites exactly once before the
   * first animation frame. This prevents the mobile browser
   * from freezing while the page is trying to render.
   */
  buildSprites();

  /*
   * Wait for the browser to finish laying out the page before
   * measuring the canvas. This is particularly important on
   * GitHub Pages/mobile browsers.
   */
  requestAnimationFrame(
    () => {
      resizeTree();

      resetArchery();

      cue('film-start');
    }
  );
}

init();

/* ============================================================
   OPTIONAL RECORDING HOOK
   ============================================================ */

if (isRecord){
  recT0 =
    performance.now();
}
function drawFinal(){
  buildScene();
  drawBackground();
  drawGodRays(0, 1);
  drawGlow(T.done);
  drawBokeh(0, 0);
  drawFloaters(99, 0, false);

  drawBranches(99);
  drawHearts(99);

  for (let i = 0; i < 40; i++){
    const h =
      hearts[
        (Math.random() * hearts.length) | 0
      ];

    if (h){
      rested.push({
        x: clamp(
          h.x +
          rand(
            -W * 0.3,
            W * 0.3
          ),
          6,
          W - 6
        ),

        y:
          groundY +
          rand(
            -6,
            H * 0.05
          ),

        box:
          h.box * 0.5,

        idx:
          h.idx,

        rot:
          rand(
            0,
            6.28
          ),

        a: 0.85
      });
    }
  }

  drawRested();
  drawFloaters(
    99,
    0,
    true
  );

  showWish(true);

  window.bdayDone = true;
}

/* ============================================================
   ACTS 1–3 (GSAP) — the bow, the shot, the wish
   ============================================================ */

/* the two headline words become per-glyph spans so each hinges up on its own */
function splitWord(el){
  const chars =
    [...el.textContent];

  el.textContent = '';

  return chars.map((c) => {
    const s =
      document.createElement(
        'span'
      );

    s.className =
      'hl__ch';

    s.textContent =
      c === ' '
        ? ' '
        : c;

    el.appendChild(s);

    return s;
  });
}

const line1Chars =
  splitWord(
    $('wLine1')
  );

const line2Chars =
  splitWord(
    $('wLine2')
  );

const kChars = [
  ...line1Chars,
  ...line2Chars
];

/* drifting light motes behind the scene */
function buildMotes(){
  motes.innerHTML = '';

  for (
    let i = 0;
    i < 12;
    i++
  ){
    const m =
      document.createElement(
        'span'
      );

    m.className =
      'mote';

    const s =
      rand(
        4,
        12
      );

    m.style.width =
      m.style.height =
      `${s}px`;

    m.style.left =
      `${rand(4, 96)}%`;

    m.style.top =
      `${rand(10, 96)}%`;

    motes.appendChild(m);

    gsap.set(
      m,
      {
        opacity:
          rand(
            0.25,
            0.7
          )
      }
    );

    gsap.to(
      m,
      {
        y:
          -rand(
            40,
            140
          ),

        x:
          rand(
            -30,
            30
          ),

        duration:
          rand(
            7,
            14
          ),

        repeat: -1,
        yoyo: true,

        ease:
          'sine.inOut',

        delay:
          -rand(
            0,
            8
          )
      }
    );

    gsap.to(
      m,
      {
        opacity:
          rand(
            0.1,
            0.5
          ),

        duration:
          rand(
            2.5,
            5
          ),

        repeat: -1,
        yoyo: true,

        ease:
          'sine.inOut'
      }
    );
  }
}

/* --- bow geometry (measured; re-measured on resize) -------------------------
   The rig lives lower-left and is rotated so its local "up" axis points at the
   heart; the shot therefore travels on a diagonal. The draw + arrow math all
   live in the rig's LOCAL space (offset geometry is transform-independent, so
   rotation never corrupts it); only the aim ANGLE and the flight DISTANCE come
   from screen measurements. */

const tip =
  $('tip');

let svgScale = 1,
    arrowBaseX = 0,
    arrowBaseY = 0,
    maxDraw = 120,
    curDraw = 0;

let pullUX = 0,
    pullUY = 1;

/* string nock, in bow viewBox units */
const REST_NOCK = 96;

const nockProxy = {
  val:
    REST_NOCK
};

function applyNock(){
  const y =
    nockProxy.val;

  strL.setAttribute(
    'y2',
    y
  );

  strR.setAttribute(
    'y2',
    y
  );

  serving.setAttribute(
    'cy',
    y
  );
}

function refreshRig(){
  /*
   * The grip is anchored here, and the heart sits at its layout
   * centre — using the layout point, not a live rect, keeps the
   * aim steady even while the heart is scaling in.
   */

  const gripX =
    W * 0.24;

  const gripY =
    H * 0.76;

  const heartX =
    W * 0.5;

  const heartY =
    H * 0.33;

  /*
   * Rotation so local "up" (0,-1) maps to the grip→heart direction.
   */

  const aimRad =
    Math.atan2(
      heartX - gripX,
      gripY - heartY
    );

  pullUX =
    -Math.sin(
      aimRad
    );

  pullUY =
    Math.cos(
      aimRad
    );

  /*
   * #bow / #arrow are SVG — no offset* — so measure rects in the
   * rig's LOCAL frame: neutralise the rig transform first.
   */

  nockProxy.val =
    REST_NOCK;

  applyNock();

  gsap.set(
    archery,
    {
      rotation: 0,
      scale: 1,
      x: 0,
      y: 0
    }
  );

  archery.style.left =
    '0px';

  archery.style.top =
    '0px';

  gsap.set(
    arrow,
    {
      x: 0,
      y: 0
    }
  );

  const aR =
    archery.getBoundingClientRect();

  const bR =
    bow.getBoundingClientRect();

  const sR =
    serving.getBoundingClientRect();

  const rR =
    arrow.getBoundingClientRect();

  svgScale =
    bR.width / 460;

  const gripLX =
    (bR.left - aR.left) +
    0.5 * bR.width;

  const gripLY =
    (bR.top - aR.top) +
    (240 / 300) *
      bR.height;

  const nockLX =
    (sR.left - aR.left) +
    0.5 * sR.width;

  const nockLY =
    (sR.top - aR.top) +
    0.5 * sR.height;

  arrowBaseX =
    nockLX -
    (
      (rR.left - aR.left) +
      0.5 * rR.width
    );

  arrowBaseY =
    nockLY -
    (
      (rR.top - aR.top) +
      (205 / 220) *
        rR.height
    );

  /*
   * Anchor the grip at (gripX,gripY) and rotate the rig around it.
   */

  archery.style.left =
    (
      gripX -
      gripLX
    ) + 'px';

  archery.style.top =
    (
      gripY -
      gripLY
    ) + 'px';

  gsap.set(
    archery,
    {
      transformOrigin:
        `${gripLX}px ${gripLY}px`,

      rotation:
        aimRad *
        180 /
        Math.PI
    }
  );

  gsap.set(
    arrow,
    {
      x:
        arrowBaseX,

      y:
        arrowBaseY
    }
  );

  maxDraw =
    Math.min(
      bR.height * 0.72,
      H * 0.16,
      132
    );

  curDraw = 0;
}

function setDraw(d){
  curDraw =
    clamp(
      d,
      0,
      maxDraw
    );

  gsap.set(
    arrow,
    {
      x:
        arrowBaseX,

      y:
        arrowBaseY +
        curDraw
    }
  );

  nockProxy.val =
    REST_NOCK +
    curDraw /
      svgScale;

  applyNock();

  gsap.set(
    aim,
    {
      opacity:
        0.55 *
        (
          curDraw /
          maxDraw
        )
    }
  );
}

/* the target heart's beat — gentle, alive; killed the instant we fire */
let beatTL = null;

function startBeat(){
  gsap.set(
    targetHeart,
    {
      scale: 1
    }
  );

  gsap.set(
    heartGlow,
    {
      scale: 1,
      opacity: 0.7
    }
  );

  beatTL =
    gsap.timeline({
      repeat: -1,
      repeatDelay: 0.5
    });

  beatTL
    .to(
      targetHeart,
      {
        scale: 1.07,
        duration: 0.13,
        ease:
          'power2.out'
      },
      0
    )
    .to(
      heartGlow,
      {
        scale: 1.15,
        opacity: 0.9,
        duration: 0.13,
        ease:
          'power2.out'
      },
      0
    )
    .to(
      targetHeart,
      {
        scale: 1.0,
        duration: 0.2,
        ease:
          'power2.in'
      },
      0.13
    )
    .to(
      targetHeart,
      {
        scale: 1.05,
        duration: 0.12,
        ease:
          'power2.out'
      },
      0.3
    )
    .to(
      targetHeart,
      {
        scale: 1.0,
        duration: 0.5,
        ease:
          'power2.inOut'
      },
      0.42
    )
    .to(
      heartGlow,
      {
        scale: 1.0,
        opacity: 0.7,
        duration: 0.7,
        ease:
          'power2.inOut'
      },
      0.3
    );
}

function stopBeat(){
  if (beatTL){
    beatTL.kill();
    beatTL = null;
  }

  gsap.set(
    targetHeart,
    {
      scale: 1
    }
  );
}

/* a little burst of hearts + sparks where the arrow strikes */
function miniHeartSVG(fill){
  return `<svg viewBox="0 0 24 22" width="100%" height="100%"><path d="M12 20C5.5 15 1.5 11.4 1.5 6.9 1.5 3.6 4 1.5 7 1.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3 0 5.5 2.1 5.5 5.4C23.5 11.4 19.5 15 12 20Z" fill="${fill}"/></svg>`;
}

function burstHearts(){
  const r =
    target.getBoundingClientRect();

  const hr =
    hero.getBoundingClientRect();

  const ox =
    r.left -
    hr.left +
    r.width / 2;

  const oy =
    r.top -
    hr.top +
    r.height *
      0.42;

  const cols = [
    '#ff6f97',
    '#ffb14e',
    '#ff8fae',
    '#ffd36a',
    '#e23b67'
  ];

  const frag =
    document.createDocumentFragment();

  const nodes = [];

  for (
    let i = 0;
    i < 12;
    i++
  ){
    const heart =
      i < 8;

    const el =
      document.createElement(
        'span'
      );

    el.className =
      'burst';

    const s =
      heart
        ? rand(12, 22)
        : rand(4, 8);

    el.style.cssText =
      `position:absolute;left:${ox}px;top:${oy}px;width:${s}px;height:${s}px;margin:${-s / 2}px 0 0 ${-s / 2}px;pointer-events:none;z-index:4;`;

    if (heart){
      el.innerHTML =
        miniHeartSVG(
          pick(cols)
        );
    } else {
      el.style.borderRadius =
        '50%';

      el.style.background =
        'radial-gradient(circle,#fff,rgba(255,210,150,0) 70%)';
    }

    frag.appendChild(el);

    nodes.push({
      el,
      heart
    });
  }

  hero.appendChild(
    frag
  );

  nodes.forEach(
    ({
      el,
      heart
    }) => {
      const ang =
        rand(
          -Math.PI,
          0
        );

      const dist =
        rand(
          heart
            ? 70
            : 40,
          heart
            ? 190
            : 120
        );

      gsap.to(
        el,
        {
          x:
            Math.cos(ang) *
            dist,

          y:
            Math.sin(ang) *
              dist -
            rand(
              10,
              50
            ),

          rotation:
            rand(
              -120,
              120
            ),

          scale:
            heart
              ? rand(
                  0.7,
                  1.2
                )
              : rand(
                  0.4,
                  1
                ),

          duration:
            rand(
              0.7,
              1.15
            ),

          ease:
            'power2.out'
        }
      );

      gsap.to(
        el,
        {
          opacity: 0,
          duration: 0.5,
          delay:
            rand(
              0.35,
              0.6
            ),

          ease:
            'power1.in',

          onComplete:
            () =>
              el.remove()
        }
      );
    }
  );
}

/* --- the shot + Acts 2–3 timeline ------------------------------------------ */

function shotGeom(){
  /*
   * Flight distance = straight-line from the arrow tip to the heart.
   */

  const tipR =
    tip.getBoundingClientRect();

  const tRect =
    target.getBoundingClientRect();

  const tipX =
    tipR.left +
    tipR.width / 2;

  const tipY =
    tipR.top +
    tipR.height / 2;

  const tcx =
    tRect.left +
    tRect.width / 2;

  const tcy =
    tRect.top +
    tRect.height / 2;

  const flightDist =
    Math.hypot(
      tcx - tipX,
      tcy - tipY
    );

  const fallPx =
    Math.min(
      H * 0.26,
      H -
        tcy -
        tRect.height *
          0.4
    );

  const impactX =
    tcx;

  const impactY =
    tcy +
    fallPx;

  const distC =
    Math.hypot(
      Math.max(
        impactX,
        W - impactX
      ),

      Math.max(
        impactY,
        H - impactY
      )
    );

  const reach =
    Math.hypot(
      W / 2,
      H / 2
    );

  return {
    arrowStartY:
      arrowBaseY +
      curDraw,

    arrowFlyY:
      arrowBaseY +
      curDraw -
      flightDist,

    drawnNock:
      REST_NOCK +
      curDraw /
        svgScale,

    fallPx,

    fx:
      impactX -
      W / 2,

    fy:
      impactY -
      H / 2,

    floodScale:
      (
        distC *
        1.12
      ) / 70,

    bloomScale:
      (
        reach *
        1.2
      ) / 30
  };
}

let filmTL = null;

function buildFilm(m){
  const t =
    gsap.timeline({
      paused: true,

      onComplete:
        () => {
          gsap.set(
            field,
            {
              autoAlpha: 0
            }
          );

          treeStart();

          gsap.to(
            bloom,
            {
              autoAlpha: 0,
              duration: 1.15,
              ease:
                'power2.out'
            }
          );
        }
    });

  /* reset (t=0) */

  t.set(
    target,
    {
      y: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1
    }
  )
  .set(
    arrow,
    {
      opacity: 1,
      x: arrowBaseX,
      y: m.arrowStartY,
      scaleY: 1
    }
  )
  .set(
    [flood, bloom],
    {
      autoAlpha: 0,
      scale: 0.001,
      x: 0,
      y: 0
    }
  )
  .set(
    flood,
    {
      x: m.fx,
      y: m.fy
    }
  )
  .set(
    field,
    {
      autoAlpha: 0
    }
  )
  .set(
    '.blob',
    {
      opacity: 0
    }
  )
  .set(
    camera,
    {
      scale: 1,
      yPercent: 0
    }
  )
  .set(
    fgrid,
    {
      xPercent: 0,
      yPercent: 0
    }
  )
  .set(
    barTop,
    {
      yPercent: -100
    }
  )
  .set(
    barBot,
    {
      yPercent: 100
    }
  )
  .set(
    kEyebrow,
    {
      opacity: 0,
      y: 12
    }
  )
  .set(
    kSub,
    {
      opacity: 0,
      y: 12
    }
  )
  .set(
    kChars,
    {
      transformPerspective: 620,
      transformOrigin:
        '50% 100%',
      yPercent: 135,
      rotationX: -82
    }
  )
  .set(
    uline,
    {
      drawn: 0
    }
  );

  /* --- the shot: string snaps, arrow flies up into the heart -------- */

  t.fromTo(
    nockProxy,
    {
      val:
        m.drawnNock
    },
    {
      val:
        REST_NOCK,

      duration:
        0.5,

      ease:
        'elastic.out(1,0.34)',

      onUpdate:
        applyNock
    },
    0
  )
  .to(
    arrow,
    {
      y:
        m.arrowFlyY,

      duration:
        0.26,

      ease:
        'power2.in'
    },
    0
  )
  .to(
    arrow,
    {
      scaleY: 1.16,
      duration: 0.14,
      ease:
        'power2.in'
    },
    0
  )
  .to(
    arrow,
    {
      scaleY: 1.0,
      duration: 0.1,
      ease:
        'power1.out'
    },
    0.16
  )
  .to(
    aim,
    {
      opacity: 0,
      duration: 0.18
    },
    0
  )
  .to(
    [eyebrow, hint],
    {
      opacity: 0,
      duration: 0.2,
      ease:
        'power1.out'
    },
    0
  );

  /* --- the strike --- */

  t.add(
    burstHearts,
    0.26
  )
  .to(
    target,
    {
      x: 7,
      y: -9,
      duration: 0.06,
      ease:
        'power2.out'
    },
    0.26
  )
  .to(
    target,
    {
      x: 0,
      y: 0,
      duration: 0.32,
      ease:
        'power2.out'
    },
    0.32
  )
  .to(
    target,
    {
      scale: 1.14,
      duration: 0.06,
      ease:
        'power2.out'
    },
    0.26
  )
  .to(
    target,
    {
      scale: 1.0,
      duration: 0.26,
      ease:
        'power2.inOut'
    },
    0.32
  )
  .to(
    arrow,
    {
      rotation: '+=4',
      duration: 0.05,
      yoyo: true,
      repeat: 4,
      ease:
        'sine.inOut'
    },
    0.27
  )
  .set(
    arrow,
    {
      rotation: 0
    },
    0.52
  )
  .to(
    arrow,
    {
      opacity: 0,
      duration: 0.16,
      ease:
        'power1.out'
    },
    0.56
  );

  /* --- the fall + the burst / flood --- */

  t.to(
    target,
    {
      y:
        m.fallPx,

      scaleX: 0.84,
      scaleY: 1.3,

      duration: 0.34,

      ease:
        'power1.in'
    },
    0.64
  )
  .to(
    target,
    {
      scaleX: 1.4,
      scaleY: 0.6,
      duration: 0.07,
      ease:
        'power2.out'
    },
    0.98
  )
  .set(
    flood,
    {
      autoAlpha: 1
    },
    1.00
  )
  .fromTo(
    flood,
    {
      scale: 0.02
    },
    {
      scale:
        m.floodScale,

      duration: 0.34,

      ease:
        'power2.in'
    },
    1.00
  )
  .to(
    target,
    {
      opacity: 0,
      duration: 0.12,
      ease:
        'power1.out'
    },
    1.06
  );

  /* seam: the field is the same rose as the flood */

  t.set(
    field,
    {
      autoAlpha: 1
    },
    1.32
  )
  .set(
    hero,
    {
      autoAlpha: 0
    },
    1.33
  )
  .to(
    '.blob',
    {
      opacity: 1,
      duration: 0.6,
      ease:
        'power2.out'
    },
    1.34
  )
  .set(
    flood,
    {
      autoAlpha: 0
    },
    1.36
  );

  /* --- the camera push --- */

  t.fromTo(
    camera,
    {
      scale: 1.0,
      yPercent: 0
    },
    {
      scale: 1.07,
      yPercent: -1.3,
      duration: 2.6,
      ease: 'none'
    },
    1.38
  )
  .fromTo(
    fgrid,
    {
      xPercent: 0,
      yPercent: 0
    },
    {
      xPercent: -1.5,
      yPercent: -1.0,
      duration: 2.6,
      ease: 'none'
    },
    1.38
  );

  /* beat markers for recorder soundtrack */

  t.call(
    cue,
    ['hit'],
    0.26
  )
  .call(
    cue,
    ['flood'],
    1.00
  )
  .call(
    cue,
    ['wish'],
    1.68
  )
  .call(
    cue,
    ['wish2'],
    2.06
  )
  .call(
    cue,
    ['bloom'],
    3.42
  );

  /* cinema bars */

  t.to(
    barTop,
    {
      yPercent: 0,
      duration: 0.6,
      ease:
        'power2.out'
    },
    1.5
  )
  .to(
    barBot,
    {
      yPercent: 0,
      duration: 0.6,
      ease:
        'power2.out'
    },
    1.5
  );

  /* --- the kinetic wish --- */

  t.to(
    kEyebrow,
    {
      opacity: 1,
      y: 0,
      duration: 0.45,
      ease:
        'power3.out'
    },
    1.54
  )
  .to(
    line1Chars,
    {
      yPercent: 0,
      rotationX: 0,
      duration: 0.55,
      ease:
        'power3.out',
      stagger: 0.033
    },
    1.68
  )
  .to(
    line2Chars,
    {
      yPercent: 0,
      rotationX: 0,
      duration: 0.55,
      ease:
        'power3.out',
      stagger: 0.033
    },
    2.06
  )
  .to(
    uline,
    {
      drawn: 1,
      duration: 0.45,
      ease:
        'power2.inOut'
    },
    2.54
  )
  .to(
    kSub,
    {
      opacity: 1,
      y: 0,
      duration: 0.45,
      ease:
        'power3.out'
    },
    2.74
  );

  /* --- the handoff bloom --- */

  t.to(
    barTop,
    {
      yPercent: -100,
      duration: 0.5,
      ease:
        'power2.in'
    },
    3.32
  )
  .to(
    barBot,
    {
      yPercent: 100,
      duration: 0.5,
      ease:
        'power2.in'
    },
    3.32
  )
  .set(
    bloom,
    {
      autoAlpha: 1
    },
    3.42
  )
  .fromTo(
    bloom,
    {
      scale: 0.02
    },
    {
      scale:
        m.bloomScale,
      duration: 0.58,
      ease:
        'power2.in'
    },
    3.42
  );

  return t;
}

/* --- draw / release interaction -------------------------------------------- */

let played = false,
    drawing = false,
    startPX = 0,
    startPY = 0,
    startDraw = 0;

function fire(){
  if (played) return;

  played = true;
  drawing = false;

  stopBeat();

  cue('release');
  cue('whoosh');

  filmTL =
    buildFilm(
      shotGeom()
    );

  filmTL.play(0);
}

function springBack(){
  const from =
    curDraw;

  gsap.to(
    { d: from },
    {
      d: 0,
      duration: 0.55,
      ease:
        'elastic.out(1,0.4)',

      onUpdate(){
        setDraw(
          this.targets()[0].d
        );
      }
    }
  );
}
function autoFire(){
  if (played) return;

  recT0 =
    performance.now();

  cue('draw');

  gsap.to(
    { d: curDraw },
    {
      d:
        maxDraw * 0.94,

      duration:
        0.62,

      ease:
        'power2.inOut',

      onUpdate(){
        setDraw(
          this.targets()[0].d
        );
      },

      onComplete:
        () =>
          gsap.delayedCall(
            0.16,
            fire
          )
    }
  );
}

archery.addEventListener(
  'pointerdown',
  (e) => {
    if (played) return;

    drawing =
      true;

    try {
      archery.setPointerCapture(
        e.pointerId
      );
    } catch (_) {}

    startPX =
      e.clientX;

    startPY =
      e.clientY;

    startDraw =
      curDraw;

    e.preventDefault();
  }
);

archery.addEventListener(
  'pointermove',
  (e) => {
    if (!drawing) return;

    /*
     * Project the drag onto the pull-back axis,
     * so dragging back along the aim works at
     * any shot angle.
     */
    const proj =
      (
        e.clientX -
        startPX
      ) *
        pullUX +
      (
        e.clientY -
        startPY
      ) *
        pullUY;

    setDraw(
      startDraw +
      proj
    );
  }
);

function endDraw(){
  if (!drawing) return;

  drawing =
    false;

  if (
    curDraw >
    maxDraw * 0.26
  ){
    fire();
  } else {
    springBack();
  }
}

archery.addEventListener(
  'pointerup',
  endDraw
);

archery.addEventListener(
  'pointercancel',
  endDraw
);

archery.addEventListener(
  'keydown',
  (e) => {
    if (played) return;

    if (
      e.key === 'Enter' ||
      e.key === ' '
    ){
      e.preventDefault();

      autoFire();
    }
  }
);

/* ============================================================
   BOOT ACT 1
   Reveal target + bow + hint,
   then start the beat.
   ============================================================ */

function enter(){
  gsap.set(
    hero,
    {
      autoAlpha: 1
    }
  );

  refreshRig();

  setDraw(0);

  gsap.set(
    [
      eyebrow,
      hint
    ],
    {
      opacity: 0,
      y: 14
    }
  );

  gsap.set(
    target,
    {
      opacity: 0,
      y: 10,
      scaleX: 0.9,
      scaleY: 0.9
    }
  );

  gsap.set(
    archery,
    {
      opacity: 0,
      scale: 0.85
    }
  );

  gsap.set(
    heartGlow,
    {
      opacity: 0,
      scale: 1
    }
  );

  gsap.set(
    arrow,
    {
      opacity: 1
    }
  );

  const tl =
    gsap.timeline({
      onComplete:
        startBeat
    });

  tl.to(
    target,
    {
      opacity: 1,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      duration: 0.8,
      ease:
        'power3.out'
    },
    0.1
  )
  .to(
    heartGlow,
    {
      opacity: 0.7,
      duration: 0.8,
      ease:
        'power2.out'
    },
    0.2
  )
  .to(
    archery,
    {
      opacity: 1,
      scale: 1,
      duration: 0.8,
      ease:
        'power3.out'
    },
    0.28
  )
  .to(
    eyebrow,
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease:
        'power3.out'
    },
    0.4
  )
  .to(
    hint,
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease:
        'power3.out'
    },
    0.7
  );
}

function armReplay(){
  replay.hidden =
    false;

  requestAnimationFrame(
    () =>
      replay.classList.add(
        'is-shown'
      )
  );
}

/* ============================================================
   RESET — back to Act 1
   ============================================================ */

function resetAll(){
  treeStop();

  showWish(false);

  window.bdayDone =
    false;

  replayArmed =
    false;

  replay.classList.remove(
    'is-shown'
  );

  replay.hidden =
    true;

  if (filmTL){
    filmTL.pause(0);
  }

  gsap.set(
    [
      flood,
      bloom
    ],
    {
      autoAlpha: 0
    }
  );

  gsap.set(
    field,
    {
      autoAlpha: 0
    }
  );

  gsap.set(
    arrow,
    {
      opacity: 1,
      scaleY: 1
    }
  );

  played =
    false;

  enter();
}

/* ============================================================
   SIZING + BOOT
   ============================================================ */

function resize(){
  dpr =
    Math.min(
      window.devicePixelRatio || 1,
      2
    );

  W =
    canvas.clientWidth;

  H =
    canvas.clientHeight;

  canvas.width =
    Math.round(
      W * dpr
    );

  canvas.height =
    Math.round(
      H * dpr
    );

  ctx.setTransform(
    dpr,
    0,
    0,
    dpr,
    0,
    0
  );

  buildSprites();

  buildScene();

  if (reduceMotion){
    drawFinal();
    return;
  }

  if (
    played &&
    filmTL
  ){
    const at =
      filmTL.time();

    const active =
      filmTL.isActive();

    filmTL =
      buildFilm(
        shotGeom()
      );

    filmTL.pause(
      at
    );

    if (active){
      filmTL.play(
        at
      );
    }
  } else {
    refreshRig();

    setDraw(0);
  }
}

let resizeRAF =
  0;

window.addEventListener(
  'resize',
  () => {
    if (resizeRAF) return;

    resizeRAF =
      requestAnimationFrame(
        () => {
          resizeRAF =
            0;

          resize();
        }
      );
  }
);

resize();

if (reduceMotion){
  drawFinal();
} else {
  buildMotes();

  document.fonts &&
    document.fonts.ready.then(
      () => {
        refreshRig();

        setDraw(0);
      }
    );

  enter();

  replay.addEventListener(
    'click',
    resetAll
  );
}

/* ============================================================
   RECORDING HOOK
   ============================================================ */

if (isRecord){
  window.bdayAPI = {
    start(){
      autoFire();
    },

    replay(){
      resetAll();
    }
  };
   }
