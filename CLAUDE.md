# Operasi Bom Air — Brief untuk Claude Code

> Baca seluruh file ini sebelum mengubah kode. Ini serah terima dari chat Claude tanggal 21–24 Oktober 2026. Proyek **sudah jadi dan bisa dimainkan**. Sejak 24 Okt sudah dipindah ke Next.js. Tugasmu melanjutkan, bukan membangun ulang.

## 1. Pemilik & cara kerja

- **Pemilik:** Humam (GitHub `humamisme21`). Sedang belajar coding.
- **Gaya bicara:** bahasa Indonesia santai, seperti sahabat lama. Panggil "Humam" atau "Mam". Boleh sesekali jenaka atau pakai bahasa Minang/Jambi.
- **Cara menjelaskan:** langkah demi langkah, seperti ke orang awam. Tunjukkan hasilnya dulu, penjelasan belakangan.
- **Ide baru:** jangan langsung dibangun. Usulkan dulu, lalu tunggu Humam bilang "gas".
- **Git:** kerjakan di branch fitur, buka PR, dan biarkan Humam sendiri yang klik Merge.

## 2. Apa ini

Simulasi kebakaran hutan interaktif bergaya kartun. Sejak Versi 3 (24 Okt 2026), game ini jadi **aplikasi Next.js** supaya bisa di-deploy ke **Vercel**. Logika game tetap sama persis dengan versi satu file sebelumnya.

- Api menjalar **setiap 1 detik simulasi** dan lebih cepat ke arah angin.
- Pemain **klik peta**. Pesawat datang dan menjatuhkan bom air di titik itu.
- Skor utama: **hektar selamat** (1 petak = 4 ha).
- Ada **garis batas negara** di tepi kanan. Setiap asap yang melewatinya memunculkan notifikasi: *"Kabar dari tetangga: lho, kok asapnya ke sini lagi?"* 😅
- **Versi tayang lama:** artifact claude.ai https://claude.ai/artifact/6MzkjEXEYFmvWvKHW5SG6M (Versi 2, satu file). Versi ini **dibekukan**. Kodenya bisa diambil dari commit `8f43200` (`operasi-bom-air/index.html`).
- **Versi tayang baru:** Vercel, https://humam-belajar-operasi-bom-air-aam-c470.vercel.app
  - Proyek Vercel: `humam-belajar-operasi-bom-air` (tim `aam-c470`), Root Directory = `operasi-bom-air`.
  - `vercel.json` mengunci `framework: nextjs`. Proyek ini dibuat saat foldernya masih HTML biasa, jadi tanpa file itu Vercel mencari folder `public` dan deploy gagal.
  - ⚠️ **Proyek Vercel `humam-belajar` (tanpa akhiran) adalah tempat tayang Kebun Amal** (`humam-belajar.vercel.app`, membaca seluruh repo). **Jangan pernah menyarankan menghapusnya.** Wajar kalau setiap PR menampilkan 2 status Vercel.
  - Deployment Protection aktif, jadi link preview PR hanya bisa dibuka setelah login Vercel. Container Claude Code juga tidak bisa mengakses `*.vercel.app`, sehingga tes `BASE_URL` dijalankan oleh Humam.

## 3. Aturan main (angka ada di konstanta paling atas `lib/game.js`)

| Hal | Nilai | Konstanta |
|---|---|---|
| Luas per petak | 4 ha | `HA` |
| Jenis petak | Air, Rumput, Hutan, Gambut, Hangus | `WATER..BURNT` = 0..4 |
| Peluang merambat per detik | rumput .34 · hutan .20 · gambut .14 | `BASE` |
| Lama terbakar | rumput 2 dtk · hutan 4 · gambut 6 | `BURN` |
| Radius bom air | 2,7 petak | `R_DROP` |
| Petak basah tahan api | 10 dtk | `WET_T` |
| Gambut membara setelah disiram | 4 dtk, lalu 45% menyala lagi | `SMOLDER_T` |
| Tangki | 3 siraman, isi ulang 2,6 dtk per siraman | `MAXC`, `RECHARGE` |
| Gelombang api | detik 0, 30, 60, 90 (3 titik, lalu 2 per gelombang) | `WAVES`, `spawnWave()` |

**Detail lain:**
- **Angin:** faktor merambat = `max(.06, 1 + 1.6 × kekuatan × cos(sudut))`. Merambat diagonal dikali .75. Arah angin berubah tiap 12–21 detik dengan transisi halus (`wind.tdir`, `wind.tstr`).
- **Bara terbang:** petak yang sudah terbakar ≥2 detik, saat angin > .55, bisa menyalakan petak 2–3 langkah searah angin. Inilah cara api melompati sungai kecil.
- **Gelombang dipercepat:** kalau semua api padam sebelum jadwal, gelombang berikutnya datang 3 detik kemudian. Game selesai setelah gelombang ke-4 padam.
- **Bintang di layar akhir:** ≥90% selamat = 3 · ≥75% = 2 · ≥50% = 1.
- **Papan skor** (Versi 3.1): 5 skor terbaik per perangkat di `localStorage` dengan kunci `bomair.best.v1`. Setiap entri berisi `{ pct, ha, stars, time, date }`.
  - Urutan: `pct` terbesar dulu. Kalau sama, `time` (detik simulasi) yang lebih kecil menang.
  - Di layar akhir tampil `#board`. Skor terbaru disorot (`li.now`), dan kalau jadi juara 1 muncul `#newRecord`.
  - Di kartu briefing tampil `#bestLine`.
  - Kalau penyimpanan diblokir, papan disembunyikan. Kalau datanya rusak, mulai lagi dari kosong.
- **Batas negara:** `borderX = cols − max(3, round(cols × .07))`. Asap dihitung saat posisi x-nya melewati `borderX` (flag `s.crossed`). Gelembung notifikasi dibatasi minimal 6 detik sekali, tetapi hitungan `hazeCount` tetap jalan. Totalnya tampil sebagai "Kiriman asap" di layar akhir.

## 4. Peta kode

```
operasi-bom-air/
├── app/
│   ├── layout.jsx      # <html lang="id">, judul, viewport, font Google
│   ├── page.jsx        # halaman utama, cuma menampilkan <Game />
│   └── globals.css     # semua CSS (token warna & font di :root)
├── components/
│   └── Game.jsx        # 'use client': HUD, kanvas, kartu briefing/hasil; memanggil startGame()
├── lib/
│   └── game.js         # SELURUH logika game: startGame() -> fungsi pembersih
├── tests/smoke.mjs     # tes otomatis (Playwright)
├── plan.md             # rencana kerja & pengujian
└── package.json        # skrip: dev, build, start, test, test:ketat
```

- **CSS (`app/globals.css`):** token warna dan font di `:root`. Satu tampilan malam yang **sengaja tunggal**, tanpa versi terang. Font Baloo 2 + Lilita One dari Google Fonts (`<link>` di `layout.jsx`).
- **Markup (`components/Game.jsx`):**
  - `header.hud`: skor, statistik, kompas angin (`#windArrow`), tangki (`#drops`), tombol.
  - `main.stage`: berisi `<canvas id="map">`, `#toast`, `#neighbor` (gelembung tetangga), dan `#overlay` (kartu briefing dan kartu hasil).
  - Komponen ini **tidak memakai state React**. Angka dan teks diubah langsung oleh `lib/game.js` lewat `id`, jadi jangan mengganti `id` tanpa mengubah game.js juga.
- **JS (`lib/game.js`):** fungsi `startGame()` dipanggil di `useEffect` dan **mengembalikan fungsi pembersih**. Fungsi pembersih ini membatalkan semua event listener (`AbortController`), `requestAnimationFrame`, `ResizeObserver`, dan timer. Ini penting karena di `npm run dev` React memasang komponen dua kali (StrictMode). Tanpa pembersih, game bakal jalan dobel. Isi fungsi, berurutan:
  1. **Konstanta & state:** grid berupa typed array `type`, `fire` (0 = aman, 1 = terbakar, 2 = membara), `age`, `wet`, `scorch`, `from`, `seed`, `pine`.
  2. **`newGame()`:** ukuran grid mengikuti ukuran layar (11–22 px per petak), medan dibuat dari value noise + fbm, dan sungai berkelok dibuat secara acak.
  3. **`tick()`:** satu detik simulasi (merambat, bara terbang, padam jadi hangus, gambut membara, angin, gelombang, cek selesai).
  4. **`drop(tx, ty)`:** efek bom air.
  5. **`drawTerrain()`:** menggambar medan, pohon, area basah, dan garis batas ke kanvas offscreen `bg`. Hanya digambar ulang kalau `dirty`.
  6. **`render()`:** setiap frame menggambar cahaya api, nyala api, asap, bara, garis angin, cipratan, pesawat, dan teks melayang.
  7. **HUD, state game** (`ready`, `run`, `pause`, `over`), **input**, dan **`frame()`** (loop `requestAnimationFrame`; `speed` 1× atau 2×).
- **Mode uji:** `?uji=batas` di URL membuat angin bertiup ke Timur dan api muncul tepat di kiri batas negara (tes asap tetangga). Dengan `?uji=` apa pun, tersedia `window.__bomAir.selesai()` untuk langsung mengakhiri misi (tes papan skor).
- **Kontrol:** klik/tap peta untuk bom air, Spasi untuk jeda, N untuk peta baru, ditambah tombol Jeda, Kecepatan, dan Peta baru.

## 5. Batasan yang harus dijaga

- **Next.js App Router + JavaScript biasa** (tanpa TypeScript), tanpa library tambahan kecuali benar-benar perlu dan sudah di-"gas" Humam. Versi di `package.json` dikunci (tanpa `^`).
- **Logika game tetap di satu file** `lib/game.js`. Jangan dipecah ke state React. Biarkan kanvas dan loop-nya bekerja seperti sekarang.
- **Setiap listener atau timer baru wajib ikut dibersihkan** (pakai `on` / `ac.signal`, atau tambahkan ke fungsi pembersih).
- **Kode yang menyentuh `window`, `document`, atau `localStorage`** hanya boleh jalan di dalam `startGame()` atau `useEffect`, jangan di level modul, karena halaman di-render dulu di server.
- **Harus jalan di HP** (±390 px). Halaman tidak boleh bisa digeser ke samping. Input pakai `pointerdown`.
- **Tanpa `alert()` atau `confirm()`.**
- **Hormati `prefers-reduced-motion`.**
- **Teks UI dalam bahasa Indonesia.**

## 6. Cara mengecek

Jalankan dari folder `operasi-bom-air/`:

```bash
npm install                 # sekali saja (dan setiap package.json berubah)
npm run dev                 # main di http://localhost:3000, otomatis refresh saat kode diubah
npm run build               # build produksi, sama seperti yang dilakukan Vercel
npm test                    # tes otomatis 1 putaran (menyalakan server dari hasil build)
npm run test:ketat          # tes otomatis 3 putaran
BASE_URL=https://xxx.vercel.app npm test   # menguji versi yang sudah di-deploy
```

`tests/smoke.mjs` memainkan game di ukuran desktop dan HP, lalu menyimpan screenshot ke `tests/out/`. Yang dicek:
- ikon tetes tangki ada 3 (kalau 6, berarti game jalan dobel),
- tombol mulai berfungsi,
- tangki berkurang lalu terisi ulang,
- tidak ada error,
- tidak ada scroll horizontal.

Untuk asap tetangga, tes membuka `/?uji=batas` lalu memastikan gelembung `#neighbor` pernah muncul (dipantau pakai `MutationObserver`). Kalau gagal, keluarannya menyebut nama cek yang gagal.

Hasil terakhir (24 Okt, Versi 3.1 papan skor): 18/18 lulus dalam tiga putaran di build produksi. Ada 6 skenario per putaran, termasuk `-skor` di desktop dan HP. Tes urutan sudah dibuktikan bisa menangkap bug: kalau urutan sengaja dibalik, tesnya gagal.

Di container Claude Code, Playwright di `package.json` dikunci ke 1.63.0 supaya cocok dengan Chromium bawaan di `/opt/pw-browsers`. Jangan jalankan `playwright install` di sana. Kalau suatu saat versinya tidak cocok, set `PW_CHROMIUM=/opt/pw-browsers/chromium`. Di laptop Humam, jalankan sekali `npx playwright install chromium`.

## 7. Ide lanjutan (BELUM disetujui, tunggu "gas" dari Humam)

- **Suara:** baling-baling, cipratan, dan api. Mulai hanya setelah pemain klik.
- **Tingkat kesulitan** atau level dengan peta tetap.
- ~~**Papan skor terbaik** di `localStorage`.~~ ✅ Selesai 24 Okt (Versi 3.1).
- **Sekat bakar manual:** klik kanan atau tahan lama untuk membuat parit.
- **Mode belajar untuk murid** Yayasan: fakta singkat soal karhutla dan gambut di sela gelombang.
