# WASM runtime MediaPipe — self-host

Runtime WebAssembly `@mediapipe/tasks-vision` (~11MB) di-**self-host** di sini,
bukan ditarik dari CDN jsdelivr. Alasan: menghilangkan fetch lintas-jaringan yang
sering jadi penyebab load lama / gagal di jaringan lambat, dan mengunci versi agar
tidak berubah diam-diam.

## Cara isi

Salin dari `node_modules` (versi terkunci di `package.json`):

```bash
cp node_modules/@mediapipe/tasks-vision/wasm/* public/wasm/
```

6 file yang dipakai: `vision_wasm_internal.{js,wasm}`,
`vision_wasm_nosimd_internal.{js,wasm}`, `vision_wasm_module_internal.{js,wasm}`.
`FilesetResolver` memilih varian SIMD/no-SIMD otomatis sesuai browser.

File `.wasm`/`.js` di-gitignore (besar). **Sebelum `npm run build` untuk deploy**,
jalankan perintah di atas agar `public/wasm/` terisi — kalau kosong, engine gagal
memuat. Override lokasi via `VITE_WASM_URL` bila di-host di CDN/bucket sendiri.
