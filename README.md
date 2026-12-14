# Operasi Bom Air 🔥✈️💧

Simulasi kebakaran hutan bergaya kartun. Klik peta untuk menjatuhkan bom air dan selamatkan hektar hutan sebanyak mungkin, sebelum asapnya "nyasar" ke negara tetangga.

**Main sekarang:** https://operasi-bom-air.honesthumam.workers.dev

## Jalankan di laptop

Butuh Node.js 22.

```bash
npm install
npm run dev          # http://localhost:3000
```

## Build & tes

```bash
npm run build                      # hasil statis di folder out/
npx playwright install chromium    # sekali saja
npm run test:ketat                 # tes otomatis 3 putaran (desktop + HP)
```

## Deploy

Tayang di Cloudflare Workers (static assets, lihat `wrangler.toml`). Setiap push ke `main` otomatis di-build dan di-deploy oleh Workers Builds. Panduan lengkap ada di [`plan.md`](plan.md#6-deploy-ke-cloudflare), dan konteks untuk agen AI ada di [`CLAUDE.md`](CLAUDE.md).

Dibuat dengan Next.js (App Router, `output: 'export'`) + JavaScript biasa.
