// Uji asap (smoke test) Operasi Bom Air.
//
//   npm run build && npm test        -> menyalakan server lokal sendiri, lalu menguji
//   npm run test:ketat               -> sama, tapi diulang 3 putaran
//   BASE_URL=https://xxx.vercel.app npm test   -> menguji versi yang sudah di-deploy
//
// Memainkan game di ukuran desktop & HP, melempar bom air, lalu mengecek:
// - tombol "Mulai misi" menutup kartu briefing
// - bom air mengurangi tangki 3/3 -> 2/3, lalu tangki terisi ulang
// - tidak ada error JavaScript
// - tidak ada scroll horizontal
// - asap yang melewati batas negara memunculkan notifikasi tetangga (minimal sekali)
// Screenshot disimpan di tests/out/.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'out');
const PORT = 3123;
const ulangIdx = process.argv.indexOf('--ulang');
const ULANG = ulangIdx > 0 ? Number(process.argv[ulangIdx + 1]) || 1 : 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function startServer() {
  if (!existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
    console.error('Belum ada hasil build. Jalankan dulu: npm run build');
    process.exit(1);
  }
  const srv = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(PORT)],
    { cwd: ROOT, stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
  const url = `http://localhost:${PORT}`;
  for (let k = 0; k < 60; k++) {
    try { if ((await fetch(url)).ok) return { url, srv }; } catch {}
    await sleep(500);
  }
  srv.kill();
  throw new Error('Server lokal tidak mau menyala di port ' + PORT);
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
    }
  }
} finally {
  await browser.close();
  server?.srv.kill();
}
const lulus = results.filter(Boolean).length;
console.log(`\nHasil: ${lulus}/${results.length} lulus`);
process.exit(lulus === results.length ? 0 : 1);
