# Rencana Kerja — Operasi Bom Air

> Disusun 24 Oktober 2026. Dasarnya kode Versi 2 di artifact claude.ai
> (https://claude.ai/artifact/6MzkjEXEYFmvWvKHW5SG6M).
>
> **Status:** game sudah dipindah ke **Next.js** (Versi 3) dan sejak 14 Des tayang di **Cloudflare**
> (https://operasi-bom-air.honesthumam.workers.dev) dari repo sendiri `humamisme21/operasi-bom-air`.
> Fitur A–E masih **usulan**, dan satu fitur baru dimulai setelah Humam bilang **"gas"**.

---

## Daftar isi

1. [Persiapan (sekali saja)](#1-persiapan-sekali-saja)
2. [Alur kerja untuk setiap fitur](#2-alur-kerja-untuk-setiap-fitur)
3. [Rencana per fitur](#3-rencana-per-fitur)
4. [Cara menguji](#4-cara-menguji)
5. [Checklist sebelum buka PR](#5-checklist-sebelum-buka-pr)
6. [Deploy ke Cloudflare](#6-deploy-ke-cloudflare)

---

## 1. Persiapan (sekali saja)

| Langkah | Apa yang dilakukan | Status |
|---|---|---|
| 1.1 | Repo: awalnya folder `operasi-bom-air/` di `humamisme21/humam-belajar`, sejak 14 Des repo sendiri `humamisme21/operasi-bom-air`. | ✅ |
| 1.2 | Repo tersambung ke sesi Claude, jadi Claude bisa membuat branch dan membuka PR. | ✅ 24 Okt |
| 1.3 | `index.html` (905 baris) dan `tests/smoke.py` sudah ada di repo. `tests/out/` sudah masuk `.gitignore`. | ✅ Sudah ada (lalu diganti di 1.6) |
| 1.4 | Uji pembanding pada `main` **sebelum mengubah apa pun**. | ✅ 24 Okt, hasilnya di bawah |
| 1.5 | Perbaiki tes yang kadang gagal (*flaky*) di `hp-batas`, sekalian tambah 3 cek dasar. | ✅ 24 Okt, 12/12 dalam 3 putaran |
| 1.6 | **Pindah ke Next.js**. Logika game dipindah apa adanya ke `lib/game.js`, tampilan ke `components/Game.jsx`, dan tes ke `tests/smoke.mjs` (Node). | ✅ 24 Okt, 12/12 dalam 3 putaran |
| 1.7 | ~~Vercel~~ (proyeknya dihapus 25 Okt). | ❌ Dibatalkan |
| 1.8 | **Pisah repo + pindah ke Cloudflare:** `output: 'export'`, `wrangler.toml`, tes menyajikan `out/`, Next 16.5.1 (tambalan keamanan). | ✅ 14 Des, 18/18 dalam 3 putaran |
| 1.9 | Sambungkan repo ke Cloudflare (lihat [bagian 6](#6-deploy-ke-cloudflare)). | ⏳ Humam |

**Hasil uji pembanding (24 Okt, `main` @ `8f43200`):**

- Cek sintaks: ✅ aman.
- Smoke test putaran 1: **7/8** (`hp-batas` gagal). Putaran 2: **8/8**. Tidak ada error JavaScript dan tidak ada scroll samping.

**Kenapa `hp-batas` sempat gagal?** Gamenya **tidak rusak**. Asap sudah 34 kali menyeberang batas dan tercatat di `hazeCount`, tapi pas tes mengecek, gelembung `#neighbor` kebetulan sedang tersembunyi. Gelembung itu hilang sendiri setelah 3,4 detik dan baru boleh muncul lagi setelah 6 detik, jadi tes yang cuma mengecek kelas `show` di satu momen bisa kena sial.

**Perbaikan tes (1.5, sudah dikerjakan):** tes sekarang dianggap lulus kalau gelembung **pernah** muncul setidaknya sekali. Kelas `show` dipantau sejak awal pakai `MutationObserver` di halaman uji, dan file game tidak diubah. Sekalian ditambahkan cek untuk tombol "Mulai misi", bom air yang mengurangi tangki, dan isi ulang tangki (lihat [bagian 4.2](#42-tes-otomatis-smoke-test)).

**Catatan lingkungan:** di container Claude Code, Playwright dikunci ke versi 1.63.0 di `package.json` supaya cocok dengan Chromium bawaan. Jangan jalankan `playwright install` di sana. Kalau versinya suatu saat tidak cocok, set `PW_CHROMIUM=/opt/pw-browsers/chromium`. Di laptop Humam, cukup jalankan `npx playwright install chromium` sekali.

---

## 2. Alur kerja untuk setiap fitur

Alur ini dipakai untuk **setiap** fitur, supaya kerjanya rapi dan Humam selalu pegang kendali.

```
 Usulan ─▶ "gas" ─▶ Branch ─▶ Ngoding ─▶ Uji ─▶ PR ─▶ Humam Merge ─▶ Publish
```

1. **Usulan.** Claude menjelaskan rancangan singkat: apa yang berubah, tampilannya seperti apa, dan angka-angka barunya.
2. **Tunggu "gas".** Kalau Humam minta diubah, rancangannya direvisi dulu.
3. **Buat branch** dari `main`. Namanya `fitur/<nama-pendek>`, misalnya `fitur/papan-skor`.
4. **Ngoding** dalam langkah-langkah kecil, satu commit untuk satu langkah yang masuk akal.
5. **Uji** dengan cek sintaks, smoke test, dan checklist manual (bagian 4).
6. **Buka PR** berisi ringkasan perubahan, screenshot desktop dan HP, serta hasil tes.
7. **Humam klik Merge.** Claude tidak pernah merge sendiri.
8. **Deploy otomatis.** Setelah di-merge ke `main`, Cloudflare membangun ulang dan meng-update versi tayang (bagian 6).

---

## 3. Rencana per fitur

Urutan yang disarankan: dari yang **paling kecil dan paling aman** ke yang paling besar. Setiap fitur berdiri sendiri, jadi urutannya boleh diubah.

| # | Fitur | Ukuran | Kenapa urutan ini |
|---|---|---|---|
| A | Papan skor terbaik ✅ | Kecil | Nggak menyentuh simulasi. Cocok buat pemanasan. |
| B | Tingkat kesulitan / peta tetap | Sedang | Jadi dasar papan skor per level. |
| C | Suara | Sedang | Cuma menambah, nggak mengubah aturan main. |
| D | Sekat bakar manual | Sedang–besar | Mengubah aturan main, jadi perlu diuji keseimbangannya. |
| E | Mode belajar | Sedang | Isinya perlu dicek Humam, jadi tulisannya bisa disiapkan sambil jalan. |

---

### A. Papan skor terbaik (`localStorage`) — ✅ selesai 24 Okt

> Keputusan Humam: 5 skor, pakai baris "Rekor terbaikmu" di kartu briefing, tanpa tombol hapus. Di HP, kolom tanggal disembunyikan supaya satu skor muat satu baris.

**Tujuan:** setelah misi selesai, pemain melihat 5 skor terbaiknya di perangkat itu.

**Langkah pengerjaan:**
1. Buat fungsi `loadBest()` dan `saveBest(entry)`. Semua akses `localStorage` dibungkus `try/catch`. Kalau gagal (misalnya mode privat), game tetap jalan dan papan skor disembunyikan saja.
2. Kunci penyimpanan: `bomair.best.v1`. Isinya array `{ pct, ha, bintang, waktu, tanggal }`.
3. Panggil `saveBest()` di `endGame()`.
4. Tambahkan daftar "Rekor kamu" ke `#endCard`. Skor baru disorot dengan label **"Rekor baru!"**.
5. Urutkan dari `pct` terbesar. Kalau sama, yang lebih cepat menang. Simpan maksimal 5 entri.

**Cara menguji:**
- Selesaikan 2–3 misi, lalu pastikan daftarnya urut dan skor terbaru tersorot.
- Muat ulang halaman, lalu pastikan rekornya masih ada.
- Buka di jendela privat atau blokir storage, lalu pastikan **tidak ada error** dan layar akhir tetap tampil.
- Tes otomatis: isi `localStorage` dengan data palsu, akhiri game lewat salinan uji, lalu cek isi daftar.

---

### B. Tingkat kesulitan dan peta tetap

**Tujuan:** pilihan **Mudah / Normal / Sulit** di kartu briefing. Ada juga opsi "Peta harian" yang petanya sama untuk semua orang di hari yang sama.

**Langkah pengerjaan:**
1. Satukan angka yang memengaruhi kesulitan dalam satu objek `LEVELS`:

   | Konstanta | Mudah | Normal (sekarang) | Sulit |
   |---|---|---|---|
   | `BASE` × | 0,8 | 1 | 1,2 |
   | `MAXC` | 4 | 3 | 3 |
   | `RECHARGE` | 2,2 | 2,6 | 3,0 |
   | Titik api per gelombang | 2 / 1 | 3 / 2 | 4 / 3 |

   Angka di atas masih titik awal dan akan disetel lewat uji coba.
2. Tambahkan tombol pilihan level di `#startCard`, lalu simpan pilihannya di `localStorage` (khusus kenyamanan, tetap pakai `try/catch`).
3. **Peta tetap:** buat RNG berbasis seed (misalnya `mulberry32`). Pakai RNG ini **hanya** di `newGame()` dan `makeNoise()` untuk membuat medan. Simulasi api di `tick()` tetap acak supaya tiap permainan terasa hidup.
   - Seed "Peta harian" = tanggal hari ini, misalnya `20261024`.
   - Catatan: ukuran grid ikut ukuran layar, jadi peta di HP dan desktop tetap berbeda. Kalau Humam mau peta yang benar-benar sama, grid perlu dikunci ke ukuran tetap. **Keputusan ini ada di Humam.**
4. Papan skor (fitur A) dipisah per level.

**Cara menguji:**
- Seed yang sama di ukuran layar yang sama harus menghasilkan medan yang sama. Tes otomatis membandingkan isi array `type` dari dua kali muat.
- Main tiap level sekali, lalu catat persentase selamat. Targetnya kira-kira Mudah ≥80%, Normal 60–85%, Sulit ≤70% untuk pemain biasa.
- Smoke test dijalankan untuk ketiga level.

---

### C. Suara

**Tujuan:** ada bunyi baling-baling saat pesawat lewat, cipratan saat bom air jatuh, dan gemeretak api yang makin keras kalau api makin banyak.

**Langkah pengerjaan:**
1. Pakai **Web Audio API** bawaan browser untuk membuat bunyi secara sintetis. Tidak ada file audio dan tidak ada dependency tambahan.
2. Buat `AudioContext` **hanya setelah klik pertama** (di `start()` atau `pointerdown`), karena browser memang melarang suara otomatis.
3. Bunyi yang dibuat:
   - **Baling-baling:** osilator nada rendah dengan modulasi cepat, volumenya naik-turun mengikuti `planes`.
   - **Cipratan:** semburan noise yang dilewatkan filter, diputar di `drop()`.
   - **Api:** noise berderak yang volumenya mengikuti `burning.length`.
   - **Notifikasi tetangga:** bunyi "ting" pendek di `hazeCrossed()`.
4. Tambahkan tombol **🔊/🔇** di `.ctrl`. Pilihannya diingat di `localStorage`.
5. Kalau `prefers-reduced-motion` aktif, suara tetap boleh, tapi tidak ada efek getar.
6. Saat game dijeda atau tab disembunyikan (`visibilitychange`), suara dimatikan.

**Cara menguji:**
- Pastikan tidak ada suara sebelum pemain klik.
- Tombol bisu benar-benar membuat senyap, dan pilihannya bertahan setelah halaman dimuat ulang.
- Saat dijeda, suara ikut berhenti.
- Tes otomatis: pastikan tidak ada error konsol. Suaranya sendiri tidak bisa didengar oleh tes, jadi bagian ini dicek manual oleh Humam pakai headphone.

---

### D. Sekat bakar manual

**Tujuan:** pemain bisa membuat parit (sekat bakar) yang tidak bisa dilewati api, tapi jumlahnya terbatas.

**Langkah pengerjaan:**
1. Tambahkan jenis petak baru: `BREAK = 5` dengan warna tanah cokelat bergaris. Petak ini bukan vegetasi, jadi `isVeg()` menganggapnya bukan bahan bakar.
2. Cara membuatnya:
   - **Desktop:** klik kanan. `contextmenu` di-`preventDefault()` supaya menu browser tidak muncul.
   - **HP:** tahan ±450 ms. Pasang timer di `pointerdown`, lalu batalkan kalau jari bergeser atau dilepas lebih cepat. Kalau batal, perlakukan sebagai bom air biasa.
3. Satu aksi membuat sekat sepanjang 3 petak, tegak lurus terhadap arah angin. Arahnya bisa ditentukan saat usulan.
4. **Biaya:** maksimal 6 sekat per misi, ditampilkan di HUD sebagai ikon sekop.
5. **Skor:** petak sekat dihitung **hilang** (tidak lagi dihitung selamat) supaya sekat tidak dipakai sembarangan.
6. Bara terbang tetap bisa melompati sekat. Itu sesuai kenyataan dan membuat permainan tetap menantang.
7. Perbarui kartu briefing dan legenda di footer.

**Cara menguji:**
- Unit test lewat salinan uji: taruh api di kiri sekat dengan angin bertiup ke kanan, lalu pastikan api tidak merambat langsung melewati sekat selama 20 detik simulasi. Bara terbang dimatikan untuk tes ini.
- Tahan lama di HP (Playwright memakai emulasi sentuh) membuat sekat, sedangkan ketukan singkat tetap menjatuhkan bom air.
- Setelah 6 sekat, pemain tidak bisa membuat lagi dan muncul pesan "Sekop habis!".
- Skor hektar selamat berkurang sesuai jumlah petak sekat.

---

### E. Mode belajar untuk murid Yayasan

**Tujuan:** di sela gelombang api, muncul kartu fakta singkat tentang karhutla dan gambut.

**Langkah pengerjaan:**
1. Siapkan daftar ±10 fakta pendek (maksimal 2 kalimat) dalam array `FAKTA`.
   **Isinya harus dicek Humam atau guru** sebelum di-merge. Angka dan klaimnya perlu sumber yang jelas.
2. Tambahkan pilihan "Mode belajar" di `#startCard`. Bawaannya mati.
3. Saat gelombang baru akan datang, game dijeda sebentar dan kartu fakta muncul di `#overlay` dengan tombol **"Lanjut misi"**.
4. Di layar akhir, tampilkan satu fakta penutup beserta pertanyaan refleksi sederhana.
5. Teksnya pakai bahasa yang mudah dipahami anak SD–SMP.

**Cara menguji:**
- Dengan mode belajar aktif, kartu muncul tepat 3 kali (sebelum gelombang 2, 3, dan 4), dan game benar-benar berhenti selama kartu tampil.
- Dengan mode belajar mati, alur permainan sama persis dengan sekarang.
- Kartu terbaca jelas di HP 390 px tanpa scroll ke samping.
- Humam membaca semua fakta dan memberi tanda ✅.

---

## 4. Cara menguji

Semua perintah dijalankan dari akar repo `operasi-bom-air/`.

### 4.0 Persiapan di laptop (sekali saja)

1. Pasang **Node.js 22** (LTS) dari https://nodejs.org. Cek dengan `node -v`.
2. Ambil kode terbaru:
   ```bash
   git clone https://github.com/humamisme21/operasi-bom-air.git   # kalau belum pernah
   cd operasi-bom-air && git pull                                   # kalau sudah ada
   ```
3. Pasang library dan browser untuk tes:
   ```bash
   npm install
   npx playwright install chromium
   ```

### 4.1 Main sendiri (mode pengembangan)

```bash
npm run dev
```

Buka http://localhost:3000. Setiap kali kode diubah lalu disimpan, halaman refresh sendiri. Matikan dengan `Ctrl + C`.

> Ada ikon bulat "N" kecil di pojok kiri bawah? Itu penanda mode pengembangan Next.js, dan tidak muncul di versi tayang.

**Coba di HP lewat Wi-Fi yang sama:** jalankan `npm run dev -- -H 0.0.0.0`, lalu buka `http://<IP-laptop>:3000` di HP.

### 4.2 Build (sama seperti yang dilakukan Cloudflare)

```bash
npm run build
```

Kalau berakhir dengan daftar route (`○ /`) tanpa tulisan `Error`, berarti **aman**, dan folder `out/` berisi file siap tayang. Kalau di sini gagal, di Cloudflare pasti juga gagal.

Mau lihat persis seperti di Cloudflare? Jalankan `npm run preview`, lalu buka alamat yang muncul (biasanya http://localhost:8787).

### 4.3 Tes otomatis (smoke test)

```bash
npm test             # 1 putaran (butuh npm run build dulu)
npm run test:ketat   # 3 putaran, wajib sebelum buka PR
```

Tes menyajikan folder `out/` hasil build di http://localhost:3123, lalu membuka game di **desktop (1280×800)** dan **HP (390×780)**. Di tiap ukuran ada 3 skenario: main biasa (`-main`), uji asap tetangga (`-batas`, membuka `/?uji=batas`), dan papan skor (`-skor`). Totalnya 6 skenario per putaran.

| # | Yang dicek | Nama di keluaran | Lulus kalau |
|---|---|---|---|
| 1 | Game jalan sekali saja | `tetes_tangki` | Ada tepat 3 ikon tetes tangki. Kalau 6, berarti game jalan dobel. |
| 2 | Mulai misi | `mulai` | Klik "Mulai misi" menyembunyikan `#overlay`. |
| 3 | Tangki penuh di awal | `tangki_penuh` | Teks tangki `3/3`. *(hanya `-main`)* |
| 4 | Bom air | `bom_air` | Klik peta mengubah teks tangki menjadi `2/3` dalam 1 detik. *(hanya `-main`)* |
| 5 | Tangki terisi ulang | `isi_ulang` | Tangki kembali `3/3` dalam 4 detik pada kecepatan 1×. *(hanya `-main`)* |
| 6 | Tidak ada error | `tanpa_error` | Tidak ada `pageerror` selama main (lalu 4 bom air lagi di kecepatan 2×). |
| 7 | Tanpa scroll samping | `tanpa_scroll_samping` | `scrollWidth <= innerWidth`. |
| 8 | Asap tetangga | `asap_tetangga` | Gelembung `#neighbor` **pernah** muncul minimal sekali, dipantau pakai `MutationObserver`. *(hanya `-batas`)* |
| 10 | Belum ada rekor | `belum_ada_rekor` | Penyimpanan kosong, jadi baris "Rekor terbaikmu" tersembunyi. *(hanya `-skor`, berlaku juga untuk baris di bawah)* |
| 11 | Misi pertama | `skor_pertama` | Papan muncul dengan 1 baris yang disorot, dan "Rekor baru!" tampil. |
| 12 | Misi kedua | `skor_kedua` | Papan berisi 2 baris yang urut. |
| 13 | Tersimpan | `rekor_tersimpan` | Setelah refresh, baris "Rekor terbaikmu: NN%" muncul di kartu briefing. |
| 14 | Urutan | `urutan` | Dengan 5 rekor isian (80–100%), skor baru masuk di posisi yang benar dan yang terbawah tergeser keluar. |
| 15 | Maksimal 5 | `maksimal_5` | Papan penuh rekor 100% yang lebih cepat, jadi skor baru tidak masuk dan "Rekor baru!" tidak tampil. |
| 16 | Data rusak | `data_rusak_aman` | Isi penyimpanan rusak, papan mulai dari kosong tanpa error. |
| 17 | Mode privat | `tanpa_penyimpanan` | `localStorage` diblokir, layar akhir tetap muncul dan papan disembunyikan. |
| 9 | Screenshot | — | `tests/out/<ukuran>-<skenario>.png` tersimpan. |

Contoh keluaran yang bagus:

```
OK    desktop-main   {...}
OK    desktop-batas  {...}
OK    desktop-skor
OK    hp-main        {...}
OK    hp-batas       {...}
OK    hp-skor

Hasil: 6/6 lulus
```

Kalau ada yang gagal, keluarannya menyebut nama ceknya, misalnya `GAGAL hp-main ... gagal: bom_air`. Lihat juga screenshot-nya di `tests/out/`.

**Menguji versi yang sudah tayang:**

```bash
BASE_URL=https://operasi-bom-air.honesthumam.workers.dev npm test
```

Di Windows PowerShell: `$env:BASE_URL="https://..."; npm test`

Setiap fitur baru **menambah baris tes sendiri** (lihat bagian "Cara menguji" di tiap fitur).

### 4.4 Checklist manual (Humam, ±5 menit)

- [ ] Main satu misi penuh di laptop sampai layar akhir.
- [ ] Main di HP sungguhan (alamat workers.dev atau lewat Wi-Fi), cukup sampai gelombang 2.
- [ ] Tombol Jeda, Kecepatan 2×, Peta baru, Spasi, dan N berfungsi.
- [ ] Aktifkan "kurangi gerakan" di pengaturan HP atau laptop, lalu pastikan api tidak berkedip berlebihan.
- [ ] Semua teks baru berbahasa Indonesia dan tidak ada yang terpotong.

---

## 5. Checklist sebelum buka PR

- [ ] Logika game tetap di `lib/game.js`, tanpa library baru yang belum di-"gas".
- [ ] Listener atau timer baru ikut dibersihkan (pakai `on`, atau masuk ke fungsi pembersih).
- [ ] Akses `window`, `document`, atau `localStorage` hanya di dalam `startGame()` atau `useEffect`.
- [ ] Tidak ada `alert()` atau `confirm()`.
- [ ] Input pakai `pointerdown`.
- [ ] Semua akses `localStorage` dibungkus `try/catch`.
- [ ] `prefers-reduced-motion` dihormati.
- [ ] `npm run build` ✅, `npm run test:ketat` ✅, screenshot terlampir di PR.
- [ ] Tabel aturan main di `CLAUDE.md` diperbarui kalau ada angka yang berubah.

---

## 6. Deploy ke Cloudflare

Game ini cuma file statis (HTML, CSS, JS di folder `out/`), jadi Cloudflare menyajikannya sebagai Worker tanpa kode server.
Worker-nya bernama `operasi-bom-air`, **terpisah** dari Worker Kebun Amal walau satu akun.

**Pemasangan pertama (sekali saja, oleh Humam):**

1. Buka https://dash.cloudflare.com, lalu **Workers & Pages → Create → Import a repository**.
2. Pilih akun GitHub `humamisme21`, lalu repo **`operasi-bom-air`**. Kalau tidak muncul, klik pengaturan GitHub app Cloudflare dan tambahkan repo ini ke daftar *Only select repositories*.
3. Isi pengaturan:
   - **Project name:** `operasi-bom-air` (harus sama dengan `name` di `wrangler.toml`)
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Path / Root directory:** `/` (biarkan kosong/bawaan)
4. Klik **Create and deploy**. Tunggu ±2 menit sampai statusnya hijau.
5. Buka https://operasi-bom-air.honesthumam.workers.dev dan main satu ronde.

**Setelah tersambung, semuanya otomatis:**

- Setiap push/merge ke `main` membuat Cloudflare build dan deploy ulang. Lihat statusnya di tab **Deployments** Worker tersebut.
- Kalau versi baru rusak: di **Deployments**, pilih versi sebelumnya lalu **Rollback**.

**Deploy manual dari laptop (cadangan):** `npm run build && npx wrangler login && npm run deploy`.

**Artifact claude.ai lama (Versi 2)** dibekukan. Artifact tidak bisa menjalankan Next.js, jadi versi itu tidak diperbarui lagi.

---

### Keputusan yang menunggu Humam

1. **Fitur berikutnya** yang di-"gas": B (tingkat kesulitan), C (suara), D (sekat bakar), E (mode belajar), atau merapikan tampilan HP (peta terasa sempit karena panel atas makan hampir setengah layar).
2. Untuk fitur B, peta tetap cukup sama per ukuran layar, atau grid dikunci supaya sama di semua perangkat?
