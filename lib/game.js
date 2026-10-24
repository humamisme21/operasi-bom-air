// Logika game Operasi Bom Air. Isinya sama dengan versi satu-file (Versi 2);
// bedanya dibungkus startGame() supaya bisa dihentikan lagi saat komponen React dilepas.
export function startGame() {
const $ = id => document.getElementById(id);
const stage = $('stage'), cv = $('map'), ctx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ac = new AbortController(), on = { signal: ac.signal };
// ?uji=batas: angin ke Timur + api dekat batas negara, khusus untuk tes otomatis
const UJI = new URLSearchParams(location.search).get('uji');

const HA = 4, WATER = 0, GRASS = 1, TREE = 2, PEAT = 3, BURNT = 4;
const BASE = [0, .34, .2, .14];      // peluang merambat per detik
const BURN = [0, 2, 4, 6];           // lama terbakar (detik)
const R_DROP = 2.7, WET_T = 10, SMOLDER_T = 4, RECHARGE = 2.6, MAXC = 3;
const WAVES = [0, 30, 60, 90];
const OUT = '#13261b', TAU = Math.PI * 2;
const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const NAMES = ['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut'];
const isVeg = t => t === GRASS || t === TREE || t === PEAT;
const fmt = n => Math.round(n).toLocaleString('id-ID');
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

let cols = 0, rows = 0, N = 0, type, fire, age, wet, scorch, from, seed, pine;
let cw = 0, ch = 0, cs = 16, ox = 0, oy = 0, dpr = 1;
const bg = document.createElement('canvas'), bctx = bg.getContext('2d');
let dirty = true, burning = [], smolder = [];
const wind = { dir: 0, str: .6, tdir: 0, tstr: .6, next: 12 };
let state = 'ready', speed = 1, simTime = 0, acc = 0, totalVeg = 1;
let tank = { c: MAXC, p: 0 }, bombs = 0, putOut = 0, waveIdx = 0, waves = WAVES.slice();
let planes = [], drops = [], smoke = [], rings = [], floats = [], streaks = [], embers = [];
let clock = 0, hover = null, shownSaved = 0;
let borderX = 0, hazeCount = 0, lastHaze = -99, neighborTimer = 0;
const stats = { saved: 0, burnt: 0, hot: 0, smol: 0 };

/* ---------- noise ---------- */
function makeNoise() {
  const g = new Float32Array(64 * 64);
  for (let i = 0; i < g.length; i++) g[i] = Math.random();
  const s = t => t * t * (3 - 2 * t);
  const v = (a, b) => g[((a & 63) << 6) + (b & 63)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), w = s(y - yi);
    const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
}
const fbm = (n, x, y) => n(x, y) * .6 + n(x * 2.1 + 7, y * 2.1 + 3) * .3 + n(x * 4.3 + 1, y * 4.3 + 9) * .1;
const quant = (arr, q) => Array.from(arr).sort((a, b) => a - b)[Math.floor((arr.length - 1) * q)];

/* ---------- game setup ---------- */
function newGame(intro) {
  const r = stage.getBoundingClientRect();
  const w = Math.max(240, r.width), h = Math.max(200, r.height);
  const t = Math.min(22, Math.max(11, w / 56));
  cols = Math.max(22, Math.round(w / t)); rows = Math.max(16, Math.round(h / t)); N = cols * rows;
  type = new Uint8Array(N); fire = new Uint8Array(N); age = new Uint8Array(N); wet = new Uint8Array(N);
  scorch = new Uint8Array(N); from = new Uint8Array(N); seed = new Float32Array(N); pine = new Uint8Array(N);

  const nE = makeNoise(), nM = makeNoise(), nP = makeNoise(), nV = makeNoise();
  const e = new Float32Array(N), m = new Float32Array(N), p = new Float32Array(N);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    e[i] = fbm(nE, x / 10, y / 10); m[i] = fbm(nM, x / 9, y / 9); p[i] = fbm(nP, x / 12, y / 12);
  }
  const wT = quant(e, .08), mT = quant(m, .8), pT = quant(p, .83);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    seed[i] = Math.random() * TAU;
    pine[i] = fbm(nV, x / 7, y / 7) > .56 ? 1 : 0;
    type[i] = e[i] < wT ? WATER : m[i] > mT ? GRASS : p[i] > pT ? PEAT : TREE;
  }
  // sungai berkelok
  if (Math.random() < .75) {
    const vert = cols >= rows ? Math.random() < .7 : Math.random() < .3;
    const L = vert ? rows : cols, W = vert ? cols : rows;
    let pos = W * (.3 + Math.random() * .4), d = 0;
    const set = (a, s) => { if (a < 0 || a >= W) return; const x = vert ? a : s, y = vert ? s : a; type[y * cols + x] = WATER; };
    for (let s = 0; s < L; s++) {
      d = Math.max(-1, Math.min(1, d + (Math.random() - .5) * .7));
      pos = Math.max(2, Math.min(W - 3, pos + d * .6));
      const q = Math.round(pos); set(q, s); if (Math.random() < .5) set(q + 1, s);
    }
  }
  totalVeg = 0; for (let i = 0; i < N; i++) if (isVeg(type[i])) totalVeg++;
  totalVeg = Math.max(1, totalVeg);

  wind.dir = wind.tdir = UJI === 'batas' ? 0 : Math.random() * TAU; wind.str = wind.tstr = .5 + Math.random() * .3; wind.next = 12;
  simTime = 0; acc = 0; tank = { c: MAXC, p: 0 }; bombs = 0; putOut = 0;
  borderX = cols - Math.max(3, Math.round(cols * .07)); hazeCount = 0; lastHaze = -99;
  $('neighbor').classList.remove('show');
  waves = WAVES.slice(); waveIdx = 0;
  planes = []; drops = []; smoke = []; rings = []; floats = []; embers = [];
  streaks = Array.from({ length: 16 }, () => ({ x: Math.random() * cols, y: Math.random() * rows, ph: Math.random() * TAU }));

  spawnWave(3);
  recount(); shownSaved = stats.saved * HA;
  layout(); hud();
  state = 'ready';
  $('overlay').hidden = !intro; $('startCard').hidden = false; $('endCard').hidden = true;
  showBestLine();
  $('pauseBadge').hidden = true; $('btnPause').textContent = 'Mulai';
  if (!intro) toast('Peta baru siap. Klik peta untuk mulai misi.');
}

function spawnWave(n) {
  let made = 0;
  for (let k = 0; k < 500 && made < n; k++) {
    const x = UJI === 'batas' ? borderX - 3 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * (cols - 6)), y = 3 + Math.floor(Math.random() * (rows - 6)), i = y * cols + x;
    if ((type[i] === TREE || type[i] === PEAT) && !fire[i] && !wet[i]) {
      fire[i] = 1; age[i] = 0; made++;
      rings.push({ x: x + .5, y: y + .5, t: 0, k: 'alert' });
    }
  }
  waveIdx++;
  rebuild();
  if (waveIdx > 1) toast(`Titik api baru terdeteksi! Gelombang ${waveIdx}/${WAVES.length}`);
}

function rebuild() {
  burning = []; smolder = [];
  for (let i = 0; i < N; i++) { if (fire[i] === 1) burning.push(i); else if (fire[i] === 2) smolder.push(i); }
}
function recount() {
  let s = 0, b = 0;
  for (let i = 0; i < N; i++) { if (isVeg(type[i])) { if (!fire[i]) s++; } else if (type[i] === BURNT) b++; }
  stats.saved = s; stats.burnt = b; stats.hot = burning.length; stats.smol = smolder.length;
}
function dirName(d) {
  const b = ((d * 180 / Math.PI) + 90 + 3600) % 360;
  return NAMES[Math.round(b / 45) % 8];
}

/* ---------- simulation tick (1 detik) ---------- */
function tick() {
  simTime++;
  const ign = [], out = [];
  const wx = Math.cos(wind.dir), wy = Math.sin(wind.dir), k = wind.str * 1.6;
  for (const i of burning) {
    age[i]++;
    const x = i % cols, y = (i / cols) | 0, src = age[i] <= 1 ? .65 : 1;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const j = ny * cols + nx;
      if (fire[j] || wet[j] || !isVeg(type[j])) continue;
      const diag = dx && dy;
      const c = (dx * wx + dy * wy) / (diag ? 1.4142 : 1);
      const p = BASE[type[j]] * Math.max(.06, 1 + k * c) * src * (diag ? .75 : 1);
      if (Math.random() < p) ign.push(j);
    }
    // bara terbawa angin melompati sekat
    if (age[i] >= 2 && wind.str > .55 && Math.random() < .022 * wind.str) {
      const d = 2 + Math.floor(Math.random() * 2), a = wind.dir + (Math.random() - .5) * .6;
      const nx = Math.round(x + Math.cos(a) * d), ny = Math.round(y + Math.sin(a) * d);
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
        const j = ny * cols + nx;
        if (!fire[j] && !wet[j] && isVeg(type[j])) { ign.push(j); embers.push({ x0: x + .5, y0: y + .5, x1: nx + .5, y1: ny + .5, t: 0 }); }
      }
    }
    if (age[i] >= BURN[type[i]]) out.push(i);
  }
  for (const i of out) { fire[i] = 0; from[i] = type[i]; type[i] = BURNT; }
  for (const j of ign) if (!fire[j] && !wet[j] && isVeg(type[j])) { fire[j] = 1; age[j] = 0; }

  let re = 0;
  for (const i of smolder) {
    if (fire[i] !== 2) continue;
    if (age[i] > 0) age[i]--;
    if (age[i] === 0) {
      if (Math.random() < .45) { fire[i] = 1; age[i] = 0; re++; }
      else { fire[i] = 0; wet[i] = 4; }
    }
  }
  for (let i = 0; i < N; i++) if (wet[i]) wet[i]--;
  if (re) toast(`Gambut menyala lagi! (${re} petak)`);

  if (--wind.next <= 0) {
    wind.tdir = wind.dir + (Math.random() - .5) * 2.4;
    wind.tstr = .3 + Math.random() * .75;
    wind.next = 12 + Math.floor(Math.random() * 10);
    toast(`Angin berubah, bertiup ke ${dirName(wind.tdir)}`);
  }

  rebuild();
  const active = burning.length + smolder.length;
  if (waveIdx < waves.length) {
    if (!active && waves[waveIdx] > simTime + 3) { waves[waveIdx] = simTime + 3; toast('Api padam. Tetap siaga, satelit masih memantau…'); }
    if (simTime >= waves[waveIdx]) spawnWave(2);
  } else if (!active) {
    recount(); dirty = true; hud(); endGame(); return;
  }
  recount(); dirty = true; hud();
}

/* ---------- water bombing ---------- */
function drop(tx, ty) {
  let put = 0, smol = 0;
  const R = R_DROP;
  for (let y = Math.floor(ty - R); y <= Math.ceil(ty + R); y++) for (let x = Math.floor(tx - R); x <= Math.ceil(tx + R); x++) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
    if (Math.hypot(x + .5 - tx, y + .5 - ty) > R) continue;
    const i = y * cols + x;
    if (fire[i] === 1) {
      put++;
      if (type[i] === PEAT) { fire[i] = 2; age[i] = SMOLDER_T; smol++; }
      else { fire[i] = 0; scorch[i] = 1; wet[i] = WET_T; }
    } else if (fire[i] === 2) { fire[i] = 0; wet[i] = WET_T; put++; }
    else if (isVeg(type[i])) wet[i] = Math.max(wet[i], WET_T);
  }
  putOut += put - smol;
  rings.push({ x: tx, y: ty, t: 0, k: 'splash' });
  for (let k = 0; k < 28; k++) {
    const a = Math.random() * TAU, v = 1.5 + Math.random() * 4;
    drops.push({ x: tx, y: ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: .45 + Math.random() * .35 });
  }
  if (put - smol > 0) floats.push({ x: tx, y: ty - .4, text: `Padam ×${put - smol}`, color: '#bfe9ff', t: 0 });
  if (smol) floats.push({ x: tx, y: ty + .8, text: `Gambut membara ×${smol}`, color: '#ffb36b', t: 0 });
  if (!put) floats.push({ x: tx, y: ty - .4, text: 'Lahan dibasahi', color: '#e6f6ff', t: 0 });
  rebuild(); recount(); dirty = true; hud();
}

/* ---------- layout & terrain ---------- */
function layout() {
  const r = stage.getBoundingClientRect();
  cw = r.width; ch = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(1, Math.round(cw * dpr)); cv.height = Math.max(1, Math.round(ch * dpr));
  if (!cols) return;
  cs = Math.min(cw / cols, ch / rows); ox = (cw - cols * cs) / 2; oy = (ch - rows * cs) / 2;
  bg.width = Math.max(1, Math.ceil(cols * cs * dpr)); bg.height = Math.max(1, Math.ceil(rows * cs * dpr));
  dirty = true;
}

function drawTree(b, x, y, i) {
  const s = seed[i], fr = s % 1;
  const cx = (x + .5) * cs + Math.cos(s * 3) * cs * .12, cy = (y + .5) * cs + Math.sin(s * 5) * cs * .1;
  const r = cs * (.5 + fr * .12), lw = Math.max(1, cs * .075);
  const sc = scorch[i];
  const base = sc ? '#8a8a3c' : pine[i] ? '#23744a' : ['#2f8f3a', '#3c9f40', '#2a8440'][Math.floor(s) % 3];
  const hi = sc ? '#aaa555' : pine[i] ? '#46a368' : '#6cc45a';
  b.fillStyle = 'rgba(10,30,15,.28)';
  b.beginPath(); b.ellipse(cx + r * .25, cy + r * .6, r * .78, r * .3, 0, 0, TAU); b.fill();
  b.lineJoin = 'round'; b.strokeStyle = OUT;
  // batang
  b.fillStyle = '#7a4a26'; b.lineWidth = lw;
  b.beginPath(); b.rect(cx - r * .11, cy + r * .2, r * .22, r * .42); b.fill(); b.stroke();
  if (pine[i]) {
    const tris = [[cx, cy - r * .75, r * .88, cy + r * .42], [cx, cy - r * 1.35, r * .64, cy - r * .1]];
    b.lineWidth = lw * 2;
    for (const t of tris) { b.beginPath(); b.moveTo(t[0], t[1]); b.lineTo(t[0] + t[2], t[3]); b.lineTo(t[0] - t[2], t[3]); b.closePath(); b.stroke(); }
    b.fillStyle = base;
    for (const t of tris) { b.beginPath(); b.moveTo(t[0], t[1]); b.lineTo(t[0] + t[2], t[3]); b.lineTo(t[0] - t[2], t[3]); b.closePath(); b.fill(); }
    b.fillStyle = hi;
    b.beginPath(); b.moveTo(cx - r * .05, cy - r * 1.15); b.lineTo(cx - r * .38, cy - r * .2); b.lineTo(cx - r * .12, cy - r * .2); b.closePath(); b.fill();
  } else {
    const cs3 = [[cx, cy - r * .15, r * .72], [cx - r * .42, cy + r * .12, r * .5], [cx + r * .42, cy + r * .1, r * .52]];
    b.lineWidth = lw * 2;
    for (const c of cs3) { b.beginPath(); b.arc(c[0], c[1], c[2], 0, TAU); b.stroke(); }
    b.fillStyle = base;
    for (const c of cs3) { b.beginPath(); b.arc(c[0], c[1], c[2], 0, TAU); b.fill(); }
    b.fillStyle = hi;
    b.beginPath(); b.arc(cx - r * .26, cy - r * .4, r * .25, 0, TAU); b.fill();
  }
}

function drawTerrain() {
  const b = bctx;
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  b.clearRect(0, 0, cols * cs, rows * cs);
  const G = ['#3ea6e3', '#a3d65c', '#4f9b3e', '#7b6542', '#3d3936'];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    b.fillStyle = type[i] === GRASS && scorch[i] ? '#c2b65e' : G[type[i]];
    b.fillRect(x * cs, y * cs, cs + .7, cs + .7);
  }
  b.lineCap = 'round';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, tp = type[i], X = x * cs, Y = y * cs, s = seed[i];
    if (tp === WATER) {
      b.strokeStyle = '#f0d68c'; b.lineWidth = Math.max(1.5, cs * .2);
      b.beginPath();
      if (y > 0 && type[i - cols] !== WATER) { b.moveTo(X, Y); b.lineTo(X + cs, Y); }
      if (y < rows - 1 && type[i + cols] !== WATER) { b.moveTo(X, Y + cs); b.lineTo(X + cs, Y + cs); }
      if (x > 0 && type[i - 1] !== WATER) { b.moveTo(X, Y); b.lineTo(X, Y + cs); }
      if (x < cols - 1 && type[i + 1] !== WATER) { b.moveTo(X + cs, Y); b.lineTo(X + cs, Y + cs); }
      b.stroke();
      if (s > 4.2) {
        b.strokeStyle = 'rgba(255,255,255,.6)'; b.lineWidth = Math.max(1, cs * .08);
        b.beginPath(); b.arc(X + cs * .5, Y + cs * .62, cs * .22, Math.PI * 1.15, Math.PI * 1.85); b.stroke();
      }
    } else if (tp === GRASS) {
      b.strokeStyle = scorch[i] ? '#9b8f43' : '#6fae3e'; b.lineWidth = Math.max(1, cs * .07);
      for (let k = 0; k < 2; k++) {
        const tx = X + cs * (.22 + .56 * ((s * (k + 1) * 1.7) % 1)), ty = Y + cs * (.35 + .45 * ((s * (k + 2) * 2.3) % 1));
        b.beginPath(); b.moveTo(tx - cs * .1, ty - cs * .15); b.lineTo(tx, ty); b.lineTo(tx + cs * .1, ty - cs * .15); b.stroke();
      }
    } else if (tp === PEAT) {
      b.fillStyle = '#62503a';
      b.beginPath(); b.ellipse(X + cs * (.35 + (s % 1) * .3), Y + cs * .6, cs * .28, cs * .14, 0, 0, TAU); b.fill();
      b.strokeStyle = '#3f3220'; b.lineWidth = Math.max(1, cs * .07);
      for (let k = 0; k < 3; k++) {
        const rx = X + cs * (.25 + k * .25), ry = Y + cs * .7;
        b.beginPath(); b.moveTo(rx, ry); b.lineTo(rx + (k - 1) * cs * .06, ry - cs * (.3 + ((s * (k + 3)) % 1) * .2)); b.stroke();
      }
    } else if (tp === BURNT) {
      b.fillStyle = '#58514b';
      b.beginPath(); b.arc(X + cs * (.2 + (s % 1) * .6), Y + cs * .3, cs * .07, 0, TAU); b.fill();
      b.beginPath(); b.arc(X + cs * .7, Y + cs * (.5 + ((s * 3) % 1) * .3), cs * .06, 0, TAU); b.fill();
      if (from[i] === TREE) {
        b.fillStyle = '#1c1816'; b.fillRect(X + cs * .44, Y + cs * .35, cs * .13, cs * .42);
        b.strokeStyle = '#1c1816'; b.lineWidth = Math.max(1, cs * .07);
        b.beginPath(); b.moveTo(X + cs * .5, Y + cs * .5); b.lineTo(X + cs * .7, Y + cs * .3); b.stroke();
      } else if (from[i] === PEAT) {
        b.fillStyle = '#26221f'; b.beginPath(); b.ellipse(X + cs * .5, Y + cs * .55, cs * .3, cs * .16, 0, 0, TAU); b.fill();
      }
    }
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x; if (type[i] === TREE) drawTree(b, x, y, i);
  }
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    if (!wet[i] || type[i] === WATER) continue;
    b.fillStyle = `rgba(95,185,255,${.14 + .2 * Math.min(1, wet[i] / 6)})`;
    b.fillRect(x * cs, y * cs, cs + .7, cs + .7);
    if (seed[i] > 4.4) {
      const dx = (x + .7) * cs, dy = (y + .35) * cs, q = cs * .16;
      b.beginPath(); b.moveTo(dx, dy - q * 1.4); b.quadraticCurveTo(dx + q, dy, dx, dy + q * .6); b.quadraticCurveTo(dx - q, dy, dx, dy - q * 1.4);
      b.fillStyle = '#e2f4ff'; b.fill(); b.lineWidth = Math.max(.8, cs * .05); b.strokeStyle = OUT; b.stroke();
    }
  }
  // wilayah negara tetangga + garis batas
  const BX = borderX * cs, H = rows * cs;
  b.fillStyle = 'rgba(255,240,200,.12)'; b.fillRect(BX, 0, cols * cs - BX, H);
  b.lineCap = 'butt';
  b.strokeStyle = OUT; b.lineWidth = Math.max(4, cs * .34);
  b.beginPath(); b.moveTo(BX, 0); b.lineTo(BX, H); b.stroke();
  b.lineWidth = Math.max(2.5, cs * .2);
  b.strokeStyle = '#ffffff'; b.beginPath(); b.moveTo(BX, 0); b.lineTo(BX, H); b.stroke();
  b.setLineDash([cs * .6, cs * .6]); b.strokeStyle = '#e8452c';
  b.beginPath(); b.moveTo(BX, 0); b.lineTo(BX, H); b.stroke(); b.setLineDash([]);
  for (let y = 2; y < rows; y += 6) {           // patok batas
    const py = (y + .5) * cs, w = cs * .5;
    b.fillStyle = '#f2efe6'; b.strokeStyle = OUT; b.lineWidth = Math.max(1.2, cs * .08);
    b.beginPath(); b.rect(BX - w / 2, py - w * .8, w, w * 1.3); b.fill(); b.stroke();
    b.fillStyle = '#e8452c'; b.fillRect(BX - w / 2 + 1, py - w * .8 + 1, w - 2, w * .45);
  }
  const fsz = Math.max(10, cs * .62);
  b.save(); b.translate(BX + fsz * .9, H / 2); b.rotate(Math.PI / 2);
  b.font = `${fsz}px "Lilita One","Baloo 2",system-ui,sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle';
  b.lineJoin = 'round'; b.lineWidth = Math.max(3, fsz * .3); b.strokeStyle = OUT;
  const lbl = 'BATAS NEGARA  ·  NEGERI TETANGGA →';
  b.strokeText(lbl, 0, 0); b.fillStyle = '#fff4c7'; b.fillText(lbl, 0, 0);
  b.restore();
  dirty = false;
}

function hazeCrossed() {
  hazeCount++;
  $('hazeTxt').textContent = `Kiriman asap ke-${fmt(hazeCount)}`;
  if (clock - lastHaze < 6) return;          // jangan banjir notifikasi
  lastHaze = clock;
  const el = $('neighbor'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(neighborTimer); neighborTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

/* ---------- rendering ---------- */
function flame(x, y, h, w, lean, fill, stroke) {
  ctx.beginPath(); ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w * 1.15, y - h * .45, x - w * .25 + lean * .5, y - h * .72, x + lean, y - h);
  ctx.bezierCurveTo(x + w * .25 + lean * .5, y - h * .72, x + w * 1.15, y - h * .45, x + w, y);
  ctx.quadraticCurveTo(x, y + w * .75, x - w, y); ctx.closePath();
  if (stroke) ctx.stroke();
  ctx.fillStyle = fill; ctx.fill();
}
function rr(x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function drawPlane(x, y, ang, S, sh) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const parts = [
    ['r', -S * .58, -S * .24, S * .14, S * .48, S * .05, '#e8452c'],
    ['r', -S * .13, -S * .62, S * .27, S * 1.24, S * .09, '#e8452c'],
    ['e', 0, 0, S * .58, S * .13, '#ffcf3d'],
    ['e', S * .27, 0, S * .11, S * .075, '#8fd8ff']
  ];
  ctx.lineWidth = Math.max(1.2, S * .04); ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
  for (const p of parts) {
    ctx.beginPath();
    if (p[0] === 'r') rr(p[1], p[2], p[3], p[4], p[5]); else ctx.ellipse(p[1], p[2], p[3], p[4], 0, 0, TAU);
    ctx.fillStyle = sh ? 'rgba(5,20,10,.28)' : p[p.length - 1]; ctx.fill();
    if (!sh) ctx.stroke();
  }
  if (!sh) {
    ctx.fillStyle = '#2f7fc1';
    ctx.beginPath(); rr(-S * .32, -S * .045, S * .36, S * .09, S * .04); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(S * .1, s * S * .32, S * .1, S * .055, 0, 0, TAU);
      ctx.fillStyle = '#ffcf3d'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(S * .22, s * S * .32, S * .13, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
      const pa = clock * 40;
      ctx.beginPath(); ctx.moveTo(S * .22, s * S * .32 - Math.cos(pa) * S * .13); ctx.lineTo(S * .22, s * S * .32 + Math.cos(pa) * S * .13); ctx.stroke();
    }
  }
  ctx.restore();
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0d2218'; ctx.fillRect(0, 0, cw, ch);
  if (!cols) return;
  const W = cols * cs, H = rows * cs, t = clock;
  ctx.drawImage(bg, ox, oy, W, H);
  ctx.save(); ctx.translate(ox, oy);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,105,30,.16)';
  for (const i of burning) { const x = i % cols, y = (i / cols) | 0; ctx.beginPath(); ctx.arc((x + .5) * cs, (y + .5) * cs, cs * 1.1, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';

  for (const i of smolder) {
    const x = i % cols, y = (i / cols) | 0, cx = (x + .5) * cs, cy = (y + .55) * cs;
    const a = .45 + .4 * Math.sin(t * 4 + seed[i] * 2);
    ctx.fillStyle = `rgba(255,80,30,${a})`;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(cx + Math.cos(seed[i] + k * 2.1) * cs * .22, cy + Math.sin(seed[i] + k * 2.1) * cs * .18, cs * .1, 0, TAU); ctx.fill(); }
  }

  const lean = Math.cos(wind.dir) * wind.str * cs * .55;
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, cs * .07); ctx.strokeStyle = '#6e1b06';
  for (const i of burning) {
    const x = i % cols, y = (i / cols) | 0, tp = type[i], life = age[i] / BURN[tp];
    let k = life < .2 ? .72 : life >= .75 ? .7 : 1;
    if (tp === GRASS) k *= .78; else if (tp === PEAT) k *= .85;
    const fl = reduce ? 1 : 1 + .14 * Math.sin(t * 11 + seed[i] * 3) + .06 * Math.sin(t * 23 + seed[i]);
    const bx = (x + .5) * cs, by = (y + .85) * cs, h = cs * 1.25 * k * fl, w = cs * .36 * k;
    flame(bx, by, h, w, lean, '#ff6b1f', true);
    flame(bx, by - cs * .02, h * .6, w * .55, lean * .6, '#ffd23f', false);
  }

  for (const s of smoke) {
    const a = .4 * (1 - s.t / s.max) * Math.min(1, s.t * 4);
    ctx.fillStyle = `rgba(150,146,140,${a})`;
    ctx.beginPath(); ctx.arc(s.x * cs, s.y * cs, s.r * cs, 0, TAU); ctx.fill();
  }

  for (const e of embers) {
    const u = e.t / .7, x = e.x0 + (e.x1 - e.x0) * u, y = e.y0 + (e.y1 - e.y0) * u - Math.sin(u * Math.PI) * 1.2;
    ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.arc(x * cs, y * cs, Math.max(2, cs * .14), 0, TAU); ctx.fill();
  }

  const wx = Math.cos(wind.dir), wy = Math.sin(wind.dir);
  ctx.strokeStyle = `rgba(255,255,255,${.12 + .25 * wind.str})`; ctx.lineWidth = Math.max(1.2, cs * .09); ctx.lineCap = 'round';
  for (const s of streaks) {
    const px = s.x * cs, py = s.y * cs, L = cs * (1.6 + wind.str * 1.6);
    ctx.beginPath();
    for (let q = 0; q <= 6; q++) {
      const f = q / 6, along = -f * L, perp = Math.sin(f * TAU + t * 3 + s.ph) * cs * .18 * f;
      const xx = px + wx * along - wy * perp, yy = py + wy * along + wx * perp;
      q ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
    }
    ctx.stroke();
  }

  for (const r of rings) {
    const X = r.x * cs, Y = r.y * cs;
    if (r.k === 'splash') {
      const u = Math.min(1, r.t / .7), rad = R_DROP * cs * (1 - Math.pow(1 - u, 3));
      ctx.fillStyle = `rgba(120,200,255,${.45 * (1 - u)})`; ctx.beginPath(); ctx.arc(X, Y, rad, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${.9 * (1 - u)})`; ctx.lineWidth = Math.max(2, cs * .14); ctx.stroke();
    } else if (r.k === 'target') {
      const u = Math.min(1, r.t / .62);
      ctx.setLineDash([cs * .45, cs * .3]); ctx.strokeStyle = `rgba(255,207,61,${1 - u * .5})`; ctx.lineWidth = Math.max(2, cs * .12);
      ctx.beginPath(); ctx.arc(X, Y, R_DROP * cs * (1.25 - u * .25), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    } else {
      for (let k = 0; k < 3; k++) {
        const u = ((r.t - k * .35) / 1.1); if (u < 0 || u > 1) continue;
        ctx.strokeStyle = `rgba(255,70,40,${1 - u})`; ctx.lineWidth = Math.max(2, cs * .13);
        ctx.beginPath(); ctx.arc(X, Y, cs * (.6 + u * 3.2), 0, TAU); ctx.stroke();
      }
    }
  }
  ctx.fillStyle = '#d2efff';
  for (const d of drops) { const s = Math.max(1.5, cs * .14 * (1 - d.t / d.max)); ctx.beginPath(); ctx.arc(d.x * cs, d.y * cs, s, 0, TAU); ctx.fill(); }

  if (hover && (state === 'run' || state === 'ready')) {
    const empty = state === 'run' && tank.c <= 0, X = hover.x * cs, Y = hover.y * cs;
    ctx.setLineDash([cs * .4, cs * .3]); ctx.lineWidth = 2;
    ctx.strokeStyle = empty ? 'rgba(255,170,60,.95)' : 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(X, Y, R_DROP * cs, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(X - cs * .5, Y); ctx.lineTo(X + cs * .5, Y); ctx.moveTo(X, Y - cs * .5); ctx.lineTo(X, Y + cs * .5); ctx.stroke();
  }
  ctx.restore();

  // pesawat (boleh keluar batas peta)
  ctx.save(); ctx.translate(ox, oy);
  const S = Math.max(30, cs * 2.6);
  for (const pass of [true, false]) for (const p of planes) {
    const u = p.t / p.dur, x = (p.sx + (p.ex - p.sx) * u) * cs, y = (p.sy + (p.ey - p.sy) * u) * cs;
    const ang = Math.atan2(p.ey - p.sy, p.ex - p.sx);
    if (pass) drawPlane(x + S * .35, y + S * .5, ang, S, true); else drawPlane(x, y, ang, S, false);
  }
  const fs = Math.max(14, cs * .85);
  ctx.font = `${fs}px "Lilita One", "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const f of floats) {
    const u = f.t / 1.6, X = f.x * cs, Y = (f.y - u * 1.4) * cs;
    ctx.globalAlpha = u < .7 ? 1 : 1 - (u - .7) / .3;
    ctx.lineWidth = Math.max(3, fs * .22); ctx.strokeStyle = OUT; ctx.strokeText(f.text, X, Y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, X, Y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ---------- HUD ---------- */
const lvl = [];
(function buildDrops() {
  const box = $('drops');
  for (let k = 0; k < MAXC; k++) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 20 26');
    const d = 'M10 1.5 C10 1.5 2.5 11 2.5 17 a7.5 7.5 0 0 0 15 0 C17.5 11 10 1.5 10 1.5Z';
    svg.innerHTML = `<defs><clipPath id="dc${k}"><path d="${d}"/></clipPath></defs>
      <g clip-path="url(#dc${k})"><rect width="20" height="26" fill="#244d3b"/><rect class="lv" x="0" y="0" width="20" height="26" fill="#4cb3ec"/></g>
      <path d="${d}" fill="none" stroke="#0b1a12" stroke-width="2"/>`;
    box.appendChild(svg); lvl.push(svg.querySelector('.lv'));
  }
})();
let lastTankTxt = '';
function tankHud() {
  for (let k = 0; k < MAXC; k++) {
    const f = k < tank.c ? 1 : k === tank.c ? tank.p : 0;
    lvl[k].setAttribute('y', (26 * (1 - f)).toFixed(1));
  }
  const s = `${tank.c}/${MAXC}`;
  if (s !== lastTankTxt) { $('tankTxt').textContent = s; lastTankTxt = s; }
}
function hud() {
  $('total').textContent = fmt(totalVeg * HA);
  $('burnt').textContent = fmt(stats.burnt * HA) + ' ha';
  $('hot').textContent = stats.hot + (stats.smol ? ` · ${stats.smol} bara` : '');
  $('wave').textContent = `${Math.min(waveIdx, WAVES.length)}/${WAVES.length}`;
  $('time').textContent = mmss(simTime);
  const tot = totalVeg;
  $('barSaved').style.width = (stats.saved / tot * 100) + '%';
  $('barFire').style.width = ((stats.hot + stats.smol) / tot * 100) + '%';
  $('barBurnt').style.width = (stats.burnt / tot * 100) + '%';
  $('windName').textContent = dirName(wind.dir);
  $('windSpd').textContent = Math.round(6 + wind.str * 28) + ' km/j';
}
let lastSavedTxt = '';
function savedHud(dt) {
  const target = stats.saved * HA;
  shownSaved += (target - shownSaved) * Math.min(1, dt * 6);
  if (Math.abs(target - shownSaved) < 1) shownSaved = target;
  const s = fmt(shownSaved);
  if (s !== lastSavedTxt) { $('saved').textContent = s; lastSavedTxt = s; }
}
let toastTimer = 0;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- state ---------- */
function start() {
  if (state !== 'ready') return;
  state = 'run'; $('overlay').hidden = true; $('btnPause').textContent = 'Jeda';
  toast('Misi dimulai! Klik peta untuk menjatuhkan bom air.');
}
function togglePause() {
  if (state === 'ready') { start(); return; }
  if (state === 'run') state = 'pause'; else if (state === 'pause') state = 'run'; else return;
  $('pauseBadge').hidden = state !== 'pause';
  $('btnPause').textContent = state === 'pause' ? 'Lanjut' : 'Jeda';
}
function endGame() {
  state = 'over';
  const pct = stats.saved / totalVeg;
  const stars = pct >= .9 ? 3 : pct >= .75 ? 2 : pct >= .5 ? 1 : 0;
  const titles = ['Hutan banyak yang hilang', 'Api berhasil dijinakkan', 'Kerja bagus, tim!', 'Hutan terselamatkan!'];
  const star = on => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5.2 10.6 11.7 1.7-8.5 8.2 2 11.6L20 29.6 9.6 35.1l2-11.6-8.5-8.2 11.7-1.7z" fill="${on ? '#ffcf3d' : '#cfdcc9'}" stroke="#0b1a12" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  $('stars').innerHTML = [0, 1, 2].map(k => star(k < stars)).join('');
  $('stars').setAttribute('aria-label', `${stars} dari 3 bintang`);
  $('endTitle').textContent = titles[stars];
  $('endText').textContent = `Semua gelombang api padam. ${fmt(stats.saved * HA)} ha dari ${fmt(totalVeg * HA)} ha hutan selamat (${Math.round(pct * 100)}%), ${fmt(stats.burnt * HA)} ha hangus.`;
  $('rBombs').textContent = bombs; $('rOut').textContent = fmt(putOut); $('rTime').textContent = mmss(simTime);
  $('rHaze').textContent = fmt(hazeCount);
  showBoard(saveBest({ pct: Math.round(pct * 100), ha: stats.saved * HA, stars, time: simTime, date: Date.now() }));
  $('overlay').hidden = false; $('startCard').hidden = true; $('endCard').hidden = false;
  $('pauseBadge').hidden = true; $('btnPause').textContent = 'Jeda';
}

/* ---------- papan skor (localStorage, per perangkat) ---------- */
const BEST_KEY = 'bomair.best.v1', BEST_MAX = 5;
const starTxt = n => '⭐'.repeat(n) || '–';
// null = penyimpanan tidak bisa dipakai (mode privat / diblokir)
function loadBest() {
  try {
    const a = JSON.parse(localStorage.getItem(BEST_KEY) || '[]');
    return Array.isArray(a) ? a.filter(e => e && Number.isFinite(e.pct) && Number.isFinite(e.time)) : [];
  } catch (err) {
    return err instanceof SyntaxError ? [] : null;  // data rusak: mulai dari kosong
  }
}
function saveBest(entry) {
  const list = loadBest();
  if (!list) return null;
  list.push(entry);
  list.sort((a, b) => b.pct - a.pct || a.time - b.time);  // persen terbesar, lalu yang tercepat
  const top = list.slice(0, BEST_MAX);
  try { localStorage.setItem(BEST_KEY, JSON.stringify(top)); } catch { return null; }
  return { top, rank: top.indexOf(entry) };
}
function dayTxt(ms) {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString() ? 'hari ini' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}
function showBoard(res) {
  $('board').hidden = !res;
  if (!res) return;
  $('newRecord').hidden = res.rank !== 0;
  $('boardList').replaceChildren(...res.top.map((e, k) => {
    const li = document.createElement('li');
    if (k === res.rank) li.className = 'now';
    for (const [txt, cls] of [[`${k + 1}.`, 'muted'], [`${e.pct}%`], [starTxt(e.stars)], [`${fmt(e.ha)} ha`], [mmss(e.time), 'muted'], [dayTxt(e.date), 'muted day']]) {
      const s = document.createElement('span'); s.textContent = txt; if (cls) s.className = cls; li.append(s);
    }
    return li;
  }));
}
function showBestLine() {
  const best = (loadBest() || [])[0];
  $('bestLine').hidden = !best;
  if (best) $('bestLine').textContent = `🏆 Rekor terbaikmu: ${best.pct}% ${starTxt(best.stars)}`;
}

/* ---------- input ---------- */
function toMap(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left - ox) / cs, y: (e.clientY - r.top - oy) / cs };
}
cv.addEventListener('pointerdown', e => {
  const m = toMap(e);
  if (m.x < 0 || m.y < 0 || m.x > cols || m.y > rows) return;
  if (state === 'ready') start();
  if (state !== 'run') return;
  if (tank.c <= 0) { floats.push({ x: m.x, y: m.y - .4, text: 'Tangki kosong!', color: '#ffcf3d', t: 0 }); return; }
  tank.c--; bombs++;
  const side = m.x < cols / 2 ? -1 : 1;
  const sx = side < 0 ? -5 : cols + 5, sy = m.y + (Math.random() - .5) * 6;
  planes.push({ sx, sy, ex: 2 * m.x - sx, ey: 2 * m.y - sy, tx: m.x, ty: m.y, t: 0, dur: 1.25, dropped: false });
  rings.push({ x: m.x, y: m.y, t: 0, k: 'target' });
}, on);
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hover = toMap(e); }, on);
cv.addEventListener('pointerleave', () => { hover = null; }, on);
$('btnPause').addEventListener('click', togglePause, on);
$('btnSpeed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('btnSpeed').textContent = `Kecepatan ${speed}×`; }, on);
$('btnNew').addEventListener('click', () => newGame(false), on);
$('btnStart').addEventListener('click', start, on);
$('btnAgain').addEventListener('click', () => { newGame(false); start(); }, on);
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); togglePause(); }
  else if (e.key === 'n' || e.key === 'N') newGame(false);
}, on);

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; clock += dt;
  const live = state === 'run';
  if (cols) {
    if (live) {
      const sdt = dt * speed;
      acc += sdt;
      while (acc >= 1 && state === 'run') { acc -= 1; tick(); }
      if (tank.c < MAXC) { tank.p += sdt / RECHARGE; if (tank.p >= 1) { tank.c++; tank.p = 0; } }
      const diff = Math.atan2(Math.sin(wind.tdir - wind.dir), Math.cos(wind.tdir - wind.dir));
      wind.dir += diff * Math.min(1, sdt * .6);
      wind.str += (wind.tstr - wind.str) * Math.min(1, sdt * .6);
    }
    if (state !== 'pause') {
      for (const p of planes) {
        p.t += dt;
        const u = p.t / p.dur;
        if (u > .42 && u < .55 && Math.random() < .8) {
          const px = p.sx + (p.ex - p.sx) * u, py = p.sy + (p.ey - p.sy) * u;
          drops.push({ x: px, y: py, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, t: 0, max: .35 });
        }
        if (!p.dropped && u >= .5) { p.dropped = true; drop(p.tx, p.ty); }
      }
      planes = planes.filter(p => p.t < p.dur);
      for (const d of drops) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .92; d.vy *= .92; }
      drops = drops.filter(d => d.t < d.max);
      for (const r of rings) r.t += dt;
      rings = rings.filter(r => r.t < (r.k === 'alert' ? 2 : .8));
      for (const f of floats) f.t += dt;
      floats = floats.filter(f => f.t < 1.6);
      for (const e of embers) e.t += dt;
      embers = embers.filter(e => e.t < .7);

      const wx = Math.cos(wind.dir), wy = Math.sin(wind.dir);
      const rate = live ? 1.3 : .6;
      for (const i of burning) if (smoke.length < 380 && Math.random() < dt * rate) {
        smoke.push({ x: i % cols + .3 + Math.random() * .4, y: ((i / cols) | 0) + .1, r: .22, t: 0, max: 1.8 + Math.random() * 1.2, j: Math.random() - .5 });
      }
      for (const i of smolder) if (smoke.length < 380 && Math.random() < dt * .5) {
        smoke.push({ x: i % cols + .5, y: ((i / cols) | 0) + .4, r: .15, t: 0, max: 1.4, j: Math.random() - .5 });
      }
      for (const s of smoke) {
        s.t += dt; s.r += dt * .38;
        const px = s.x;
        s.x += (wx * wind.str * 1.9 + s.j * .4) * dt;
        s.y += (wy * wind.str * 1.9 - .6) * dt;
        if (!s.crossed && px < borderX && s.x >= borderX) { s.crossed = true; if (live) hazeCrossed(); }
      }
      smoke = smoke.filter(s => s.t < s.max);
      const sp = reduce ? 1 : 2 + wind.str * 6;
      for (const s of streaks) {
        s.x += wx * sp * dt; s.y += wy * sp * dt;
        if (s.x < -4) s.x += cols + 8; else if (s.x > cols + 4) s.x -= cols + 8;
        if (s.y < -4) s.y += rows + 8; else if (s.y > rows + 4) s.y -= rows + 8;
      }
    }
    if (dirty) drawTerrain();
    savedHud(dt);
    tankHud();
    const bearing = ((wind.dir * 180 / Math.PI) + 90 + 3600) % 360;
    $('windArrow').setAttribute('transform', `rotate(${bearing.toFixed(1)})`);
  }
  render();
  raf = requestAnimationFrame(frame);
}

const ro = new ResizeObserver(() => {
  const r = stage.getBoundingClientRect();
  if (r.width < 60 || r.height < 60) return;
  if (!cols) newGame(true); else layout();
});
ro.observe(stage);
let raf = requestAnimationFrame(frame);
// khusus tes otomatis: ?uji=... boleh langsung mengakhiri misi
if (UJI) window.__bomAir = { selesai: endGame };
return () => {
  ac.abort(); cancelAnimationFrame(raf); ro.disconnect();
  delete window.__bomAir;
  clearTimeout(toastTimer); clearTimeout(neighborTimer);
  $('drops').replaceChildren();
};
}
