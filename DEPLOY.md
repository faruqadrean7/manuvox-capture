# Panduan Deploy — GitHub → Vercel (satu halaman, copy-paste)

Dari folder ini sampai situs live di Vercel. Ikuti berurutan.

> **Aman:** `.env.local` (berisi kredensial Supabase) sudah di-`.gitignore` —
> TIDAK akan ikut ter-push. Kredensial dimasukkan terpisah lewat dashboard Vercel
> (Langkah 4). Jangan pernah `git add -f .env.local`.

---

## 1. Inisialisasi git & commit pertama

Jalankan dari dalam folder ini (`manuvox-web-capture/`):

```bash
# set identitas git bila belum (sekali saja per mesin)
git config --global user.name "Nama Kamu"
git config --global user.email "email@kamu.com"

git init
git add .
git status                    # PASTIKAN .env.local TIDAK muncul di daftar
git commit -m "init: web capture BISINDO standalone"
```

Cek pengaman sebelum lanjut — perintah ini harus kosong (tak ada output):

```bash
git ls-files | grep .env.local || echo "AMAN: .env.local tidak ter-track"
```

---

## 2. Buat repo di GitHub

**Lewat web** (paling gampang):
1. Buka <https://github.com/new>
2. Repository name: `manuvox-web-capture` (atau bebas)
3. Pilih **Private** (disarankan — walau kredensial tak ikut, ini tetap kode internal)
4. **JANGAN** centang "Add README / .gitignore / license" (folder sudah punya isi)
5. Klik **Create repository**

**Atau lewat gh CLI** (kalau sudah `gh auth login`):
```bash
gh repo create manuvox-web-capture --private --source=. --remote=origin --push
```
Kalau pakai cara ini, lompat ke Langkah 4.

---

## 3. Hubungkan & push

Salin URL repo dari GitHub (tombol hijau "Code"), lalu:

```bash
# ganti URL di bawah dengan milikmu
git remote add origin https://github.com/USERNAME/manuvox-web-capture.git
git branch -M main
git push -u origin main
```

> Model `hand_landmarker.task` (7.8MB) ikut ter-push — itu wajar & disengaja
> (tak ada sumber lain untuk regenerate di salinan standalone ini). File WASM
> tidak ikut; Vercel meng-generate ulang saat build (`npm run prepare:assets`).

---

## 4. Import ke Vercel

1. Buka <https://vercel.com/new>
2. **Import Git Repository** → pilih `manuvox-web-capture`
   (kalau belum muncul: "Adjust GitHub App Permissions" → beri akses ke repo itu)
3. Di layar konfigurasi, biarkan mayoritas default — `vercel.json` sudah mengatur
   build command, output, SPA rewrite, dan header WASM. Yang perlu dicek:
   - **Framework Preset:** Vite (otomatis terdeteksi)
   - **Root Directory:** `.` (biarkan default — repo ini SUDAH root project,
     bukan monorepo)
   - **Build Command / Output:** biarkan kosong/default (diambil dari `vercel.json`:
     `npm run build:deploy` → `dist`)
4. **JANGAN klik Deploy dulu** — buka **Environment Variables** dulu (Langkah 5).

---

## 5. Set Environment Variables di Vercel  ← PALING PENTING

Di layar import (bagian "Environment Variables"), atau nanti via
**Project → Settings → Environment Variables**, tambahkan variabel berikut.

Ambil **nilai**-nya dari file `.env.local` di folder ini. Untuk melihatnya:

```bash
cat .env.local
```

Variabel yang WAJIB di-set:

| Name (Key)               | Nilai — ambil dari `.env.local`        | Wajib? |
|--------------------------|----------------------------------------|--------|
| `VITE_SUPABASE_URL`      | `https://xxxx.supabase.co`             | ✅ ya  |
| `VITE_SUPABASE_ANON_KEY` | `eyJhbGci...` (string panjang)         | ✅ ya  |
| `VITE_ADMIN_PASSCODE`    | passcode halaman admin                 | ✅ ya  |
| `VITE_DATASET_BUCKET`    | `gesture-datasets`                     | ➖ opsional (ada default sama) |

Yang **TIDAK perlu** di-set (biarkan kosong → pakai default self-host):
- `VITE_MODEL_URL` — model sudah ikut di `dist/models/`
- `VITE_WASM_URL` — WASM sudah ikut di `dist/wasm/`

**Cara isi tiap variabel di Vercel:**
- **Key** = nama dari kolom kiri (mis. `VITE_SUPABASE_URL`)
- **Value** = tempel nilai dari `.env.local`
- **Environment**: centang **Production**, **Preview**, dan **Development** (ketiganya)
- Klik **Add** untuk tiap baris

> Penting: variabel Vite di-*inline* saat **build**, bukan runtime. Kalau kamu
> ubah env SETELAH deploy, harus **Redeploy** agar berubah.

---

## 6. Deploy

Klik **Deploy**. Vercel akan:
1. `npm install`
2. `npm run build:deploy` (regenerate WASM → `tsc` → `vite build`)
3. Serve `dist/` di HTTPS

Selesai → dapat URL `https://manuvox-web-capture.vercel.app`.

---

## 7. Verifikasi situs live

Buka URL Vercel, lalu:
- [ ] **HTTPS** aktif (gembok di address bar) → kamera boleh jalan
- [ ] Klik "Mulai" → isi identitas → di layar Setup, progress bar model muncul
- [ ] Buka DevTools → **Network**: file `.wasm` ditarik dari `/wasm/...` (domain
      Vercel-mu), BUKAN dari `cdn.jsdelivr.net`
- [ ] Layar Capture: kamera nyala, badge tangan terdeteksi
- [ ] Rekam 1 sampel → **Kirim ke Server** → cek data masuk (buka `/#/admin`,
      login passcode, "Muat Data")

---

## Update berikutnya (setelah ada perubahan kode)

```bash
git add .
git commit -m "deskripsi perubahan"
git push
```

Vercel otomatis rebuild & redeploy tiap push ke `main`. Push ke branch lain →
dapat URL Preview terpisah.

---

## Troubleshooting

| Gejala | Sebab & solusi |
|---|---|
| Kamera tak nyala / "izin ditolak" | Situs harus HTTPS (Vercel otomatis). Cek juga izin kamera di browser. |
| Model gagal / spinner tak selesai | Cek Network: `/models/hand_landmarker.task` harus 200 & 7.8MB. Kalau 404 → model tak ter-push; pastikan `git ls-files \| grep hand_landmarker` ada. |
| WASM 404 | Build tak menjalankan `prepare:assets`. Pastikan `vercel.json` build command = `npm run build:deploy`. |
| Upload gagal / admin kosong | `VITE_SUPABASE_*` salah/belum di-set di Vercel → Redeploy setelah membetulkan. |
| Ganti env tak berpengaruh | Vite inline env saat build → harus **Redeploy** (Deployments → ⋯ → Redeploy). |
