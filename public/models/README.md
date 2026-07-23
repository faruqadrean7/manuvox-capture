# Model file — `hand_landmarker.task`

**WAJIB byte-identical** dengan model di APK agar landmark & confidence score
identik lintas platform (syarat uji silang spec §4.1, target selisih < 1e-3).

## Cara isi

Copy dari repo Android:

```bash
cp ../../../app/src/main/assets/hand_landmarker.task ./hand_landmarker.task
sha256sum ./hand_landmarker.task   # catat & bandingkan dgn checksum APK
```

Jangan tarik dari CDN Google — versi bisa berubah diam-diam → landmark bergeser.

File `.task` di-gitignore (besar). Saat deploy, sertakan lewat CI/artifact atau
host di bucket Supabase `models/` lalu set `VITE_MODEL_URL`.
