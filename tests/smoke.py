"""Uji asap (smoke test) Operasi Bom Air.

Jalankan dari folder operasi-bom-air:  python3 tests/smoke.py
Memainkan game di ukuran desktop & HP, melempar bom air, lalu mengecek:
- tombol "Mulai misi" menutup kartu briefing
- bom air mengurangi tangki 3/3 -> 2/3, lalu tangki terisi ulang
- tidak ada error JavaScript
- tidak ada scroll horizontal
- asap yang melewati batas negara memunculkan notifikasi tetangga (minimal sekali)
Screenshot disimpan di tests/out/.
"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'

def page_html(border_test=False):
    s = (ROOT / 'index.html').read_text(encoding='utf-8')
    if border_test:  # angin ke Timur + api dekat batas, supaya asap pasti menyeberang
        s = s.replace("wind.dir = wind.tdir = Math.random() * TAU", "wind.dir = wind.tdir = 0")
        s = s.replace("const x = 3 + Math.floor(Math.random() * (cols - 6))",
                      "const x = cols - Math.max(3, Math.round(cols * .07)) - 3 + Math.floor(Math.random() * 2)")
    return ('<!doctype html><html><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'
            + s + '</body></html>')

async def run(b, vw, vh, name, border_test):
    pg = await b.new_page(viewport={'width': vw, 'height': vh})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.set_content(page_html(border_test))
    await pg.wait_for_timeout(800)
    # catat kalau gelembung tetangga PERNAH muncul (gelembung hilang sendiri setelah 3,4 dtk)
    await pg.evaluate("""() => {
        const el = document.getElementById('neighbor');
        window.__neighborShown = 0;
        new MutationObserver(() => { if (el.classList.contains('show')) window.__neighborShown++; })
            .observe(el, { attributes: true, attributeFilter: ['class'] });
    }""")
    async def tank_is(txt, ms):  # teks tangki baru diperbarui di frame animasi berikutnya
        try:
            await pg.wait_for_function("t => document.getElementById('tankTxt').textContent === t", arg=txt, timeout=ms)
            return True
        except Exception:
            return False
    checks = {}
    await pg.click('#btnStart')
    checks['mulai'] = await pg.locator('#overlay').is_hidden()
    box = await pg.locator('#map').bounding_box()
    if not border_test:
        checks['tangki_penuh'] = await tank_is('3/3', 1000)
        await pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.5)
        checks['bom_air'] = await tank_is('2/3', 1000)
        checks['isi_ulang'] = await tank_is('3/3', 4000)  # isi ulang 2,6 dtk pada kecepatan 1×
    await pg.click('#btnSpeed')
    if not border_test:
        for k in range(4):
            await pg.mouse.click(box['x'] + box['width'] * (0.3 + 0.1 * k), box['y'] + box['height'] * 0.5)
            await pg.wait_for_timeout(700)
    await pg.wait_for_timeout(8000 if border_test else 5000)
    OUT.mkdir(parents=True, exist_ok=True)
    await pg.screenshot(path=str(OUT / f'{name}.png'))
    info = await pg.evaluate("""({
        saved: document.getElementById('saved').textContent,
        haze: document.getElementById('hazeTxt').textContent,
        neighbor: window.__neighborShown,
        overflow: document.documentElement.scrollWidth > innerWidth
    })""")
    checks['tanpa_error'] = not errs
    checks['tanpa_scroll_samping'] = not info['overflow']
    if border_test:
        checks['asap_tetangga'] = info['neighbor'] > 0
    ok = all(checks.values())
    gagal = [k for k, v in checks.items() if not v]
    print(('OK  ' if ok else 'GAGAL'), name, info, ('gagal: ' + ', '.join(gagal)) if gagal else '', errs or '')
    await pg.close()
    return ok

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        results = []
        for vw, vh, tag in [(1280, 800, 'desktop'), (390, 780, 'hp')]:
            results.append(await run(b, vw, vh, f'{tag}-main', False))
            results.append(await run(b, vw, vh, f'{tag}-batas', True))
        await b.close()
    sys.exit(0 if all(results) else 1)

asyncio.run(main())
