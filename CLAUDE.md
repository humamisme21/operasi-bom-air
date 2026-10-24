# Operasi Bom Air — Brief untuk Claude Code

> Baca seluruh file ini sebelum mengubah kode. Ini serah terima dari chat Claude tanggal 21–24 Oktober 2026. Proyek **sudah jadi dan bisa dimainkan**. Tugasmu melanjutkan, bukan membangun ulang.

## 1. Pemilik & cara kerja

- **Pemilik:** Humam (GitHub `humamisme21`). Sedang belajar coding.
- **Gaya bicara:** bahasa Indonesia santai, seperti sahabat lama. Panggil "Humam" atau "Mam". Boleh sesekali jenaka atau pakai bahasa Minang/Jambi.
- **Cara menjelaskan:** langkah demi langkah, seperti ke orang awam. Tunjukkan hasilnya dulu, penjelasan belakangan.
- **Ide baru:** jangan langsung dibangun. Usulkan dulu, lalu tunggu Humam bilang "gas".
- **Git:** kerjakan di branch fitur, buka PR, dan biarkan Humam sendiri yang klik Merge.

## 2. Apa ini

Simulasi kebakaran hutan interaktif bergaya kartun, **satu file HTML** (`index.html`, ±900 baris). Tanpa build step dan tanpa dependency. Cukup buka filenya di browser.

- Api menjalar **setiap 1 detik simulasi** dan lebih cepat ke arah angin.
- Pemain **klik peta**. Pesawat datang dan menjatuhkan bom air di titik itu.
- Skor utama: **hektar selamat** (1 petak = 4 ha).
- Ada **garis batas negara** di tepi kanan. Setiap asap yang melewatinya memunculkan notifikasi: *"Kabar dari tetangga: lho, kok asapnya ke sini lagi?"* 😅
- **Versi tayang:** artifact claude.ai https://claude.ai/artifact/6MzkjEXEYFmvWvKHW5SG6M (Versi 2). File `index.html` di folder ini sama persis dengan Versi 2.

## 3. Aturan main (angka ada di konstanta paling atas `<script>`)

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
- **Batas negara:** `borderX = cols − max(3, round(cols × .07))`. Asap dihitung saat posisi x-nya melewati `borderX` (flag `s.crossed`). Gelembung notifikasi dibatasi minimal 6 detik sekali, tetapi hitungan `hazeCount` tetap jalan. Totalnya tampil sebagai "Kiriman asap" di layar akhir.

## 4. Peta kode `index.html`

- **CSS:** token warna dan font di `:root`. Satu tampilan malam yang **sengaja tunggal**, tanpa versi terang. Font Baloo 2 + Lilita One dari Google Fonts.
- **HTML:**
  - `header.hud`: skor, statistik, kompas angin (`#windArrow`), tangki (`#drops`), tombol.
  - `main.stage`: berisi `<canvas id="map">`, `#toast`, `#neighbor` (gelembung tetangga), dan `#overlay` (kartu briefing dan kartu hasil).
- **JS:** satu IIFE, `'use strict'`. Urutannya:
  1. **Konstanta & state:** grid berupa typed array `type`, `fire` (0 = aman, 1 = terbakar, 2 = membara), `age`, `wet`, `scorch`, `from`, `seed`, `pine`.
  2. **`newGame()`:** ukuran grid mengikuti ukuran layar (11–22 px per petak), medan dibuat dari value noise + fbm, dan sungai berkelok dibuat secara acak.
  3. **`tick()`:** satu detik simulasi (merambat, bara terbang, padam jadi hangus, gambut membara, angin, gelombang, cek selesai).
  4. **`drop(tx, ty)`:** efek bom air.
  5. **`drawTerrain()`:** menggambar medan, pohon, area basah, dan garis batas ke kanvas offscreen `bg`. Hanya digambar ulang kalau `dirty`.
  6. **`render()`:** setiap frame menggambar cahaya api, nyala api, asap, bara, garis angin, cipratan, pesawat, dan teks melayang.
  7. **HUD, state game** (`ready`, `run`, `pause`, `over`), **input**, dan **`frame()`** (loop `requestAnimationFrame`; `speed` 1× atau 2×).
- **Kontrol:** klik/tap peta untuk bom air, Spasi untuk jeda, N untuk peta baru, ditambah tombol Jeda, Kecepatan, dan Peta baru.

## 5. Batasan yang harus dijaga

- **Tetap satu file.** CSS dan JS inline, tanpa build, tanpa framework.
- **Aturan artifact claude.ai** (kalau mau dipublish ulang ke sana):
  - Script eksternal hanya dari cdnjs, jsdelivr, atau unpkg, dengan versi dikunci.
  - Font hanya dari Google Fonts.
  - Tanpa `alert()` atau `confirm()`.
  - Tanpa tag `<html>`, `<head>`, atau `<body>`, karena dibungkus otomatis.
- **Harus jalan di HP** (±390 px). Halaman tidak boleh bisa digeser ke samping. Input pakai `pointerdown`.
- **Hormati `prefers-reduced-motion`.**
- **Teks UI dalam bahasa Indonesia.**

## 6. Cara mengecek

```bash
sed -n '/<script>/,/<\/script>/p' index.html | sed '1d;$d' > /tmp/game.js && node --check /tmp/game.js   # cek sintaks
pip install playwright --break-system-packages   # sekali saja
python3 tests/smoke.py                            # main otomatis di ukuran desktop & HP
```

`tests/smoke.py` memainkan game di ukuran desktop dan HP, lalu menyimpan screenshot ke `tests/out/`. Yang dicek: tombol mulai, tangki berkurang lalu terisi ulang, tidak ada error, dan tidak ada scroll horizontal. Untuk menguji asap tetangga, skrip membuat salinan uji yang menaruh api tepat di sebelah kiri batas dengan angin ke Timur, lalu memastikan gelembung `#neighbor` pernah muncul (dipantau pakai `MutationObserver`). Kalau gagal, keluarannya menyebut nama cek yang gagal. Hasil terakhir (24 Okt): 12/12 lulus dalam tiga putaran. Kalau Google Fonts tidak bisa diakses, tes tetap jalan dengan font cadangan.

Di container Claude Code, versi Playwright dari `pip` bisa tidak cocok dengan Chromium bawaan (*"Executable doesn't exist"*). Jangan jalankan `playwright install`. Luncurkan dengan `executable_path='/opt/pw-browsers/chromium'`.

## 7. Ide lanjutan (BELUM disetujui, tunggu "gas" dari Humam)

- **Suara:** baling-baling, cipratan, dan api. Mulai hanya setelah pemain klik.
- **Tingkat kesulitan** atau level dengan peta tetap.
- **Papan skor terbaik** di `localStorage`.
- **Sekat bakar manual:** klik kanan atau tahan lama untuk membuat parit.
- **Mode belajar untuk murid** Yayasan: fakta singkat soal karhutla dan gambut di sela gelombang.
