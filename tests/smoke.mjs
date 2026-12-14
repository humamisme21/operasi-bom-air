// Uji asap (smoke test) Operasi Bom Air.
//
//   npm run build && npm test        -> menyajikan folder out/ (persis yang tayang di Cloudflare), lalu menguji
//   npm run test:ketat               -> sama, tapi diulang 3 putaran
//   BASE_URL=https://operasi-bom-air.honesthumam.workers.dev npm test   -> menguji versi yang sudah tayang
//
// Memainkan game di ukuran desktop & HP, melempar bom air, lalu mengecek:
// - tombol "Mulai misi" menutup kartu briefing
// - bom air mengurangi tangki 3/3 -> 2/3, lalu tangki terisi ulang
// - tidak ada error JavaScript
// - tidak ada scroll horizontal
// - asap yang melewati batas negara memunculkan notifikasi tetangga (minimal sekali)
// - papan skor: tersimpan, urut, maksimal 5, tahan data rusak & penyimpanan diblokir
// Screenshot disimpan di tests/out/.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'out');
const PORT = 3123;
const ulangIdx = process.argv.indexOf('--ulang');
const ULANG = ulangIdx > 0 ? Number(process.argv[ulangIdx + 1]) || 1 : 1;

// Server statis kecil untuk folder out/, meniru Cloudflare: /x dicari sebagai x, x.html, atau x/index.html
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.woff2': 'font/woff2' };
async function startServer() {
  const dir = path.join(ROOT, 'out');
  if (!existsSync(path.join(dir, 'index.html'))) {
    console.error('Belum ada hasil build. Jalankan dulu: npm run build');
    process.exit(1);
  }
  const find = p => [p, p + '.html', path.join(p, 'index.html')].find(f => f.startsWith(dir) && existsSync(f) && statSync(f).isFile());
  const srv = createServer((req, res) => {
    const file = find(path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    const status = file ? 200 : 404;
    const body = readFileSync(file || path.join(dir, '404.html'));
    res.writeHead(status, { 'content-type': TYPES[path.extname(file || '.html')] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise(r => srv.listen(PORT, r));
  return { url: `http://localhost:${PORT}`, srv };
}

async function run(browser, base, vw, vh, name, borderTest) {
  const pg = await browser.newPage({ viewport: { width: vw, height: vh } });
  const errs = [];
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(base + (borderTest ? '/?uji=batas' : '/'));
  await pg.waitForFunction(() => document.getElementById('total').textContent !== '0');  // game sudah jalan
  await pg.waitForTimeout(500);
  // catat kalau gelembung tetangga PERNAH muncul (gelembung hilang sendiri setelah 3,4 dtk)
  await pg.evaluate(() => {
    const el = document.getElementById('neighbor');
    window.__neighborShown = 0;
    new MutationObserver(() => { if (el.classList.contains('show')) window.__neighborShown++; })
      .observe(el, { attributes: true, attributeFilter: ['class'] });
  });
  const tankIs = async (txt, ms) => {  // teks tangki baru diperbarui di frame animasi berikutnya
    try {
      await pg.waitForFunction(t => document.getElementById('tankTxt').textContent === t, txt, { timeout: ms });
      return true;
    } catch { return false; }
  };
  const checks = {};
  checks.tetes_tangki = await pg.locator('#drops svg').count() === 3;  // 6 berarti game jalan dobel
  await pg.click('#btnStart');
  checks.mulai = await pg.locator('#overlay').isHidden();
  const box = await pg.locator('#map').boundingBox();
  if (!borderTest) {
    checks.tangki_penuh = await tankIs('3/3', 1000);
    await pg.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    checks.bom_air = await tankIs('2/3', 1000);
    checks.isi_ulang = await tankIs('3/3', 4000);  // isi ulang 2,6 dtk pada kecepatan 1×
  }
  await pg.click('#btnSpeed');
  if (!borderTest) {
    for (let k = 0; k < 4; k++) {
      await pg.mouse.click(box.x + box.width * (0.3 + 0.1 * k), box.y + box.height * 0.5);
      await pg.waitForTimeout(700);
    }
  }
  await pg.waitForTimeout(borderTest ? 8000 : 5000);
  mkdirSync(OUT, { recursive: true });
  await pg.screenshot({ path: path.join(OUT, `${name}.png`) });
  const info = await pg.evaluate(() => ({
    saved: document.getElementById('saved').textContent,
    haze: document.getElementById('hazeTxt').textContent,
    neighbor: window.__neighborShown,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  checks.tanpa_error = errs.length === 0;
  checks.tanpa_scroll_samping = !info.overflow;
  if (borderTest) checks.asap_tetangga = info.neighbor > 0;
  const gagal = Object.keys(checks).filter(k => !checks[k]);
  console.log(gagal.length ? 'GAGAL' : 'OK   ', name.padEnd(14), JSON.stringify(info), gagal.length ? 'gagal: ' + gagal.join(', ') : '', errs.join(' | '));
  await pg.close();
  return !gagal.length;
}

// Papan skor: misi diakhiri langsung lewat window.__bomAir.selesai() (hanya ada di mode ?uji=...)
async function runSkor(browser, base, vw, vh, name) {
  const checks = {}, errs = [];
  const open = async (pg) => {
    await pg.goto(base + '/?uji=skor');
    await pg.waitForFunction(() => window.__bomAir && document.getElementById('total').textContent !== '0');
  };
  const finish = async (pg) => {
    await pg.click(await pg.locator('#btnStart').isVisible() ? '#btnStart' : '#btnAgain');
    await pg.waitForTimeout(1200);
    await pg.evaluate(() => window.__bomAir.selesai());
  };
  const board = pg => pg.evaluate(() => ({
    shown: !document.getElementById('board').hidden,
    rows: document.querySelectorAll('#boardList li').length,
    now: [...document.querySelectorAll('#boardList li')].findIndex(li => li.classList.contains('now')),
    rekorBaru: !document.getElementById('newRecord').hidden,
    pcts: [...document.querySelectorAll('#boardList li span:nth-child(2)')].map(s => parseInt(s.textContent)),
  }));

  const pg = await browser.newPage({ viewport: { width: vw, height: vh } });
  pg.on('pageerror', e => errs.push(String(e)));
  await open(pg);
  await pg.evaluate(() => localStorage.removeItem('bomair.best.v1'));
  await open(pg);
  checks.belum_ada_rekor = await pg.locator('#bestLine').isHidden();
  // 1) misi pertama: langsung jadi rekor baru
  await finish(pg);
  let b = await board(pg);
  checks.skor_pertama = b.shown && b.rows === 1 && b.now === 0 && b.rekorBaru;
  // 2) misi kedua: daftar jadi 2 baris dan tetap urut
  await finish(pg);
  b = await board(pg);
  checks.skor_kedua = b.rows === 2 && b.now >= 0 && b.pcts[0] >= b.pcts[1];
  // 3) setelah refresh, rekor masih ada dan muncul di kartu briefing
  await open(pg);
  checks.rekor_tersimpan = await pg.locator('#bestLine').isVisible() && /Rekor terbaikmu: \d+%/.test(await pg.locator('#bestLine').textContent());
  // 4) urutan: persen terbesar dulu, kalau sama yang lebih cepat dulu; yang terbawah tergeser keluar.
  //    Rekor isian selesai di detik 0, jadi skor misi tes (±1 detik) selalu kalah cepat kalau persennya sama.
  const seed = [80, 95, 100, 85, 90];
  await pg.evaluate(seed => localStorage.setItem('bomair.best.v1', JSON.stringify(
    seed.map(pct => ({ pct, ha: pct * 10, stars: 2, time: 0, date: Date.now() })))), seed);
  await open(pg);
  await finish(pg);
  b = await board(pg);
  const mine = parseInt((await pg.locator('#endText').textContent()).match(/\((\d+)%\)/)[1]);
  const rank = seed.filter(p => p >= mine).length;
  const expect = [...seed].sort((x, y) => y - x);
  expect.splice(rank, 0, mine);
  checks.urutan = b.rows === 5 && b.pcts.join() === expect.slice(0, 5).join() && b.now === (rank < 5 ? rank : -1) && !b.rekorBaru;
  // 5) papan sudah penuh rekor 100% yang lebih cepat: skor baru tidak masuk, maksimal 5 baris
  await pg.evaluate(() => localStorage.setItem('bomair.best.v1', JSON.stringify(
    Array.from({ length: 5 }, (_, k) => ({ pct: 100, ha: 9999, stars: 3, time: 0, date: Date.now() - k * 864e5 })))));
  await open(pg);
  await finish(pg);
  b = await board(pg);
  checks.maksimal_5 = b.rows === 5 && b.now === -1 && !b.rekorBaru;
  mkdirSync(OUT, { recursive: true });
  await pg.screenshot({ path: path.join(OUT, `${name}.png`) });
  // 6) data rusak di penyimpanan tidak bikin error
  await pg.evaluate(() => localStorage.setItem('bomair.best.v1', '{rusak'));
  await open(pg);
  await finish(pg);
  b = await board(pg);
  checks.data_rusak_aman = b.rows === 1 && b.now === 0;
  await pg.close();

  // 7) penyimpanan diblokir (mode privat): papan disembunyikan, game tetap jalan
  const pv = await browser.newPage({ viewport: { width: vw, height: vh } });
  pv.on('pageerror', e => errs.push(String(e)));
  await pv.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('diblokir', 'SecurityError'); } }));
  await open(pv);
  await finish(pv);
  checks.tanpa_penyimpanan = await pv.locator('#endCard').isVisible() && await pv.locator('#board').isHidden();
  await pv.close();

  checks.tanpa_error = errs.length === 0;
  const gagal = Object.keys(checks).filter(k => !checks[k]);
  console.log(gagal.length ? 'GAGAL' : 'OK   ', name.padEnd(14), gagal.length ? 'gagal: ' + gagal.join(', ') : '', errs.join(' | '));
  return !gagal.length;
}

let server = null;
const base = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/$/, '') : (server = await startServer()).url;
console.log('Menguji', base, ULANG > 1 ? `(${ULANG} putaran)` : '');
// PW_CHROMIUM: jalur Chromium lain, misalnya di container Claude Code: /opt/pw-browsers/chromium
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const results = [];
try {
  for (let r = 1; r <= ULANG; r++) {
    if (ULANG > 1) console.log(`== putaran ${r}`);
    for (const [vw, vh, tag] of [[1280, 800, 'desktop'], [390, 780, 'hp']]) {
      results.push(await run(browser, base, vw, vh, `${tag}-main`, false));
      results.push(await run(browser, base, vw, vh, `${tag}-batas`, true));
      results.push(await runSkor(browser, base, vw, vh, `${tag}-skor`));
    }
  }
} finally {
  await browser.close();
  server?.srv.close();
}
const lulus = results.filter(Boolean).length;
console.log(`\nHasil: ${lulus}/${results.length} lulus`);
process.exit(lulus === results.length ? 0 : 1);
